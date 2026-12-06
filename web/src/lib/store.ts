import { promises as fs } from "fs";
import path from "path";
import { Redis } from "@upstash/redis";
import type { Workplan } from "./types";

const DATA_PATH = path.join(process.cwd(), "data", "workplan.json");
const REDIS_KEY = "aarong:workplan";

function hasRedis() {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

function redis() {
  return Redis.fromEnv();
}

async function readSeed(): Promise<Workplan> {
  const raw = await fs.readFile(DATA_PATH, "utf8");
  return JSON.parse(raw) as Workplan;
}

async function readFileStore(): Promise<Workplan> {
  try {
    return await readSeed();
  } catch {
    return {
      title: "Tentative Project Schedule",
      submittedBy: "Genesis Engineering Ltd.",
      client: "Aarong Center PROJECT",
      projectStartDate: "2026-12-07",
      phases: ["Detection System Work"],
      tasks: [],
    };
  }
}

async function writeFileStore(data: Workplan) {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2), "utf8");
}

export async function getWorkplan(): Promise<Workplan> {
  if (hasRedis()) {
    const cached = await redis().get<Workplan>(REDIS_KEY);
    if (cached) return cached;
    const seed = await readSeed();
    await redis().set(REDIS_KEY, seed);
    return seed;
  }
  return readFileStore();
}

export async function saveWorkplan(data: Workplan): Promise<Workplan> {
  if (hasRedis()) {
    await redis().set(REDIS_KEY, data);
    return data;
  }

  // Local / non-Redis: persist to JSON file (works with `next dev` and local `next start`)
  try {
    await writeFileStore(data);
    return data;
  } catch (error) {
    const message =
      process.env.VERCEL === "1"
        ? "Vercel needs Upstash Redis for saving. Add UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN."
        : "Could not save workplan data.";
    throw new Error(message, { cause: error });
  }
}
