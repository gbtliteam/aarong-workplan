import { redirect } from "next/navigation";
import { UsersAdmin } from "@/components/UsersAdmin";
import {
  canManageUsers,
  getSessionUser,
  isAdminAuthenticated,
} from "@/lib/auth";
import {
  ensurePlatform,
  listMembershipsForUser,
  listProjects,
  listUsers,
} from "@/lib/platform";

export default async function UsersPage() {
  await ensurePlatform();
  const authed = await isAdminAuthenticated();
  if (!authed) redirect("/admin");

  const user = await getSessionUser();
  if (!user || !canManageUsers(user)) redirect("/admin");

  const users = await listUsers();
  const withMemberships = await Promise.all(
    users.map(async (u) => ({
      ...u,
      memberships: await listMembershipsForUser(u.id),
    }))
  );
  const projects = await listProjects();

  return (
    <UsersAdmin
      initialUsers={withMemberships}
      projects={projects}
      currentUser={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
        createdAt: user.createdAt,
      }}
    />
  );
}
