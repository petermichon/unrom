import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildDatabase } from "../src/build/database.ts";
import { createApi } from "../src/data/queries.ts";
import { buildRecord } from "../src/sources/adapter.ts";

test("a relock statement reaches the pair it covers", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const device = api.getDevice("google", "tokay");
    const line = (id: string) => device?.roms.find((rom) => rom.id === id);
    assert.equal(line("grapheneos")?.relock?.status, "supported");
    assert.equal(line("grapheneos")?.relock?.scope, "rom");
    // No statement is not "cannot be relocked".
    assert.equal(line("lineageos")?.relock, null);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the relock filter keeps only devices a project documents", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "caiman",
          name: "Pixel 9 Pro",
          brand: "Google",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);
    const options = { relock: "supported" as const };

    assert.equal(api.countDevices(options), 1);
    assert.deepEqual(
      api.listDevicesPage(options).map((device) => device.codename),
      ["tokay"],
    );

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the updated filter keeps devices with a recent build", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");
  const daysAgo = (days: number) => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - days);
    return date.toISOString().slice(0, 10);
  };

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "tokay",
          buildDate: daysAgo(10),
        }),
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "caiman",
          buildDate: daysAgo(200),
        }),
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "husky",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    assert.equal(api.countDevices({ updatedWithinDays: 90 }), 1);
    const [recent] = api.listDevicesPage({ updatedWithinDays: 90 });
    assert.equal(recent.codename, "tokay");
    assert.match(recent.match[0]?.facts[0] ?? "", /^build \d{4}-\d{2}-\d{2}$/);
    // A wider window reaches the older build but not the undated device.
    assert.equal(api.countDevices({ updatedWithinDays: 365 }), 2);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the support ranking puts one hardened project above volume", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");
  const daysAgo = (days: number) => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - days);
    return date.toISOString().slice(0, 10);
  };

  try {
    buildDatabase(
      [
        // One hardened project, one other current project.
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
          buildDate: daysAgo(5),
          securityPatch: daysAgo(5),
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
          buildDate: daysAgo(10),
        }),
        // Two current projects, no hardening.
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "caiman",
          name: "Pixel 9 Pro",
          brand: "Google",
          buildDate: daysAgo(3),
        }),
        buildRecord({
          romId: "calyxos",
          romName: "CalyxOS",
          codename: "caiman",
          name: "Pixel 9 Pro",
          brand: "Google",
          buildDate: daysAgo(4),
        }),
        // One current project, but outside the 30-day window.
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "bluejay",
          name: "Pixel 6a",
          brand: "Google",
          buildDate: daysAgo(60),
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const ranking = api.listSupportRankingDevices({ limit: 10 });
    assert.deepEqual(
      ranking.map((device) => device.codename),
      ["tokay", "caiman", "bluejay"],
    );
    assert.equal(ranking[0].hardened, 1);
    assert.equal(ranking[0].updated30, 2);
    assert.equal(ranking[0].updated90, 2);
    // A single hardened project outranks two current projects.
    assert.equal(ranking[1].hardened, 0);
    assert.equal(ranking[1].updated30, 2);
    // A current-but-not-recent build still ranks below a recent one.
    assert.equal(ranking[2].updated30, 0);
    assert.equal(ranking[2].updated90, 1);
    assert.equal(api.countSupportRankingDevices(), 3);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a device-scoped relock statement beats the ROM-wide one", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
          relock: {
            status: "unsupported",
            summary: "not lockable on this revision",
            sourceUrl: "https://example.com/tokay",
            verifiedAt: "2026-11-15",
          },
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const relock = api.getDevice("google", "tokay")?.roms[0]?.relock;
    assert.equal(relock?.status, "unsupported");
    assert.equal(relock?.scope, "device");
    assert.equal(relock?.sourceUrl, "https://example.com/tokay");

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the hardened filter keeps documented ROMs on relockable devices", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
        // Documents patches and mitigations? No entry, so it cannot qualify
        // even though it documents relocking.
        buildRecord({
          romId: "calyxos",
          romName: "CalyxOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);
    const options = { hardened: true };

    assert.equal(api.countDevices(options), 1);
    const [tokay] = api.listDevicesPage(options);
    assert.equal(tokay.codename, "tokay");
    // The row explains itself: which ROM and which pages state the facts.
    assert.deepEqual(
      tokay.match.map((match) => match.filter),
      ["hardened"],
    );
    assert.equal(tokay.match[0]?.romId, "grapheneos");
    assert.deepEqual(
      tokay.match[0]?.sources.map((source) => source.label),
      ["relocking", "security updates", "exploit protections"],
    );
    // Another device with no grapheneos build is not included.
    assert.equal(api.countDevices({ hardened: true, query: "caiman" }), 0);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("verified boot is a project-level fact on the pair", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const device = api.getDevice("google", "tokay");
    const line = (id: string) => device?.roms.find((rom) => rom.id === id);
    assert.equal(line("grapheneos")?.verifiedBoot?.status, "supported");
    assert.equal(line("grapheneos")?.verifiedBoot?.scope, "rom");
    // A project with no statement is unknown, not "verified boot absent".
    assert.equal(line("lineageos")?.verifiedBoot, null);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the options index lists device–ROM pairs and filters them", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
        buildRecord({
          romId: "calyxos",
          romName: "CalyxOS",
          codename: "tokay",
          name: "Pixel 9",
          brand: "Google",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "heart",
          name: "Lenovo Z5 Pro GT",
          brand: "Lenovo",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const all = api.listOptionsPage({});
    assert.equal(all.total, 3);
    assert.deepEqual(
      all.options.map((option) => `${option.codename}/${option.romId}`).sort(),
      ["heart/lineageos", "tokay/calyxos", "tokay/grapheneos"],
    );

    const hardened = api.listOptionsPage({ hardened: true });
    assert.equal(hardened.total, 1);
    assert.equal(hardened.options[0]?.romId, "grapheneos");
    assert.equal(hardened.options[0]?.hardened, true);

    // The pair surface carries the evidence a pair page would need.
    const detail = api.getDevice("google", "tokay");
    const graphene = detail?.roms.find((rom) => rom.id === "grapheneos");
    assert.equal(graphene?.status, "active");
    assert.match(graphene?.hardening?.patches.sourceUrl ?? "", /grapheneos/);

    const relock = api.listOptionsPage({ relock: "supported" });
    assert.ok(relock.total > 0);
    assert.ok(
      relock.options.every((option) => option.relock?.status === "supported"),
    );

    // Pagination reports the filtered total, not the page length.
    const page = api.listOptionsPage({ limit: 1, offset: 1 });
    assert.equal(page.options.length, 1);
    assert.equal(page.total, 3);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an unofficial build is labelled, not hidden or inferred", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "projectpixelage",
          romName: "Project PixelAge",
          codename: "lancelot",
          name: "Redmi 9",
          brand: "Xiaomi",
          buildDate: "2025-02-07",
          buildKind: "unofficial",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "lancelot",
          name: "Redmi 9",
          brand: "Xiaomi",
          buildDate: "2026-11-28",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const roms = api.getDevice("xiaomi", "lancelot")?.roms ?? [];
    assert.equal(
      roms.find((rom) => rom.id === "projectpixelage")?.buildKind,
      "unofficial",
    );
    // No statement is unknown, never "official".
    assert.equal(
      roms.find((rom) => rom.id === "lineageos")?.buildKind,
      "unknown",
    );
    assert.equal(
      api.listOptionsPage({ rom: "projectpixelage" }).options[0]?.buildKind,
      "unofficial",
    );

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
