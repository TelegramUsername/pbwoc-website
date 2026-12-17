import type { Metadata } from "next";
import ProjectGrid from "@/components/account/ProjectGrid";
import Link from "@/components/Link";
import { dayOf } from "@/content/timeline";
import { projectsVisible } from "@/lib/program";
import { listProjects, withdrawnProjects } from "@/lib/projects";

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
  const gone = visible ? [...(await withdrawnProjects()).values()] : [];
  // "A", "A and B", "A, B and C"
  const names = new Intl.ListFormat("en-GB", { type: "conjunction" }).format(gone);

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
            {gone.length > 0 && (
              <div className="projects-gone" role="note">
                <b>
                  {names} {gone.length === 1 ? "is" : "are"} no longer taking part in this edition.
                </b>
                <p>
                  {gone.length === 1 ? "It has" : "They have"} been taken off the list. If you had
                  applied, your place is free again and you can apply to another project.
                </p>
              </div>
            )}
            <p className="dash-lead">
              To apply, <Link href="/signin?next=/dashboard">sign in</Link> and use the Projects tab
              of your dashboard.
            </p>
            {projects.length === 0 && (
              <p className="dash-empty">No projects have been listed yet.</p>
            )}
            <ProjectGrid projects={projects} />
          </>
        ) : (
          <div className="dash-note">
            <h2>Nothing to show yet</h2>
            <p>
              <Link href="/contribute">Leave your email</Link> and we will tell you the day they are
              out, or read <Link href="/contributors">how contributors get in</Link>.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
