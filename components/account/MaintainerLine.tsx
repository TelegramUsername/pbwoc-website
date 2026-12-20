import { BASE_PATH } from "@/content/site";
import type { MaintainerProfile, Project } from "@/lib/projects";

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const loginOf = (url: string) => /github\.com\/([^/?#]+)/i.exec(url)?.[1]?.toLowerCase() ?? null;

/** One maintainer as they set themselves up: picture, name, bio and links. */
function Person({ profile }: { profile: MaintainerProfile }) {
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
        <p className="maintainer-name">{profile.name}</p>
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
      </div>
    </div>
  );
}

/**
 * Who maintains a project. Each maintainer who has set up their profile is shown in full,
 * the same way, whoever registered it. Until anyone has, it is the name it was registered
 * with. Reviewers who are not among those maintainers are listed after them.
 */
export default function MaintainerLine({ project }: { project: Project }) {
  const { profiles } = project;
  const shown = new Set(profiles.map((profile) => profile.github?.toLowerCase()).filter(Boolean));
  const others = project.maintainers.filter((link) => !shown.has(loginOf(link) ?? ""));
  const reviewers = others.map((link) => (
    <a key={link} href={link} target="_blank" rel="noopener noreferrer">
      {bare(link).replace(/^github\.com\//, "")}
    </a>
  ));

  if (!profiles.length) {
    return (
      <p className="project-by">
        Maintained by {project.maintainerName}
        {reviewers}
      </p>
    );
  }

  return (
    <div className="maintainers">
      <p className="maintainers-label">Maintained by</p>
      {profiles.map((profile, i) => (
        <Person key={`${profile.github ?? profile.name}-${i}`} profile={profile} />
      ))}
      {reviewers.length > 0 && <p className="project-by">Also reviewing: {reviewers}</p>}
    </div>
  );
}
