import type { Metadata } from "next";
import ProjectCard from "@/components/account/ProjectCard";
import Link from "@/components/Link";
import { dayOf } from "@/content/timeline";
import { projectsVisible } from "@/lib/program";
import { listProjects } from "@/lib/projects";

export const metadata: Metadata = {
  title: "Projects",
  description: "The open source projects taking part in Point Blank Winter of Code.",
};

// Read from the database on each visit, so a project shows up as soon as it is accepted.
export const dynamic = "force-dynamic";

/** The projects taking part, for anyone. Applying happens in the dashboard, after signing in. */
export default async function ProjectsPage() {
  const visible = projectsVisible();
  const projects = visible ? await listProjects() : [];

  return (
    <>
      <div className="on-ink page-hero">
        <div className="wrap">
          <p className="page-label">Point Blank Winter of Code 2026</p>
          <h1 className="display-xl page-title">Projects</h1>
          <p className="lede mt-6 max-w-[52ch] text-mist-2">
            {visible
              ? "Every project here was reviewed by a person before it was listed. Pick the ones you actually want to work on."
              : `The selected projects are announced on ${dayOf("announced")}.`}
          </p>
        </div>
      </div>
      <div className="wrap dash">
        {visible ? (
          <>
            <p className="dash-lead">
              To apply, <Link href="/signin?next=/dashboard">sign in</Link> and use the Projects tab
              of your dashboard.
            </p>
            {projects.length === 0 && (
              <p className="dash-empty">No projects have been listed yet.</p>
            )}
            <div className="projects">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          </>
        ) : (
          <div className="dash-note">
            <h2>Nothing to show yet</h2>
            <p>
              Create an account now and you are ready to apply the day they are announced.{" "}
              <Link href="/signup">Sign up</Link>, or read{" "}
              <Link href="/contributors">how contributors get in</Link>.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
