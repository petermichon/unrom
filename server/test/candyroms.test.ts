import assert from "node:assert/strict";
import { test } from "node:test";

import { parseCandyRoms } from "../src/sources/candyroms.ts";

const ROSTER_URL =
  "https://github.com/CandyRoms/official_devices/blob/c11/devices.json";

const raw = JSON.stringify([
  {
    device_name: "Pixel 4a",
    codename: "sunfish",
    // The c11 snapshot builds this URL with a hyphen and no trailing slash;
    // XDA answers 404 and only the thread id resolves.
    xda_thread:
      "https://forum.xda-developers.com/t/rom-official-11-0-0_r32-candy11-for-google-pixel-4a-sunfish-4247413",
    datetime: 1614317411,
    romtype: "OFFICIAL",
    url: "https://sourceforge.net/projects/CandyRoms/files/Official/eleven/sunfish/Candy-sunfish-11.0-OFFICIAL-20210226-0030.zip",
  },
  {
    device_name: "OnePlus 7T",
    codename: "hotdogb",
    datetime: 1616619660,
    url: "https://sourceforge.net/projects/CandyRoms/files/Official/eleven/hotdogb/Candy-hotdogb-11.0-OFFICIAL-20210324-1702.zip",
  },
  // The roster repeats a device; the newest build describes it.
  {
    device_name: "OnePlus 7T",
    codename: "hotdogb",
    datetime: 1619000000,
    url: "https://sourceforge.net/projects/CandyRoms/files/Official/eleven/hotdogb/Candy-hotdogb-11.0-OFFICIAL-20210421-0000.zip",
  },
  // The project's own download host, not SourceForge: no folder to cite.
  {
    device_name: "Redmi Note 7 Pro",
    codename: "violet",
    datetime: 1615398794,
    url: "https://candy.hr83.in/11/violet/Candy-violet-11.0-OFFICIAL-20210310-1753.zip",
  },
]);

test("CandyRoms cites the SourceForge device folder, not the malformed thread", () => {
  const records = parseCandyRoms(raw);
  const sunfish = records.find((record) => record.codename === "sunfish");

  assert.ok(sunfish);
  assert.equal(
    sunfish.referenceUrl,
    "https://sourceforge.net/projects/CandyRoms/files/Official/eleven/sunfish/",
  );
  assert.equal(sunfish.referenceKind, "derived");
  assert.equal(sunfish.name, "Pixel 4a");
  assert.equal(sunfish.buildDate, "2021-02-26");
  assert.equal(sunfish.buildKind, "official");
});

test("CandyRoms keeps a build's kind when no flag is published", () => {
  const records = parseCandyRoms(raw);
  const violet = records.find((record) => record.codename === "violet");

  assert.ok(violet);
  assert.equal(violet.buildKind, "unknown");
});

test("CandyRoms falls back to the roster when a build is off SourceForge", () => {
  const records = parseCandyRoms(raw);
  const violet = records.find((record) => record.codename === "violet");

  assert.ok(violet);
  assert.equal(violet.referenceUrl, ROSTER_URL);
  assert.equal(violet.referenceKind, "observed");
});

test("CandyRoms keeps one record per codename with the newest build", () => {
  const records = parseCandyRoms(raw);
  const hotdogb = records.filter((record) => record.codename === "hotdogb");

  assert.equal(hotdogb.length, 1);
  assert.equal(hotdogb[0]!.buildDate, "2021-04-21");
});

test("CandyRoms drops an entry with no codename", () => {
  const records = parseCandyRoms(
    JSON.stringify([{ device_name: "Nameless", codename: " " }]),
  );

  assert.deepEqual(records, []);
});
