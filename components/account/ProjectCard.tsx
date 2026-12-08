import type { Project } from "@/lib/projects";
import ProjectLogo from "./ProjectLogo";

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/**
 * One project, as contributors see it. It stays short so a list of them can be scanned and
 * the action is always in view: the description is cut to a few lines, and the rest opens
 * under "More about this project". `children` is what can be done with it.
 */
export default function ProjectCard({
  project,
  children,
}: {
  project: Project;
  children?: React.ReactNode;
}) {
  return (
    <article className="project">
      <div className="project-head">
        <ProjectLogo name={project.name} src={project.logo} />
        <div className="project-title">
          <h2>{project.name}</h2>
          <p className="project-links">
            <a href={project.repoUrl} target="_blank" rel="noopener noreferrer">
              {bare(project.repoUrl)}
            </a>
            {project.projectUrl && (
              <a href={project.projectUrl} target="_blank" rel="noopener noreferrer">
                {bare(project.projectUrl)}
              </a>
            )}
            <span>
              Asks for{" "}
              {project.documents
                .map(
                  (document) =>
                    document.label.toLowerCase() + (document.required ? "" : " (optional)"),
                )
                .join(", ")}
            </span>
          </p>
        </div>
        {children && <div className="project-action">{children}</div>}
      </div>

      <p className="project-text project-summary">{project.description}</p>
      <details className="project-more">
        <summary>More about this project</summary>
        {project.wants && (
          <>
            <h3>What the maintainer wants from this winter</h3>
            <p className="project-text">{project.wants}</p>
          </>
        )}
        <p className="project-by">
          Maintained by {project.maintainerName}
          {project.maintainers.map((profile) => (
            <a key={profile} href={profile} target="_blank" rel="noopener noreferrer">
              {bare(profile).replace(/^github\.com\//, "")}
            </a>
          ))}
        </p>
      </details>
    </article>
  );
}
