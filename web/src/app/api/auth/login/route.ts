import { NextResponse } from "next/server";
import { createSession, loginWithCredentials } from "@/lib/auth";
import { publicUser } from "@/lib/platform";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;

  if (!body?.password) {
    return NextResponse.json({ error: "Password required" }, { status: 400 });
  }

  const user = await loginWithCredentials({
    email: body.email,
    password: body.password,
  });

  if (!user) {
    return NextResponse.json({ error: "Invalid login" }, { status: 401 });
  }

  await createSession(user.id);
  return NextResponse.json({ ok: true, user: publicUser(user) });
}
