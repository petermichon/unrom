import { DB_PATH } from "../paths.ts";
import { createApi } from "../data/queries.ts";
import {
  INSTALL_GUIDE_PROJECTS,
  PROJECT_INSTALL_GUIDES,
  installGuide,
} from "../data/install-guides.ts";

// Probe one known pair per project whose install guide unrom links. The guide
// URL is built from a codename, so a project that moves its documentation would
// leave every pair page with a dead link until a reader reports it. The check
// samples one supported device per project: enough to catch a pattern change,
// not a crawler.
//
// 404/410 is a dead guide and fails the refresh. 403, 429, 5xx and timeouts are
// unknown — a bot wall is not evidence that the page is gone — and are logged
// without failing, matching the reference checks.

const UA = "unrom-install-guide-check/1.0 (+https://unrom.com)";
const TIMEOUT_MS = 20_000;

type State = "ok" | "dead" | "unknown";

const api = createApi(DB_PATH);
const mappings = api.listMappings();
api.close();

const results: Array<{
  project: string;
  url: string | null;
  state: State;
  detail: string;
}> = [];

async function probe(label: string, url: string): Promise<void> {
  try {
    const response = await fetch(url, {
      redirect: "follow",
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.body?.cancel();

    if (response.ok) {
      results.push({ project: label, url, state: "ok", detail: "" });
    } else if (response.status === 404 || response.status === 410) {
      results.push({
        project: label,
        url,
        state: "dead",
        detail: `HTTP ${response.status}`,
      });
    } else {
      results.push({
        project: label,
        url,
        state: "unknown",
        detail: `HTTP ${response.status}`,
      });
    }
  } catch (error) {
    results.push({
      project: label,
      url,
      state: "unknown",
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}

for (const project of INSTALL_GUIDE_PROJECTS) {
  const candidates = mappings.filter((mapping) => mapping.romId === project.id);
  const mapping =
    candidates.find((candidate) => candidate.build?.date) ?? candidates[0];
  if (!mapping) {
    results.push({
      project: project.name,
      url: null,
      state: "dead",
      detail: "no supported device in the dataset",
    });
    continue;
  }

  const url = installGuide(
    project.id,
    mapping.reportedCodename ?? mapping.codename,
  );
  if (!url) {
    results.push({
      project: project.name,
      url: null,
      state: "dead",
      detail: "no guide for the sampled device",
    });
    continue;
  }

  await probe(project.name, url);
}

for (const guide of PROJECT_INSTALL_GUIDES) {
  await probe(guide.name, guide.url);
}

for (const result of results) {
  const mark =
    result.state === "ok" ? "✓" : result.state === "dead" ? "✗" : "?";
  const suffix = result.detail ? ` (${result.detail})` : "";
  console.log(
    `${mark} ${result.project} install guide${suffix}${result.url ? ` → ${result.url}` : ""}`,
  );
}

const dead = results.filter((result) => result.state === "dead").length;
const unknown = results.filter((result) => result.state === "unknown").length;
if (dead > 0) {
  console.log(
    `\n${results.length - dead - unknown} of ${results.length} guide(s) reachable; ${dead} dead, ${unknown} unknown`,
  );
  process.exit(1);
}

console.log(
  `✓ ${results.length - unknown} of ${results.length} install guide(s) reachable; ${unknown} unknown`,
);
