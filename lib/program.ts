import { STAGES } from "@/content/timeline";

/**
 * Set on a test deployment to open everything regardless of the date, so the whole flow
 * can be tried before the program reaches each stage. Never set in production.
 */
export const PREVIEW = process.env.PBWOC_PREVIEW === "1";

/** How many projects one contributor can have applied to at once. */
export const MAX_APPLICATIONS = 3;

function edge(id: string, which: "start" | "end"): number {
  const stage = STAGES.find((item) => item.id === id);
  if (!stage) throw new Error(`No stage called ${id}`);
  return new Date(stage[which]).getTime();
}

/**
 * Maintainers can register a project until the registration stage ends. A test deployment
 * shows the site as it will be once the projects are out, so there it counts as closed.
 */
export const registrationOpen = () => !PREVIEW && Date.now() <= edge("closes", "end");

/** The selected projects are public from the day they are announced. */
export const projectsVisible = () => PREVIEW || Date.now() >= edge("announced", "start");

/** Applying, withdrawing and editing a proposal all stop when the contribution window ends. */
export const applicationsOpen = () =>
  projectsVisible() && (PREVIEW || Date.now() <= edge("contributions", "end"));

/** Contributors see who was selected from the day it is announced, not while maintainers decide. */
export const selectionsVisible = () => PREVIEW || Date.now() >= edge("selected", "start");
