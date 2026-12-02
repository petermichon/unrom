import assert from "node:assert/strict";
import { test } from "node:test";

import {
  resolveVerifiedBoot,
  type VerifiedBootRule,
} from "../src/data/verified-boot.ts";

const RULES: VerifiedBootRule[] = [
  {
    romId: "grapheneos",
    scope: "rom",
    status: "supported",
    summary: "ROM-wide statement",
    sourceUrl: "https://grapheneos.org/features",
    verifiedAt: "2026-12-02",
  },
  {
    romId: "calyxos",
    scope: "device",
    vendor: "google",
    codename: "cheetah",
    status: "supported",
    summary: "Device statement",
    sourceUrl: "https://calyxos.org/",
    verifiedAt: "2026-12-02",
  },
];

test("a ROM-wide verified-boot statement applies to every device", () => {
  const info = resolveVerifiedBoot(RULES, "grapheneos", "google", "cheetah");

  assert.equal(info?.status, "supported");
  assert.equal(info?.scope, "rom");
  assert.equal(info?.sourceUrl, "https://grapheneos.org/features");
});

test("a device statement outranks the ROM-wide one", () => {
  const info = resolveVerifiedBoot(RULES, "calyxos", "google", "cheetah");

  assert.equal(info?.scope, "device");
  assert.equal(info?.summary, "Device statement");
});

test("a device statement does not cover another device", () => {
  assert.equal(
    resolveVerifiedBoot(RULES, "calyxos", "google", "panther"),
    null,
  );
});

test("a project with no statement stays unknown", () => {
  assert.equal(
    resolveVerifiedBoot(RULES, "lineageos", "google", "cheetah"),
    null,
  );
});
