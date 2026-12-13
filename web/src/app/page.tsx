import { notFound } from "next/navigation";

/** Root URL intentionally has no project — use /{slug}. */
export default function HomePage() {
  notFound();
}
