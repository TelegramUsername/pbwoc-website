import { redirect } from "next/navigation";
import { WithdrawButton } from "@/components/account/ApplicationActions";
import FileField from "@/components/account/FileField";
import Link from "@/components/Link";
import ProposalGuide from "@/components/ProposalGuide";
import { BASE_PATH } from "@/content/site";
import { dayOf } from "@/content/timeline";
import { isMaintainer, requireMember } from "@/lib/account/users";
import { applicationsOf } from "@/lib/applications";
import { ACCEPTED_WORDS, type StoredFile } from "@/lib/file-rules";
import { applicationsOpen, selectionsVisible } from "@/lib/program";
import { listProjects } from "@/lib/projects";

/** Only what the upload control needs crosses to the browser. */
const slim = (file: StoredFile | undefined) =>
  file ? { id: file.id, name: file.name, size: file.size } : null;

/** The My projects tab: the projects this contributor applied to, each with its proposal. */
export default async function MyProjects() {
  const user = await requireMember("/dashboard/mine");
  if (isMaintainer(user)) redirect("/dashboard/maintain");
  const [mine, projects] = await Promise.all([applicationsOf(user._id), listProjects()]);
  const byId = new Map(projects.map((project) => [project.id, project]));
  const open = applicationsOpen();
  const decided = selectionsVisible();

  if (mine.length === 0) {
    return (
      <div className="dash-note">
        <h2>You have not applied to a project yet</h2>
        <p>
          Look through the <Link href="/dashboard">projects</Link> and apply to the ones you want to
          work on. Each one you apply to shows up here, with a place to upload your proposal.
        </p>
      </div>
    );
  }

  return (
    <div className="mine">
      <div className="mine-list">
        {mine.map((application) => {
          const project = byId.get(application.projectId);
          // A project that was taken off the list after someone applied.
          if (!project) return null;
          const id = String(application._id);
          return (
            <section key={id} className="mine-item">
              <div className="project-head">
                <h2>{project.name}</h2>
                {open && <WithdrawButton id={id} name={project.name} />}
              </div>
              <p className="project-links">
                <a href={project.repoUrl} target="_blank" rel="noopener noreferrer">
                  {project.repoUrl.replace(/^https?:\/\//, "")}
                </a>
              </p>
              {/* On a test deployment both stages are open at once; "not selected" would be
                  wrong to show while people can still apply. */}
              {decided && (application.selected || !open) && (
                <p className="mine-outcome" data-selected={application.selected || undefined}>
                  {application.selected
                    ? "You were selected for this project."
                    : "You were not selected for this project."}
                </p>
              )}
              {open ? (
                <div className="mine-files">
                  {project.documents.map((document) => (
                    <FileField
                      key={document.id}
                      applicationId={id}
                      documentId={document.id}
                      label={document.label}
                      description={document.description}
                      optional={!document.required}
                      file={slim(application.files?.[document.id])}
                    />
                  ))}
                  <p className="file-hint">{ACCEPTED_WORDS}. Up to 2 MB each.</p>
                </div>
              ) : (
                <p className="project-links">
                  {project.documents.map((document) => {
                    const file = application.files?.[document.id];
                    return file ? (
                      <a
                        key={document.id}
                        href={`${BASE_PATH}/api/files/${file.id}`}
                        target="_blank"
                        rel="noopener"
                      >
                        {document.label}
                      </a>
                    ) : (
                      <span key={document.id}>{document.label}: not uploaded</span>
                    );
                  })}
                </p>
              )}
            </section>
          );
        })}
      </div>

      <aside className="mine-guide">
        <h2>Writing your proposal</h2>
        {open ? (
          <ProposalGuide />
        ) : (
          <p>
            Proposals closed on {dayOf("contributions", "end")}. Maintainers choose their
            contributors by {dayOf("selection", "end")}, and the selected contributors are announced
            on {dayOf("selected")}.
          </p>
        )}
      </aside>
    </div>
  );
}
