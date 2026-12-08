import { notFound } from "next/navigation";
import DocumentsEditor from "@/components/account/DocumentsEditor";
import ProjectMenu from "@/components/account/ProjectMenu";
import ProjectLogo from "@/components/account/ProjectLogo";
import Link from "@/components/Link";
import { requireMember } from "@/lib/account/users";
import { projectsOf } from "@/lib/projects";

/** Where a maintainer says what applicants to their project should upload. */
export default async function ApplicationForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireMember(`/dashboard/maintain/${id}/form`);
  const project = (user.emailVerified ? await projectsOf(user.email) : []).find((p) => p.id === id);
  if (!project) notFound();

  return (
    <>
      <p className="dash-back">
        <Link href="/dashboard/maintain">All my projects</Link>
      </p>
      <h2 className="dash-title dash-title-logo">
        <ProjectLogo name={project.name} src={project.logo} />
        {project.name}
      </h2>
      <ProjectMenu projectId={project.id} current="form" />
      <DocumentsEditor projectId={project.id} documents={project.documents} />
    </>
  );
}
