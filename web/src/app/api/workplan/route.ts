import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getWorkplan, saveWorkplan } from "@/lib/store";
import type { Workplan } from "@/lib/types";

export async function GET() {
  const workplan = await getWorkplan();
  return NextResponse.json(workplan);
}

export async function PUT(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Workplan | null;
  if (!body || !Array.isArray(body.tasks)) {
    return NextResponse.json({ error: "Invalid workplan" }, { status: 400 });
  }

  try {
    const saved = await saveWorkplan(body);
    return NextResponse.json(saved);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save workplan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
