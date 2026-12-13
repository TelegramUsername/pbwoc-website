"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/Link";
import type { Project } from "@/lib/projects";
import ProjectLogo from "./ProjectLogo";

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/**
 * The public list: a grid of short cards, each opening a box with everything the
 * maintainer told us. A link ending in #id, as the home page makes, opens that project.
 */
export default function ProjectGrid({ projects }: { projects: Project[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const [query, setQuery] = useState("");

  // Every word typed has to appear somewhere in what the project says about itself.
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return projects;
    return projects.filter((project) => {
      const text = [
        project.name,
        project.description,
        project.wants,
        project.repoUrl,
        project.maintainerName,
        ...project.maintainers,
      ]
        .join(" ")
        .toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [projects, query]);

  useEffect(() => {
    const fromAddress = () => {
      const found = projects.find((project) => project.id === window.location.hash.slice(1));
      if (found) setOpen(found);
    };
    fromAddress();
    window.addEventListener("hashchange", fromAddress);
    return () => window.removeEventListener("hashchange", fromAddress);
  }, [projects]);

  useEffect(() => {
    if (!open || dialog.current?.open) return;
    dialog.current?.showModal();
    // Start on the close button, not on the first link in the box.
    closer.current?.focus();
  }, [open]);

  function close() {
    dialog.current?.close();
  }

  return (
    <>
      <div className="project-search">
        <label htmlFor="project-search" className="sr-only">
          Search the projects
        </label>
        <input
          id="project-search"
          type="search"
          className="field-input"
          placeholder="Search the projects"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
        />
        <p aria-live="polite">
          {query.trim()
            ? `${shown.length} of ${projects.length} projects`
            : `${projects.length} projects`}
        </p>
      </div>

      {shown.length === 0 && (
        <p className="dash-empty">
          No project matches that.{" "}
          <button type="button" className="project-search-clear" onClick={() => setQuery("")}>
            Clear the search
          </button>
        </p>
      )}

      <ul className="project-grid">
        {shown.map((project) => (
          <li key={project.id} id={project.id}>
            <button
              type="button"
              className="project-tile"
              aria-haspopup="dialog"
              onClick={() => setOpen(project)}
            >
              <span className="project-tile-head">
                <ProjectLogo name={project.name} src={project.logo} />
                <span>
                  <b>{project.name}</b>
                  <small>{bare(project.repoUrl).replace(/^github\.com\//, "")}</small>
                </span>
              </span>
              <span className="project-tile-text">{project.description}</span>
              <span className="project-tile-more">See more</span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className="project-dialog"
        aria-labelledby="project-dialog-title"
        // A click on the dimmed page around the box closes it.
        onClick={(event) => event.target === dialog.current && close()}
        onClose={() => {
          setOpen(null);
          // Leaves the address without the #id, so closing and reloading does not reopen it.
          if (window.location.hash) {
            history.replaceState(null, "", window.location.pathname + window.location.search);
          }
        }}
      >
        {open && (
          <div className="project-dialog-inner">
            <div className="project-head">
              <ProjectLogo name={open.name} src={open.logo} />
              <div className="project-title">
                <h2 id="project-dialog-title">{open.name}</h2>
                <p className="project-links">
                  <a href={open.repoUrl} target="_blank" rel="noopener noreferrer">
                    {bare(open.repoUrl)}
                  </a>
                  {open.projectUrl && (
                    <a href={open.projectUrl} target="_blank" rel="noopener noreferrer">
                      {bare(open.projectUrl)}
                    </a>
                  )}
                </p>
              </div>
              <button
                type="button"
                className="project-dialog-x"
                onClick={close}
                aria-label="Close"
                ref={closer}
              >
                ✕
              </button>
            </div>

            <p className="project-text">{open.description}</p>
            {open.wants && (
              <>
                <h3>What the maintainer wants from this winter</h3>
                <p className="project-text">{open.wants}</p>
              </>
            )}
            <p className="project-by">
              Maintained by {open.maintainerName}
              {open.maintainers.map((profile) => (
                <a key={profile} href={profile} target="_blank" rel="noopener noreferrer">
                  {bare(profile).replace(/^github\.com\//, "")}
                </a>
              ))}
            </p>

            <div className="project-dialog-actions">
              <Link href="/signin?next=/dashboard" className="btn btn-solid">
                Sign in to apply
              </Link>
              <a
                href={open.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-line"
              >
                Open the repository
              </a>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
