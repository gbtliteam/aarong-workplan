import { NextResponse } from "next/server";
import { getSessionPublicUser, isAdminAuthenticated } from "@/lib/auth";
import { ensurePlatform } from "@/lib/platform";

export async function GET() {
  await ensurePlatform();
  const user = await getSessionPublicUser();
  return NextResponse.json({
    authenticated: await isAdminAuthenticated(),
    user,
  });
}
