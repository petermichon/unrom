import assert from "node:assert/strict";
import { test } from "node:test";
import { PLAY_DEVICES_FILE } from "../src/sources/play-devices.ts";
import { ALLOWED_EMPTY_FILES, sources } from "../src/sources/registry.ts";
import {
  listDataFiles,
  parseAllSources,
  validateSources,
} from "../src/validate.ts";

test("every source parses and yields records", async () => {
  const results = await validateSources();
  for (const result of results) {
    assert.equal(result.error, undefined, `${result.file}: ${result.error}`);
    assert.ok(
      result.records > 0 || ALLOWED_EMPTY_FILES.has(result.file),
      `${result.file} produced no records`,
    );
  }
});

test("every raw data file has a normalizer", async () => {
  const covered = new Set(sources.map((source) => source.file));
  const files = await listDataFiles();
  assert.ok(
    files.includes(PLAY_DEVICES_FILE),
    `${PLAY_DEVICES_FILE} is required for the catalogue`,
  );
  const uncovered = files.filter(
    (file) => !covered.has(file) && file !== PLAY_DEVICES_FILE,
  );
  assert.deepEqual(
    uncovered,
    [],
    `uncovered data files: ${uncovered.join(", ")}`,
  );
});

test("sources that publish a build timestamp date their records", async () => {
  const records = await parseAllSources();
  const romIds = [
    "candyroms",
    "derpfest",
    "evolutionx",
    "pixelos",
    "pixelextended",
    "projectpixelage",
    "superioros",
    "witaqua",
  ];

  for (const romId of romIds) {
    const built = records.filter(
      (record) => record.romId === romId && record.hasBuild,
    );
    assert.ok(built.length > 0, `${romId} has no build records`);
    assert.deepEqual(
      built
        .filter((record) => record.buildDate === null)
        .map((r) => r.codename),
      [],
      `${romId} records without a build date`,
    );
  }
});
