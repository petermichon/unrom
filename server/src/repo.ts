import { readFileSync } from "node:fs";

import { PACKAGE_JSON_PATH } from "./paths.ts";

interface PackageJson {
  repository?: string | { url?: string };
}

const { repository } = JSON.parse(
  readFileSync(PACKAGE_JSON_PATH, "utf8"),
) as PackageJson;

const url = typeof repository === "string" ? repository : repository?.url;

if (!url) throw new Error("package.json is missing a repository URL");

/** Canonical repository URL, from `repository` in package.json. */
export const REPO_URL = url.replace(/^git\+/, "").replace(/\.git$/, "");
