import assert from "node:assert/strict";

import type { NormalizedRomDevice } from "../../src/normalized.ts";
import { sources } from "../../src/sources/registry.ts";

/**
 * Parse a fixture with the registered normalizer for its snapshot file. A
 * source test supplies the smallest payload that exercises the field mapping,
 * so an upstream rename fails here instead of only in the live-data test.
 *
 *   const [record] = parseSource("sakura.json", [{ codename: "zorn", ... }]);
 *
 * Passing a string sends it through unchanged, for text/HTML snapshots.
 */
export function parseSource(
  file: string,
  fixture: unknown,
): NormalizedRomDevice[] {
  const source = sources.find((entry) => entry.file === file);
  assert.ok(source, `no normalizer registered for ${file}`);
  return source.parse(
    typeof fixture === "string" ? fixture : JSON.stringify(fixture),
  );
}

/** The one record a fixture yields; fails when the payload yields another count. */
export function soleRecord(
  file: string,
  fixture: unknown,
  index = 0,
): NormalizedRomDevice {
  const records = parseSource(file, fixture);
  assert.ok(records[index], `${file}: no record at ${index}`);
  return records[index];
}
