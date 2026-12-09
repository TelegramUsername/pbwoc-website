import { notFound } from "next/navigation";
import { SelectButton } from "@/components/account/ApplicationActions";
import ProjectMenu from "@/components/account/ProjectMenu";
import ProjectLogo from "@/components/account/ProjectLogo";
import Link from "@/components/Link";
import { BASE_PATH } from "@/content/site";
import { requireMember } from "@/lib/account/users";
import { applicantsOf } from "@/lib/applications";
import { countryName } from "@/lib/countries";
import { domainLabel } from "@/lib/profile-rules";
import { projectsOf } from "@/lib/projects";

const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "Asia/Kolkata",
});

/** Everyone who applied to one of the maintainer's projects, with their proposals. */
export default async function Applicants({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireMember(`/dashboard/maintain/${id}`);
  // Only a project registered from this person's own confirmed email opens.
  const project = (user.emailVerified ? await projectsOf(user.email) : []).find((p) => p.id === id);
  if (!project) notFound();

  const applicants = await applicantsOf(project.id);
  const selected = applicants.filter((applicant) => applicant.selected).length;

  return (
    <>
      <p className="dash-back">
        <Link href="/dashboard/maintain">All my projects</Link>
      </p>
      <div className="project-head">
        <h2 className="dash-title dash-title-logo">
          <ProjectLogo name={project.name} src={project.logo} />
          {project.name}
        </h2>
        <p className="dash-muted">
          {applicants.length} {applicants.length === 1 ? "applicant" : "applicants"}, {selected}{" "}
          selected
        </p>
      </div>

      <ProjectMenu projectId={project.id} current="applicants" />

      {applicants.length === 0 && <p className="dash-empty">Nobody has applied yet.</p>}

      <div className="applicants">
        {applicants.map((applicant) => (
          <article
            key={applicant.id}
            className="applicant"
            data-selected={applicant.selected || undefined}
            data-flagged={applicant.flagged ? true : undefined}
          >
            <div className="project-head">
              <div>
                <h3>{applicant.name}</h3>
                <p className="project-links">
                  {applicant.github && (
                    <a
                      href={`https://github.com/${applicant.github}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      github.com/{applicant.github}
                    </a>
                  )}
                  {applicant.country && <span>{countryName(applicant.country)}</span>}
                  <span>Applied {DAY.format(applicant.appliedAt)}</span>
                </p>
              </div>
              <SelectButton id={applicant.id} selected={applicant.selected} />
            </div>
            {applicant.flagged && (
              <div className="applicant-flag" role="note">
                <b>Flagged by the organisers</b>
                <p>{applicant.flagged}</p>
              </div>
            )}
            {(applicant.about || applicant.whyOpenSource || applicant.domains.length > 0) && (
              <div className="applicant-profile">
                {applicant.domains.length > 0 && (
                  <p className="applicant-domains">
                    {applicant.domains.map((domain) => (
                      <span key={domain}>{domainLabel(domain)}</span>
                    ))}
                  </p>
                )}
                {applicant.about && (
                  <>
                    <h4>About</h4>
                    <p className="project-text">{applicant.about}</p>
                  </>
                )}
                {applicant.whyOpenSource && (
                  <>
                    <h4>Why open source</h4>
                    <p className="project-text">{applicant.whyOpenSource}</p>
                  </>
                )}
              </div>
            )}
            <p className="applicant-files">
              {applicant.resume && (
                <a
                  href={`${BASE_PATH}/api/files/${applicant.resume.id}`}
                  target="_blank"
                  rel="noopener"
                  className="btn btn-line"
                >
                  Résumé
                </a>
              )}
              {project.documents.map((document) => {
                const file = applicant.files[document.id];
                return file ? (
                  <a
                    key={document.id}
                    href={`${BASE_PATH}/api/files/${file.id}`}
                    target="_blank"
                    rel="noopener"
                    className="btn btn-line"
                  >
                    {document.label}
                  </a>
                ) : (
                  <span key={document.id} className="dash-muted">
                    {document.label}: not uploaded
                  </span>
                );
              })}
            </p>
          </article>
        ))}
      </div>
    </>
  );
}
