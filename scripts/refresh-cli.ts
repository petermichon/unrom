import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import {
  SNAPSHOT_PATHS,
  buildRefreshReport,
  snapshotOnly,
} from "./refresh-decisions.ts";
import type { RefreshCheck, RefreshReportInput } from "./refresh-decisions.ts";

// The shell orchestration asks this CLI for the decisions it cannot express
// cleanly: which paths count as snapshots, whether a diff is snapshot-only, and
// the final status written to a report the scheduler can read.

const REPORT_PATH = resolve(
  import.meta.dirname,
  "../server/dist/refresh-report.json",
);

function git(args: string[]): string {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr.trim()}`);
  }
  return result.stdout;
}

function stdin(): string {
  return readFileSync(0, "utf8");
}

/** `git status --porcelain` lines to repo-relative paths. */
function changedPaths(output: string): string[] {
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => line.slice(3).trim())
    .map((path) => {
      const arrow = path.indexOf(" -> ");
      return arrow === -1 ? path : path.slice(arrow + 4);
    });
}

type ReportSpec = Omit<
  RefreshReportInput,
  "generatedAt" | "changedFiles" | "head"
>;

function parseReportSpec(raw: string): ReportSpec {
  const data = JSON.parse(raw) as Record<string, unknown>;
  const ingest = data.ingest as Record<string, unknown> | undefined;
  const checks = data.checks as unknown;
  if (
    typeof data.startedAt !== "string" ||
    !ingest ||
    typeof ingest.refreshed !== "number" ||
    typeof ingest.failed !== "number" ||
    typeof ingest.code !== "number" ||
    !Array.isArray(checks) ||
    !checks.every(
      (check): check is RefreshCheck =>
        typeof (check as RefreshCheck).name === "string" &&
        typeof (check as RefreshCheck).code === "number",
    ) ||
    typeof data.commitAllowed !== "boolean" ||
    typeof data.committed !== "boolean" ||
    typeof data.pushed !== "boolean"
  ) {
    throw new Error("refresh report: malformed input");
  }
  return {
    startedAt: data.startedAt,
    ingest: {
      refreshed: ingest.refreshed,
      failed: ingest.failed,
      code: ingest.code,
    },
    checks,
    commitAllowed: data.commitAllowed,
    committed: data.committed,
    pushed: data.pushed,
  };
}

const [command] = process.argv.slice(2);

switch (command) {
  case "snapshot-paths": {
    process.stdout.write(SNAPSHOT_PATHS.join("\n") + "\n");
    break;
  }
  case "snapshot-only": {
    const files = stdin()
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    process.exitCode = snapshotOnly(files) ? 0 : 1;
    break;
  }
  case "report": {
    const spec = parseReportSpec(stdin());
    const changedFiles = spec.committed
      ? git(["show", "--name-only", "--format=", "HEAD"])
          .split("\n")
          .filter(Boolean)
      : changedPaths(git(["status", "--porcelain", "--", ...SNAPSHOT_PATHS]));

    const report = buildRefreshReport({
      ...spec,
      generatedAt: new Date().toISOString(),
      changedFiles,
      head: git(["rev-parse", "--short", "HEAD"]).trim() || null,
    });

    mkdirSync(dirname(REPORT_PATH), { recursive: true });
    writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + "\n");
    console.log(
      `refresh ${report.reason}: ${report.changedFiles.length} file(s), ` +
        `status ${report.status} → ${REPORT_PATH}`,
    );
    process.exitCode = report.status;
    break;
  }
  default: {
    console.error(
      "usage: refresh-cli.ts snapshot-paths | snapshot-only | report",
    );
    process.exitCode = 2;
  }
}
