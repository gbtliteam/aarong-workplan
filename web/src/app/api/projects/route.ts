import { NextResponse } from "next/server";
import { canManageProjects, getSessionUser } from "@/lib/auth";
import { dashboardKpis, projectSummary } from "@/lib/dashboard";
import {
  createProject,
  getProjectWorkplan,
  listProjectsForUser,
} from "@/lib/platform";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projects = await listProjectsForUser(user);
  const items = await Promise.all(
    projects.map(async (project) => {
      const workplan = await getProjectWorkplan(project);
      return {
        ...project,
        summary: projectSummary(project, workplan),
      };
    })
  );

  return NextResponse.json({
    projects: items,
    kpis: dashboardKpis(items.map((p) => p.summary)),
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || !canManageProjects(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    client?: string;
    submittedBy?: string;
    projectStartDate?: string;
  } | null;

  if (!body?.name?.trim()) {
    return NextResponse.json({ error: "Project name required" }, { status: 400 });
  }

  const project = await createProject({
    name: body.name,
    client: body.client || body.name,
    submittedBy: body.submittedBy,
    projectStartDate: body.projectStartDate,
  });

  return NextResponse.json(project, { status: 201 });
}
