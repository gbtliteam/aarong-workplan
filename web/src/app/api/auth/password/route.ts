import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { changeOwnPassword } from "@/lib/platform";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  } | null;

  const currentPassword = body?.currentPassword || "";
  const newPassword = body?.newPassword || "";
  const confirmPassword = body?.confirmPassword || "";

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { error: "Current and new password are required" },
      { status: 400 }
    );
  }

  if (newPassword !== confirmPassword) {
    return NextResponse.json(
      { error: "New password and confirm password do not match" },
      { status: 400 }
    );
  }

  try {
    await changeOwnPassword(user.id, currentPassword, newPassword);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not change password";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
