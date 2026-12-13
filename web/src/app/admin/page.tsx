import { AdminDashboard } from "@/components/AdminDashboard";
import {
  getSessionPublicUser,
  getSessionUser,
  isAdminAuthenticated,
} from "@/lib/auth";
import { projectSummary } from "@/lib/dashboard";
import {
  ensurePlatform,
  getProjectWorkplan,
  listProjectsForUser,
} from "@/lib/platform";

export default async function AdminPage() {
  await ensurePlatform();
  const authed = await isAdminAuthenticated();
  const user = authed ? await getSessionPublicUser() : null;
  const sessionUser = authed ? await getSessionUser() : null;

  const projects =
    authed && sessionUser
      ? await Promise.all(
          (await listProjectsForUser(sessionUser)).map(async (project) => {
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
