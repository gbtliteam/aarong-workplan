import { cache } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { WorkplanView } from "@/components/WorkplanView";
import {
  getProjectBySlug,
  getProjectWorkplan,
  isReservedSlug,
} from "@/lib/platform";

type Props = { params: Promise<{ slug: string }> };

const loadPublicProject = cache(async (slug: string) => {
  if (!slug || isReservedSlug(slug)) return null;
  const project = await getProjectBySlug(slug);
  if (!project) return null;
  const workplan = await getProjectWorkplan(project);
  return { project, workplan };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadPublicProject(slug);
  if (!loaded) {
    return { title: "Not found" };
  }
  return {
    title: `${loaded.project.name} Workplan`,
    description: `${loaded.project.client} — Genesis Engineering Ltd.`,
  };
}

export default async function PublicProjectPage({ params }: Props) {
  await connection();
  const { slug } = await params;
  const loaded = await loadPublicProject(slug);
  if (!loaded) {
    notFound();
  }

  return (
    <WorkplanView
      workplan={loaded.workplan}
      tempStop={Boolean(loaded.project.tempStop)}
      tempStopReason={loaded.project.tempStopReason || ""}
    />
  );
}
