import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/AdminPanel";
import { isAdminAuthenticated } from "@/lib/auth";
import { getProject, getProjectWorkplan } from "@/lib/platform";

type Props = { params: Promise<{ id: string }> };

export default async function ProjectAdminPage({ params }: Props) {
  const { id } = await params;
  const authed = await isAdminAuthenticated();
  if (!authed) {
    redirect("/admin");
  }

  const project = await getProject(id);
  if (!project) {
    redirect("/admin");
  }

  const workplan = await getProjectWorkplan(project);

  return (
    <AdminPanel
      initialWorkplan={workplan}
      initiallyAuthed
      editorOnly
      projectId={project.id}
      projectName={project.name}
    />
  );
}
