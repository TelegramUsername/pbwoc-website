import { BASE_PATH } from "@/content/site";
import type { Project } from "@/lib/projects";

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/**
 * Who maintains a project. Once the maintainer has set up their profile this is their
 * picture, display name, bio and links. Before that it is the name they registered with.
 */
export default function MaintainerLine({ project }: { project: Project }) {
  const { profile } = project;
  const reviewers = project.maintainers.map((link) => (
    <a key={link} href={link} target="_blank" rel="noopener noreferrer">
      {bare(link).replace(/^github\.com\//, "")}
    </a>
  ));

  if (!profile) {
    return (
      <p className="project-by">
        Maintained by {project.maintainerName}
        {reviewers}
      </p>
    );
  }

  return (
    <div className="maintainer">
      {profile.picture && (
        // A plain img: one small picture, served by this site.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`${BASE_PATH}/api/pictures/${profile.picture}`}
          alt=""
          width={56}
          height={56}
          loading="lazy"
        />
      )}
      <div>
        <p className="maintainer-name">
          <span>Maintained by</span> {profile.name}
        </p>
        {profile.bio && <p className="maintainer-bio">{profile.bio}</p>}
        <p className="project-by">
          {profile.linkedin && (
            <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
          )}
          {profile.twitter && (
            <a href={profile.twitter} target="_blank" rel="noopener noreferrer">
              X
            </a>
          )}
          {profile.github && (
            <a
              href={`https://github.com/${profile.github}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          )}
        </p>
        {reviewers.length > 0 && <p className="project-by">Also reviewing: {reviewers}</p>}
      </div>
    </div>
  );
}
