import { redirect } from "next/navigation";
import { ApplyButton } from "@/components/account/ApplicationActions";
import ProjectCard from "@/components/account/ProjectCard";
import Link from "@/components/Link";
import { dayOf } from "@/content/timeline";
import { isMaintainer, requireMember } from "@/lib/account/users";
import { applicationsOf } from "@/lib/applications";
import {
  applicationsNotYet,
  applicationsOpen,
  MAX_APPLICATIONS,
  projectsVisible,
} from "@/lib/program";
import { listProjects } from "@/lib/projects";
import WrongLink from "@/components/account/WrongLink";

/** The Projects tab: every project taking part, and a way to apply to each. */
export default async function DashboardProjects() {
  const user = await requireMember("/dashboard");
  // A maintainer's home is the projects they maintain.
  if (isMaintainer(user)) redirect("/dashboard/maintain");

  if (!projectsVisible()) {
    return (
      <div className="dash-note">
        <h2>Projects are announced on {dayOf("announced")}</h2>
        <p>
          From that day you can look through them here and apply. Until then, read{" "}
          <Link href="/contributors">how contributors get in</Link> and the{" "}
          <Link href="/rules">rules</Link>.
        </p>
      </div>
    );
  }

  const [projects, every] = await Promise.all([listProjects(), applicationsOf(user._id)]);
  // An application to a project that has since left the list does not use up a place.
  const mine = every.filter((application) =>
    projects.some((project) => project.id === application.projectId),
  );
  const applied = new Set(mine.map((application) => application.projectId));
  const open = applicationsOpen();
  const full = mine.length >= MAX_APPLICATIONS;

  return (
    <>
      <WrongLink user={user} />
      <p className="dash-lead">
        {open
          ? `You have applied to ${mine.length} of the ${MAX_APPLICATIONS} projects you can. Everything a project asks for is due by ${dayOf("contributions", "end")}.`
          : applicationsNotYet()
            ? "Read the projects now. Applying opens with the contribution window, at noon on 14 December, India time."
            : "Applications are closed. The contribution window has ended."}
      </p>
      {projects.length === 0 && <p className="dash-empty">No projects have been listed yet.</p>}
      <div className="projects">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project}>
            {applied.has(project.id) ? (
              <Link href="/dashboard/mine" className="dash-applied">
                Applied
              </Link>
            ) : open && !full ? (
              <ApplyButton projectId={project.id} name={project.name} limit={MAX_APPLICATIONS} />
            ) : open ? (
              <span className="dash-muted">Limit reached</span>
            ) : null}
          </ProjectCard>
        ))}
      </div>
    </>
  );
}
