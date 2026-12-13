import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/AdminPanel";
import {
  canAccessProject,
  getProjectAccess,
  getSessionUser,
  isAdminAuthenticated,
} from "@/lib/auth";
import { getProject, getProjectWorkplan, publicUser } from "@/lib/platform";

type Props = { params: Promise<{ id: string }> };

export default async function ProjectAdminPage({ params }: Props) {
  const { id } = await params;
  const authed = await isAdminAuthenticated();
  if (!authed) {
    redirect("/admin");
  }

  const user = await getSessionUser();
  if (!user || !(await canAccessProject(user, id))) {
    redirect("/admin");
  }

  const project = await getProject(id);
  if (!project) {
    redirect("/admin");
  }

  const workplan = await getProjectWorkplan(project);
  const access = await getProjectAccess(user, id);

  return (
    <AdminPanel
      initialWorkplan={workplan}
      initiallyAuthed
      editorOnly
      projectId={project.id}
      projectName={project.name}
      projectSlug={project.slug}
      readOnly={!access.canEdit}
      currentUser={publicUser(user)}
    />
  );
}
