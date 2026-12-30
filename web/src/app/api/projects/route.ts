import { NextResponse } from "next/server";
import { canCreateProjects, getSessionUser } from "@/lib/auth";
import { dashboardKpis, projectSummary } from "@/lib/dashboard";
import {
  createProject,
  getProjectWorkplan,
  listProjectsForUser,
  setProjectMember,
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
  if (!user || !canCreateProjects(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    name?: string;
    client?: string;
    slug?: string;
    submittedBy?: string;
    projectStartDate?: string;
  } | null;

  if (!body?.name?.trim()) {
    return NextResponse.json({ error: "Project name required" }, { status: 400 });
  }

  try {
    const project = await createProject({
      name: body.name,
      client: body.client || body.name,
      slug: body.slug,
      submittedBy: body.submittedBy,
      projectStartDate: body.projectStartDate,
    });
    if (user.role !== "super_admin") {
      await setProjectMember({
        userId: user.id,
        projectId: project.id,
        role: "project_admin",
      });
    }
    return NextResponse.json(project, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Create failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
