import { AdminDashboard } from "@/components/AdminDashboard";
import { getSessionPublicUser, isAdminAuthenticated } from "@/lib/auth";
import { projectSummary } from "@/lib/dashboard";
import {
  ensurePlatform,
  getProjectWorkplan,
  listProjects,
} from "@/lib/platform";

export default async function AdminPage() {
  await ensurePlatform();
  const authed = await isAdminAuthenticated();
  const user = authed ? await getSessionPublicUser() : null;

  const projects = authed
    ? await Promise.all(
        (await listProjects()).map(async (project) => {
          const workplan = await getProjectWorkplan(project);
          return {
            ...project,
            summary: projectSummary(project, workplan),
          };
        })
      )
    : [];

  return (
    <AdminDashboard
      initiallyAuthed={authed}
      initialUser={user}
      initialProjects={projects}
    />
  );
}
