import { redirect } from "next/navigation";
import { WithdrawButton } from "@/components/account/ApplicationActions";
import DocumentRow from "@/components/account/DocumentRow";
import FileField from "@/components/account/FileField";
import ProjectLogo from "@/components/account/ProjectLogo";
import Link from "@/components/Link";
import { BASE_PATH } from "@/content/site";
import { dayOf } from "@/content/timeline";
import { isMaintainer, requireMember } from "@/lib/account/users";
import { applicationsOf } from "@/lib/applications";
import { ACCEPTED_WORDS } from "@/lib/file-rules";
import { applicationsOpen, MAX_APPLICATIONS, selectionsVisible } from "@/lib/program";
import { listProjects, withdrawnProjects } from "@/lib/projects";

/** The My projects tab: the projects this contributor applied to, and what each asks for. */
export default async function MyProjects() {
  const user = await requireMember("/dashboard/mine");
  if (isMaintainer(user)) redirect("/dashboard/maintain");
  const [mine, projects, withdrawn] = await Promise.all([
    applicationsOf(user._id),
    listProjects(),
    withdrawnProjects(),
  ]);
  const byId = new Map(projects.map((project) => [project.id, project]));
  const open = applicationsOpen();
  const decided = selectionsVisible();

  if (mine.length === 0) {
    return (
      <div className="dash-note">
        <h2>You have not applied to a project yet</h2>
        <p>
          Look through the <Link href="/dashboard">projects</Link> and apply to the ones you want to
          work on. Each one you apply to shows up here, with what its maintainer asks you to upload.
        </p>
      </div>
    );
  }

  return (
    <>
      <p className="dash-lead">
        {open ? (
          <>
            Upload what each maintainer asks for by <b>{dayOf("contributions", "end")}</b>. You can
            replace a file as often as you like until then. {ACCEPTED_WORDS}, up to 1 MB each.{" "}
            <Link href="/contributors#proposal">How to write a proposal</Link>
          </>
        ) : (
          <>
            Uploads closed on {dayOf("contributions", "end")}. Maintainers choose their contributors
            by {dayOf("selection", "end")}, and the selected contributors are announced on{" "}
            {dayOf("selected")}.
          </>
        )}
      </p>

      <div className="mine-list">
        {mine.map((application, position) => {
          const project = byId.get(application.projectId);
          // A project that was taken off the list after someone applied.
          if (!project) {
            const name = withdrawn.get(application.projectId);
            if (!name) return null;
            return (
              <section key={String(application._id)} className="mine-item mine-gone">
                <h2>{name}</h2>
                <p>
                  {name} is no longer taking part in this edition, so this application is closed. It
                  does not count towards your {MAX_APPLICATIONS}, and you can{" "}
                  <Link href="/dashboard">apply to another project</Link> in its place.
                </p>
              </section>
            );
          }
          const id = String(application._id);
          const files = application.files ?? {};
          const required = project.documents.filter((document) => document.required);
          const missing = required.filter((document) => !files[document.id]);
          return (
            <section key={id} className="mine-item">
              <div className="project-head">
                <ProjectLogo name={project.name} src={project.logo} />
                <div className="project-title">
                  <h2>{project.name}</h2>
                  <p className="project-links">
                    <a href={project.repoUrl} target="_blank" rel="noopener noreferrer">
                      {project.repoUrl.replace(/^https?:\/\//, "")}
                    </a>
                  </p>
                </div>
                <div className="mine-status">
                  <p data-complete={missing.length === 0 || undefined}>
                    {missing.length === 0
                      ? "Everything required is uploaded"
                      : `Still needed: ${missing.map((document) => document.label).join(", ")}`}
                  </p>
                  {open && <WithdrawButton id={id} name={project.name} />}
                </div>
              </div>

              {/* On a test deployment both stages are open at once; "not selected" would be
                  wrong to show while people can still apply. */}
              {decided && (application.selected || !open) && (
                <p className="mine-outcome" data-selected={application.selected || undefined}>
                  {application.selected
                    ? "You were selected for this project."
                    : "You were not selected for this project."}
                </p>
              )}

              <div className="doc-rows">
                {project.documents.map((document) => {
                  const file = files[document.id];
                  return (
                    <DocumentRow
                      key={document.id}
                      label={document.label}
                      description={document.description}
                      required={document.required}
                      done={Boolean(file)}
                      // With several applications on the page, only the first starts with
                      // its instructions unfolded. The rest are one press away.
                      startOpen={position === 0}
                    >
                      {open ? (
                        <FileField
                          endpoint={`/api/applications/${id}/files`}
                          fields={{ document: document.id }}
                          label={document.label}
                          // Only what the control needs crosses to the browser.
                          file={file ? { id: file.id, name: file.name, size: file.size } : null}
                        />
                      ) : file ? (
                        <a
                          href={`${BASE_PATH}/api/files/${file.id}`}
                          target="_blank"
                          rel="noopener"
                        >
                          {file.name}
                        </a>
                      ) : (
                        <span className="dash-muted">Not uploaded</span>
                      )}
                    </DocumentRow>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
