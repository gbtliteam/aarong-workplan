import { AdminPanel } from "@/components/AdminPanel";
import { isAdminAuthenticated } from "@/lib/auth";
import { getWorkplan } from "@/lib/store";

export default async function AdminPage() {
  const [workplan, authed] = await Promise.all([
    getWorkplan(),
    isAdminAuthenticated(),
  ]);

  return (
    <AdminPanel initialWorkplan={workplan} initiallyAuthed={authed} />
  );
}
