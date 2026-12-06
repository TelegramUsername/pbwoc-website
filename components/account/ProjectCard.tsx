import type { Project } from "@/lib/projects";

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** One project, as contributors see it. `children` is what can be done with it. */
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
        <h2>{project.name}</h2>
        {children && <div className="project-action">{children}</div>}
      </div>
      <p className="project-links">
        <a href={project.repoUrl} target="_blank" rel="noopener noreferrer">
          {bare(project.repoUrl)}
        </a>
        {project.projectUrl && (
          <a href={project.projectUrl} target="_blank" rel="noopener noreferrer">
            {bare(project.projectUrl)}
          </a>
        )}
      </p>
      <p className="project-text">{project.description}</p>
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
    </article>
  );
}
