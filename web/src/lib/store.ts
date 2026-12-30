import { promises as fs } from "fs";
import path from "path";
import { cache } from "react";
import { Redis } from "@upstash/redis";
import type { Workplan } from "./types";

const DATA_PATH = path.join(process.cwd(), "data", "workplan.json");
const REDIS_KEY = "aarong:workplan";
const GITHUB_REPO =
  process.env.GITHUB_REPO || "gbtliteam/aarong-workplan";
const GITHUB_PATH = process.env.GITHUB_DATA_PATH || "web/data/workplan.json";
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || "main";

function hasRedis() {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

function githubToken() {
  return process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
}

function hasGitHub() {
  return Boolean(githubToken());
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

type GitHubContentResponse = {
  sha?: string;
  content?: string;
  encoding?: string;
  message?: string;
};

async function githubRequest(url: string, init?: RequestInit) {
  const token = githubToken();
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  return res;
}

async function readGitHubStore(): Promise<{ data: Workplan; sha: string }> {
  const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_PATH}?ref=${GITHUB_BRANCH}`;
  const res = await githubRequest(url);
  const body = (await res.json()) as GitHubContentResponse;

  if (!res.ok || !body.content || !body.sha) {
    throw new Error(body.message || "Could not read workplan from GitHub");
  }

  const decoded = Buffer.from(body.content, "base64").toString("utf8");
  return { data: JSON.parse(decoded) as Workplan, sha: body.sha };
}

async function writeGitHubStore(data: Workplan): Promise<Workplan> {
  const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_PATH}`;
  const current = await readGitHubStore();
  const content = Buffer.from(JSON.stringify(data, null, 2), "utf8").toString(
    "base64"
  );

  const res = await githubRequest(url, {
    method: "PUT",
    body: JSON.stringify({
      message: "chore: update workplan data from admin",
      content,
      sha: current.sha,
      branch: GITHUB_BRANCH,
    }),
  });

  const body = (await res.json()) as GitHubContentResponse;
  if (!res.ok) {
    throw new Error(body.message || "Could not save workplan to GitHub");
  }

  return data;
}

const PROCESS_TTL_MS = 4000;
let processWorkplan: { at: number; data: Workplan } | null = null;
const requestWorkplan = cache((): { data: Workplan | null } => ({ data: null }));

async function readWorkplanUncached(): Promise<Workplan> {
  if (hasRedis()) {
    const cached = await redis().get<Workplan>(REDIS_KEY);
    if (cached) return cached;
    const seed = hasGitHub()
      ? (await readGitHubStore()).data
      : await readSeed();
    await redis().set(REDIS_KEY, seed);
    return seed;
  }

  if (hasGitHub()) {
    try {
      return (await readGitHubStore()).data;
    } catch {
      return readFileStore();
    }
  }

  return readFileStore();
}

export async function getWorkplan(): Promise<Workplan> {
  const slot = requestWorkplan();
  if (slot.data) return slot.data;

  if (
    processWorkplan &&
    Date.now() - processWorkplan.at < PROCESS_TTL_MS
  ) {
    slot.data = processWorkplan.data;
    return slot.data;
  }

  const data = await readWorkplanUncached();
  slot.data = data;
  processWorkplan = { at: Date.now(), data };
  return data;
}

function rememberWorkplan(data: Workplan) {
  requestWorkplan().data = data;
  processWorkplan = { at: Date.now(), data };
}

export async function saveWorkplan(data: Workplan): Promise<Workplan> {
  if (hasRedis()) {
    await redis().set(REDIS_KEY, data);
    rememberWorkplan(data);
    return data;
  }

  if (hasGitHub()) {
    const saved = await writeGitHubStore(data);
    // Keep local file in sync during development when possible
    try {
      await writeFileStore(saved);
    } catch {
      // ignore read-only filesystem on Vercel
    }
    rememberWorkplan(saved);
    return saved;
  }

  try {
    await writeFileStore(data);
    rememberWorkplan(data);
    return data;
  } catch (error) {
    const message =
      process.env.VERCEL === "1"
        ? "Add GITHUB_TOKEN in Vercel env so admin can save workplan data."
        : "Could not save workplan data.";
    throw new Error(message, { cause: error });
  }
}
