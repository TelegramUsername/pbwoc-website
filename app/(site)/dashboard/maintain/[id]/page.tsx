import { notFound } from "next/navigation";
import { SelectButton } from "@/components/account/ApplicationActions";
import Link from "@/components/Link";
import { BASE_PATH } from "@/content/site";
import { requireMember } from "@/lib/account/users";
import { applicantsOf } from "@/lib/applications";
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
        <Link href="/dashboard/maintain">All the projects I maintain</Link>
      </p>
      <div className="project-head">
        <h2 className="dash-title">{project.name}</h2>
        <p className="dash-muted">
          {applicants.length} {applicants.length === 1 ? "applicant" : "applicants"}, {selected}{" "}
          selected
        </p>
      </div>

      {applicants.length === 0 && <p className="dash-empty">Nobody has applied yet.</p>}

      <div className="applicants">
        {applicants.map((applicant) => (
          <article
            key={applicant.id}
            className="applicant"
            data-selected={applicant.selected || undefined}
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
                  <span>{applicant.country}</span>
                  <span>Applied {DAY.format(applicant.appliedAt)}</span>
                </p>
              </div>
              <SelectButton id={applicant.id} selected={applicant.selected} />
            </div>
            <p className="applicant-files">
              {applicant.proposalFile ? (
                <a
                  href={`${BASE_PATH}/api/files/${applicant.proposalFile.id}`}
                  target="_blank"
                  rel="noopener"
                  className="btn btn-line"
                >
                  Read the proposal
                </a>
              ) : (
                <span className="dash-muted">No proposal uploaded yet.</span>
              )}
              {applicant.resumeFile && (
                <a
                  href={`${BASE_PATH}/api/files/${applicant.resumeFile.id}`}
                  target="_blank"
                  rel="noopener"
                >
                  Résumé
                </a>
              )}
            </p>
          </article>
        ))}
      </div>
    </>
  );
}
