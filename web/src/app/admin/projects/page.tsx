import { redirect } from "next/navigation";
import { ProjectsPage } from "@/components/ProjectsPage";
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

export default async function AdminProjectsPage() {
  await ensurePlatform();
  const authed = await isAdminAuthenticated();
  if (!authed) redirect("/admin");

  const user = await getSessionPublicUser();
  const sessionUser = await getSessionUser();
  if (!user || !sessionUser) redirect("/admin");

  const projects = await Promise.all(
    (await listProjectsForUser(sessionUser)).map(async (project) => {
      const workplan = await getProjectWorkplan(project);
      return {
        ...project,
        summary: projectSummary(project, workplan),
      };
    })
  );

  return (
    <ProjectsPage initialUser={user} initialProjects={projects} />
  );
}
