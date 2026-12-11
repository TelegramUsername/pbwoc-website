import Link from "@/components/Link";

/** The two things a maintainer does with a project: read applicants, and say what to send. */
export default function ProjectMenu({
  projectId,
  current,
}: {
  projectId: string;
  current: "applicants" | "form";
}) {
  const items = [
    { key: "applicants", href: `/dashboard/maintain/${projectId}`, label: "Applicants" },
    { key: "form", href: `/dashboard/maintain/${projectId}/form`, label: "What applicants upload" },
  ];
  return (
    <nav className="project-menu" aria-label="This project">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={item.key === current ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
