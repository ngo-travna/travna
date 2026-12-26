// Build-time GPX download with a cache, so the (often several MB) GPX files in
// Supabase Storage are not downloaded again and again.
//
// - Within one build, each file is downloaded once and shared (the overview map
//   and every trail's track file use the same download).
// - Between builds, files are kept in node_modules/.astro/travna-gpx, which
//   Cloudflare Pages keeps when "Build cache" is enabled for the project.
//   The next build asks Supabase "changed since <Last-Modified>?"; an unchanged
//   file comes back as an empty 304 answer, so it costs next to no egress.

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const CACHE_DIR = path.join(process.cwd(), "node_modules", ".astro", "travna-gpx");

const inThisBuild = new Map<string, Promise<string>>();

export function fetchGpxText(url: string): Promise<string> {
  let pending = inThisBuild.get(url);
  if (!pending) {
    pending = download(url);
    inThisBuild.set(url, pending);
  }
  return pending;
}

async function download(url: string): Promise<string> {
  const key = createHash("sha1").update(url).digest("hex");
  const bodyPath = path.join(CACHE_DIR, `${key}.gpx`);
  const metaPath = path.join(CACHE_DIR, `${key}.json`);

  let cachedBody: string | null = null;
  let lastModified: string | null = null;
  try {
    lastModified = JSON.parse(await readFile(metaPath, "utf8")).lastModified ?? null;
    cachedBody = await readFile(bodyPath, "utf8");
  } catch {
    // Nothing cached yet.
  }

  const headers: Record<string, string> = {};
  if (cachedBody !== null && lastModified) headers["If-Modified-Since"] = lastModified;

  const response = await fetch(url, { headers });

  if (response.status === 304 && cachedBody !== null) return cachedBody;

  if (!response.ok) {
    if (cachedBody !== null) {
      console.warn(`GPX: HTTP ${response.status} for ${url}, using the cached copy`);
      return cachedBody;
    }
    throw new Error(`HTTP ${response.status}`);
  }

  const text = await response.text();

  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(bodyPath, text);
    await writeFile(metaPath, JSON.stringify({ lastModified: response.headers.get("last-modified") }));
  } catch (err) {
    console.warn("GPX: could not write the cache:", err);
  }

  return text;
}
