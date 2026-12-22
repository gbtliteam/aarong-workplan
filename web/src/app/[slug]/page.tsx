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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) {
    return { title: "Not found" };
  }
  return {
    title: `${project.name} Workplan`,
    description: `${project.client} — Genesis Engineering Ltd.`,
  };
}

export default async function PublicProjectPage({ params }: Props) {
  await connection();
  const { slug } = await params;

  if (!slug || isReservedSlug(slug)) {
    notFound();
  }

  const project = await getProjectBySlug(slug);
  if (!project) {
    notFound();
  }

  const workplan = await getProjectWorkplan(project);
  return (
    <WorkplanView
      workplan={workplan}
      tempStop={Boolean(project.tempStop)}
      tempStopReason={project.tempStopReason || ""}
    />
  );
}
