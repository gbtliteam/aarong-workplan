import { connection } from "next/server";
import { WorkplanView } from "@/components/WorkplanView";
import { getWorkplan } from "@/lib/store";

export default async function HomePage() {
  await connection();
  const workplan = await getWorkplan();
  return <WorkplanView workplan={workplan} />;
}
