import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import Database from "better-sqlite3";

import { buildDatabase } from "../src/build/database.ts";
import type { DeviceSeed } from "../src/build/database.ts";
import { createApi } from "../src/data/queries.ts";
import {
  EXCLUDED_CODENAMES,
  canonicalCodename,
  expandCodename,
  isExcludedCodename,
  isValidCodename,
  vendorForBrand,
} from "../src/data/identity.ts";
import { DEVICE_NAMES } from "../src/data/registry.ts";
import { PLAY_DEVICES_FILE } from "../src/sources/play-devices.ts";
import {
  buildRecord,
  createParser,
  isCitation,
  normalizeBuildKind,
  normalizeDate,
  selectors,
} from "../src/sources/adapter.ts";
import { parseKaliNetHunter } from "../src/sources/kali-nethunter.ts";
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

test("build produces a consistent dataset", async () => {
  const records = await parseAllSources();
  assert.ok(records.length > 0, "no records parsed");

  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const result = buildDatabase(records, dbPath);
    assert.ok(result.romCount > 0, "no roms");
    assert.ok(result.deviceCount > 0, "no devices");
    assert.ok(result.edgeCount > 0, "no edges");

    const db = new Database(dbPath, { readonly: true });
    const count = (sql: string) => (db.prepare(sql).get() as { c: number }).c;

    assert.equal(
      count(
        "select count(*) c from (select rom_id, vendor, codename from rom_devices group by 1,2,3 having count(*) > 1)",
      ),
      0,
      "duplicate edges",
    );
    assert.equal(
      count("select count(*) c from devices where codename like '%/%'"),
      0,
      "combined codenames became devices",
    );

    // The registry owns casing. A source spelling (`fp3`) and the curated one
    // (`FP3`) must resolve to one device, or the empty row shadows the coverage.
    assert.deepEqual(
      db
        .prepare(
          "select vendor, lower(codename) as codename, count(*) as n from devices group by vendor, lower(codename) having n > 1",
        )
        .all(),
      [],
      "case-only duplicate devices",
    );
    const fp3 = db
      .prepare(
        "select codename, name, covered from devices where vendor = 'fairphone' and lower(codename) = 'fp3'",
      )
      .all() as Array<{ codename: string; name: string; covered: number }>;
    assert.equal(fp3.length, 1, "one Fairphone 3 device");
    assert.equal(fp3[0].codename, "FP3");
    assert.equal(fp3[0].name, "Fairphone 3");
    assert.equal(fp3[0].covered, 1, "Fairphone 3 keeps its ROM builds");

    // A variant's stored count includes the covering build's ROMs, so search
    // can rank on it.
    const variantCounts = db
      .prepare(
        "select codename, rom_count from devices where vendor = 'xiaomi' and codename in ('sweet', 'sweetin')",
      )
      .all() as Array<{ codename: string; rom_count: number }>;
    assert.equal(variantCounts.length, 2);
    assert.ok(variantCounts.every((row) => row.rom_count > 0));
    assert.equal(variantCounts[0].rom_count, variantCounts[1].rom_count);

    // Alias resolution is emitted as an artifact; every alias must resolve to a
    // device that actually exists.
    for (const alias of result.aliases) {
      const found = db
        .prepare("select 1 from devices where vendor = ? and codename = ?")
        .get(alias.vendor, alias.codename);
      assert.ok(found, `alias ${alias.alias} points at a missing device`);
    }
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the build timestamp comes from the snapshot", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const iso = "2020-01-02T03:04:05.000Z";
    const built = buildDatabase([], dbPath, [], new Set(), iso);
    assert.equal(built.generatedAt, iso);

    const api = createApi(dbPath);
    assert.equal(api.getMeta().generatedAt, iso);
    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("aliases are part of the content hash", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));

  try {
    const plainPath = join(dir, "plain.sqlite");
    const aliasPath = join(dir, "alias.sqlite");
    const base = {
      romId: "test-rom",
      romName: "Test ROM",
      brand: "Huawei",
    };
    const plain = buildRecord({ ...base, codename: "madrid" });
    const withAlias = buildRecord({ ...base, codename: "HWMRD-M1" });

    const plainBuild = buildDatabase([plain], plainPath);
    const aliasBuild = buildDatabase([withAlias], aliasPath);
    assert.deepEqual(plainBuild.aliases, []);
    assert.deepEqual(
      aliasBuild.aliases.map((alias) => alias.alias),
      ["HWMRD-M1"],
    );

    const hashOf = (path: string) => {
      const api = createApi(path);
      const hash = api.getMeta().contentHash;
      api.close();
      return hash;
    };
    assert.notEqual(hashOf(plainPath), hashOf(aliasPath));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("combined codenames expand to real devices", () => {
  assert.deepEqual(expandCodename("vayu/bhima"), ["vayu", "bhima"]);
  assert.deepEqual(expandCodename("haydnin/haydn"), ["haydnin", "haydn"]);
  assert.deepEqual(expandCodename("raphael/in"), ["raphael"]);
  assert.deepEqual(expandCodename("sapphire/sapphiren"), [
    "sapphire",
    "sapphiren",
  ]);
  assert.deepEqual(expandCodename("ginkgo/willow"), ["ginkgo", "willow"]);
  assert.deepEqual(expandCodename("mojito/sunny"), ["mojito", "sunny"]);
  assert.deepEqual(expandCodename("single"), ["single"]);
  assert.deepEqual(expandCodename("a/b/c"), ["a", "b", "c"]);
});

test("Kali variant keys resolve to real codenames", () => {
  const records = parseKaliNetHunter(`
- surya-16:
    model: Xiaomi Poco X3 NFC (PixelOS)
- oneplus-nord:
    model: OnePlus Nord
- oneplus6:
    model: OnePlus 6 / 6T
- stone-crdroid12:
    model: POCO X5 5G
`);
  assert.deepEqual(records.map((record) => record.codename).sort(), [
    "avicii",
    "enchilada",
    "fajita",
    "stone",
    "surya",
  ]);
});

test("Teracube 2e batch codenames resolve", () => {
  // iodéOS `2e` and /e/OS `zirconia` are the same 2020 hardware; `emerald` is
  // the distinct 2021 batch.
  assert.equal(canonicalCodename("teracube", "2e"), "zirconia");
  assert.equal(canonicalCodename("teracube", "emerald"), "emerald");
});

test("brands map to manufacturers", () => {
  assert.equal(vendorForBrand("Poco"), "xiaomi");
  assert.equal(vendorForBrand("POCO"), "xiaomi");
  assert.equal(vendorForBrand("Redmi"), "xiaomi");
  assert.equal(vendorForBrand("Xiaomi"), "xiaomi");
  assert.equal(vendorForBrand("realme"), "realme");
  assert.equal(vendorForBrand("ZUK"), "lenovo");
  assert.equal(vendorForBrand("LGE"), "lg");
  assert.equal(vendorForBrand("Amazon"), "amazon");
  assert.equal(vendorForBrand("SDMC"), "sdmc");
  assert.equal(vendorForBrand("Ulefone"), "ulefone");
  assert.equal(vendorForBrand("Daylight"), "daylight");
  assert.equal(vendorForBrand("onn."), "walmart");
  assert.equal(vendorForBrand(null), null);
});

test("reference gate rejects non-citation URLs", () => {
  for (const url of [
    "https://t.me/somegroup",
    "https://telegram.me/somegroup",
    "https://discord.gg/invite",
    "https://example.com/build/rom.zip",
    "https://github.com/CherishOS/releases/download/poco-x6pro",
    "https://www.pling.com/p/1234567/",
    "#",
    "not a url",
    null,
  ]) {
    assert.equal(isCitation(url), false, `${url} should not be a citation`);
  }

  for (const url of [
    "https://evolution-x.org/device/stone",
    "https://xdaforums.com/t/rom-some-device.123/",
    "https://wiki.lineageos.org/devices/stone/",
  ]) {
    assert.equal(isCitation(url), true, `${url} should be a citation`);
  }
});

test("shared raw references fall through to the reference page", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    referenceUrl: ["thread", "source"],
    referencePage: "https://example.com/{codename}",
  });

  const records = parse(
    JSON.stringify([
      { codename: "shared-a", thread: "https://example.com/one" },
      { codename: "shared-b", thread: "https://example.com/one" },
      { codename: "unique", thread: "https://xdaforums.com/t/unique.1/" },
      { codename: "contact", thread: "https://t.me/group" },
      {
        codename: "fallback",
        thread: "https://t.me/group",
        source: "https://example.com/pinned/fallback",
      },
    ]),
  );

  const byCodename = new Map(
    records.map((record) => [record.codename, record.referenceUrl]),
  );
  assert.equal(byCodename.get("shared-a"), "https://example.com/shared-a");
  assert.equal(byCodename.get("shared-b"), "https://example.com/shared-b");
  assert.equal(byCodename.get("unique"), "https://xdaforums.com/t/unique.1/");
  assert.equal(byCodename.get("contact"), "https://example.com/contact");
  assert.equal(
    byCodename.get("fallback"),
    "https://example.com/pinned/fallback",
  );
});

test("a reference path that maps over a list keeps one citation per device", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    referenceUrl: ["bases[].thread"],
    referencePage: "https://example.com/{codename}",
  });

  const records = parse(
    JSON.stringify([
      {
        codename: "own",
        bases: [
          { thread: "https://xdaforums.com/t/own.1/" },
          { thread: "https://xdaforums.com/t/legacy.9/" },
        ],
      },
      {
        codename: "other",
        bases: [
          { thread: "https://xdaforums.com/t/other.2/" },
          { thread: "https://xdaforums.com/t/legacy.9/" },
        ],
      },
      {
        codename: "shared-only",
        bases: [
          { thread: "https://xdaforums.com/t/legacy.9/" },
          { thread: "https://xdaforums.com/t/legacy.9/" },
        ],
      },
    ]),
  );

  const byCodename = new Map(
    records.map((record) => [record.codename, record.referenceUrl]),
  );
  // The device's own thread wins; a legacy thread shared by two devices is
  // not device-specific, and a joined pair is never published as a citation.
  assert.equal(byCodename.get("own"), "https://xdaforums.com/t/own.1/");
  assert.equal(byCodename.get("other"), "https://xdaforums.com/t/other.2/");
  assert.equal(
    byCodename.get("shared-only"),
    "https://example.com/shared-only",
  );
});

test("retired roster entries are dropped", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.devices("devices", { enabledKey: "enabled" }),
  });

  const records = parse(
    JSON.stringify({
      devices: [
        { codename: "live", enabled: true },
        { codename: "retired", enabled: false },
        { codename: "unstated" },
      ],
    }),
  );

  assert.deepEqual(
    records.map((record) => record.codename),
    ["live", "unstated"],
  );
});

test("built references are marked derived, published ones observed", () => {
  const template = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    referencePage: "https://example.com/devices/{codename}",
  });
  const [derived] = template(JSON.stringify([{ codename: "alpha" }]));
  assert.equal(derived.referenceUrl, "https://example.com/devices/alpha");
  assert.equal(derived.referenceKind, "derived");

  const published = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    referenceUrl: ["thread"],
    referencePage: "https://example.com/devices/{codename}",
  });
  const [observed] = published(
    JSON.stringify([{ codename: "beta", thread: "https://example.com/beta" }]),
  );
  assert.equal(observed.referenceUrl, "https://example.com/beta");
  assert.equal(observed.referenceKind, "observed");
});

test("a claim with neither a citation nor a build is not published", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        // Dead derived citation, no build date: nothing left to check.
        buildRecord({
          romId: "r1",
          romName: "R1",
          codename: "deadpool",
          referenceUrl: "https://example.com/deadpool",
          referenceKind: "derived",
        }),
        // Dead derived citation, but the build date still proves a build.
        buildRecord({
          romId: "r2",
          romName: "R2",
          codename: "olivewood",
          referenceUrl: "https://example.com/olivewood",
          referenceKind: "derived",
          buildDate: "2022-01-26",
        }),
        // Observed citations are evidence and are never dropped.
        buildRecord({
          romId: "r3",
          romName: "R3",
          codename: "alpha",
          referenceUrl: "https://example.com/alpha",
          referenceKind: "observed",
        }),
      ],
      dbPath,
      [],
      new Set([
        "https://example.com/deadpool",
        "https://example.com/olivewood",
        "https://example.com/alpha",
      ]),
    );

    const db = new Database(dbPath, { readonly: true });
    const row = (romId: string) =>
      db
        .prepare(
          "select reference_url url, reference_kind kind, build_date date from rom_devices where rom_id = ?",
        )
        .get(romId) as
        { url: string | null; kind: string; date: string | null } | undefined;

    assert.equal(row("r1"), undefined);
    assert.deepEqual(row("r2"), {
      url: null,
      kind: "derived",
      date: "2022-01-26",
    });
    assert.deepEqual(row("r3"), {
      url: "https://example.com/alpha",
      kind: "observed",
      date: null,
    });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a claim kept alive by a relock statement survives a dead citation", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "r1",
          romName: "R1",
          codename: "relockonly",
          referenceUrl: "https://example.com/relockonly",
          referenceKind: "derived",
          relock: {
            status: "supported",
            summary: "the project says this device can be relocked",
            sourceUrl: "https://example.com/statement",
            verifiedAt: "2026-11-15",
          },
        }),
      ],
      dbPath,
      [],
      new Set(["https://example.com/relockonly"]),
    );

    const db = new Database(dbPath, { readonly: true });
    const row = db
      .prepare(
        "select reference_url url from rom_devices where rom_id = ? and codename = ?",
      )
      .get("r1", "relockonly") as { url: string | null } | undefined;
    assert.deepEqual(row, { url: null });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a blocked host drops its derived citations, not observed ones", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "r1",
          romName: "R1",
          codename: "phone",
          referenceUrl: "https://axpos.example/devices/phone/",
          referenceKind: "derived",
          buildDate: "2026-01-01",
        }),
        buildRecord({
          romId: "r2",
          romName: "R2",
          codename: "tablet",
          referenceUrl: "https://axpos.example/tablet",
          referenceKind: "observed",
        }),
        buildRecord({
          romId: "r3",
          romName: "R3",
          codename: "watch",
          referenceUrl: "https://dev.axpos.example/watch",
          referenceKind: "derived",
          buildDate: "2026-01-01",
        }),
        buildRecord({
          romId: "r4",
          romName: "R4",
          codename: "tv",
          referenceUrl: "https://live.example/tv",
          referenceKind: "derived",
        }),
      ],
      dbPath,
      [],
      new Set(),
      undefined,
      [
        {
          host: "axpos.example",
          added: "2026-11-26",
          reason: "domain does not resolve",
        },
      ],
    );

    const db = new Database(dbPath, { readonly: true });
    const row = (romId: string) =>
      db
        .prepare(
          "select reference_url url, reference_kind kind from rom_devices where rom_id = ?",
        )
        .get(romId) as { url: string | null; kind: string };

    assert.deepEqual(row("r1"), { url: null, kind: "derived" });
    assert.deepEqual(row("r2"), {
      url: "https://axpos.example/tablet",
      kind: "observed",
    });
    assert.deepEqual(row("r3"), { url: null, kind: "derived" });
    assert.deepEqual(row("r4"), {
      url: "https://live.example/tv",
      kind: "derived",
    });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("build metadata follows the newest entry for a device", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    buildDate: ["timestamp"],
    securityPatch: ["os_patch_level"],
  });

  const records = parse(
    JSON.stringify([
      // Two builds for one device: the newer one describes it.
      {
        codename: "sunfish",
        timestamp: "2025-01-02T00:00:00Z",
        os_patch_level: "2024-12-01",
      },
      {
        codename: "sunfish",
        timestamp: "2026-04-05T00:00:00Z",
        os_patch_level: "2026-03-01",
      },
      // Unix seconds, as crDroid and Lunaris publish them.
      {
        codename: "redfin",
        timestamp: 1794674758,
        os_patch_level: "2026-11-01",
      },
    ]),
  );

  const line = (codename: string) =>
    records.find((record) => record.codename === codename);
  assert.equal(records.length, 2);
  assert.equal(line("sunfish")?.buildDate, "2026-04-05");
  assert.equal(line("sunfish")?.securityPatch, "2026-03-01");
  assert.equal(line("redfin")?.buildDate, "2026-11-14");
  assert.equal(line("redfin")?.securityPatch, "2026-11-01");
});

test("dates are normalized or dropped, never passed through", () => {
  assert.equal(normalizeDate(1794674758), "2026-11-14");
  assert.equal(normalizeDate("2026-11-14"), "2026-11-14");
  assert.equal(normalizeDate("2026-11-14T10:00:00Z"), "2026-11-14");
  assert.equal(normalizeDate("not a date"), null);
  assert.equal(normalizeDate(123), null);
  assert.equal(normalizeDate(null), null);
});

test("source corrections fix upstream mislabels", () => {
  const parse = createParser({
    id: "test",
    romName: "Test",
    file: "test.json",
    select: selectors.array,
    brand: ["brand"],
    codenameCorrections: { davinci: "AI2202_QLC" },
    brandCorrections: { payton: "Motorola" },
  });

  const records = parse(
    JSON.stringify([
      { codename: "davinci", brand: "Asus", name: "Zenfone 9" },
      { codename: "payton", brand: "Xiaomi", name: "Moto X4" },
    ]),
  );

  assert.deepEqual(
    records.map((record) => [record.codename, record.brand]),
    [
      ["AI2202_QLC", "Asus"],
      ["payton", "Motorola"],
    ],
  );
});

test("malformed codenames are rejected", () => {
  assert.equal(isValidCodename("X1 - (6781)"), false);
  assert.equal(isValidCodename("AI2202_QLC"), true);
  assert.equal(isValidCodename("davinci"), true);
});

test("a roster entry with no build names the device without claiming support", async () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "crdroid",
          romName: "crDroid",
          codename: "infiniti",
          name: "OnePlus 15",
          brand: "OnePlus",
        }),
        // PixelOS lists the OnePlus 15 without a build.
        buildRecord({
          romId: "pixelos",
          romName: "PixelOS",
          codename: "infiniti",
          name: "OnePlus 15",
          brand: "OnePlus",
          hasBuild: false,
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const device = api.getDevice("oneplus", "infiniti");
    assert.ok(device);
    assert.deepEqual(
      device.roms.map((rom) => rom.id),
      ["crdroid"],
      "a buildless roster entry is not support",
    );
    assert.deepEqual(
      device.sources,
      ["crdroid", "pixelos"],
      "its name still backs the curated entry",
    );

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an edge publishes the newest build a source lists", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "sunfish",
          buildDate: "2026-01-01",
          securityPatch: "2025-12-01",
        }),
        // A second roster for the same ROM (markdown and site index) can be
        // older; the newest build wins and its patch level travels with it.
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "sunfish",
          buildDate: "2026-06-01",
          securityPatch: "2026-05-01",
        }),
        // An older build's patch level must not be attached to a newer date.
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "redfin",
          buildDate: "2026-06-01",
        }),
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "redfin",
          buildDate: "2025-01-01",
          securityPatch: "2024-12-01",
        }),
      ],
      dbPath,
    );

    const db = new Database(dbPath, { readonly: true });
    const row = (codename: string) =>
      db
        .prepare(
          "select build_date date, security_patch patch from rom_devices where rom_id = 'test' and codename = ?",
        )
        .get(codename) as { date: string | null; patch: string | null };
    assert.deepEqual(row("sunfish"), {
      date: "2026-06-01",
      patch: "2026-05-01",
    });
    assert.deepEqual(row("redfin"), { date: "2026-06-01", patch: null });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a ROM summarises how current its builds are", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "sunfish",
          buildDate: "2026-06-01",
          securityPatch: "2026-05-01",
        }),
        buildRecord({
          romId: "grapheneos",
          romName: "GrapheneOS",
          codename: "redfin",
        }),
      ],
      dbPath,
    );
    const api = createApi(dbPath);

    const rom = api.getRom("grapheneos");
    assert.equal(rom?.deviceCount, 2);
    assert.equal(rom?.sourceUrl, "https://github.com/GrapheneOS");
    assert.deepEqual(rom?.build, {
      newest: "2026-06-01",
      devicesWithBuild: 1,
      sourceUrl: "https://grapheneos.org/releases",
    });

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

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

test("only the source's own word makes a build official or unofficial", () => {
  assert.equal(normalizeBuildKind("Official"), "official");
  assert.equal(normalizeBuildKind("UNOFFICIAL"), "unofficial");
  // A build flavour or channel is not an official/unofficial statement.
  assert.equal(normalizeBuildKind("Gapps"), "unknown");
  assert.equal(normalizeBuildKind("RELEASE"), "unknown");
  assert.equal(normalizeBuildKind(undefined), "unknown");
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

test("a device carries the vendor's stated support end", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(
      [
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "FP5",
          name: "Fairphone 5",
          brand: "Fairphone",
        }),
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "cheetah",
          name: "Pixel 7 Pro",
          brand: "Google",
        }),
      ],
      dbPath,
      [],
      new Set(),
      undefined,
      [],
      [],
      {
        fetchedAt: "2026-11-30T12:00:00.000Z",
        source: "https://endoflife.date",
        products: {
          fairphone: [
            {
              label: "Fairphone 5",
              eol: "2031-09-14",
              link: "https://support.fairphone.com/5",
            },
          ],
          google: [
            {
              label: "Pixel 7 Pro",
              eol: "2027-10-01",
              link: "https://en.wikipedia.org/wiki/Pixel_7",
            },
          ],
        },
      },
    );
    const api = createApi(dbPath);

    assert.deepEqual(api.getDevice("fairphone", "FP5")?.vendorSupport, {
      endsAt: "2031-09-14",
      sourceUrl: "https://support.fairphone.com/5",
      checkedAt: "2026-11-30",
    });
    // A date cited only by Wikipedia is not published as a vendor statement.
    assert.equal(api.getDevice("google", "cheetah")?.vendorSupport, null);

    // The JSON export carries the same fact without a per-device request.
    assert.deepEqual(api.listVendorSupport(), [
      {
        vendor: "fairphone",
        codename: "FP5",
        endsAt: "2031-09-14",
        sourceUrl: "https://support.fairphone.com/5",
        checkedAt: "2026-11-30",
      },
    ]);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a ROM carries when its sources were last reached", () => {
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
      [],
      new Set(),
      undefined,
      [],
      [
        {
          id: "grapheneos",
          file: "grapheneos.json",
          lastSuccessAt: "2026-11-29T12:45:08.322Z",
          lastError: null,
        },
        {
          id: "grapheneos",
          file: "grapheneos-old.json",
          lastSuccessAt: null,
          lastError: "HTTP 503",
        },
      ],
    );
    const api = createApi(dbPath);

    const graphene = api.getRom("grapheneos");
    assert.deepEqual(
      graphene?.sourceHealth.map((source) => source.file),
      ["grapheneos-old.json", "grapheneos.json"],
    );
    assert.equal(graphene?.sourceHealth[0]?.lastError, "HTTP 503");
    assert.equal(
      graphene?.sourceHealth[1]?.lastSuccessAt,
      "2026-11-29T12:45:08.322Z",
    );
    // No fetchable source is an empty record, not a missing field.
    assert.deepEqual(api.getRom("lineageos")?.sourceHealth, []);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("renamed codenames resolve to the canonical device", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const result = buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    // LineageOS calls the Xiaomi Mi 8 SE `xmsirius`; `sirius` is a rename.
    const alias = result.aliases.find((entry) => entry.alias === "sirius");
    assert.ok(alias, "sirius alias missing");
    assert.equal(alias.vendor, "xiaomi");
    assert.equal(alias.codename, "xmsirius");

    const device = api.getDevice("xiaomi", "sirius");
    assert.equal(device?.codename, "xmsirius");
    assert.ok(device?.aliases.includes("sirius"));

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("compatibility groups share one build's coverage", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const result = buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    // `sweetin` is a group member, not a rename.
    assert.equal(
      result.aliases.some((entry) => entry.alias === "sweetin"),
      false,
    );

    const sweet = api.getDevice("xiaomi", "sweet");
    const sweetin = api.getDevice("xiaomi", "sweetin");
    assert.deepEqual(sweet?.group, ["sweet", "sweetin"]);
    assert.deepEqual(sweetin?.group, ["sweet", "sweetin"]);
    // Every member inherits the group's ROMs, so the sets are equal.
    assert.equal(sweet?.roms.length, sweetin?.roms.length);
    assert.ok(
      sweetin?.roms.some((rom) => rom.inheritedFrom === "sweet"),
      "members should record the covering codename",
    );

    // `mojito`/`sunny` is symmetric: both trees assert both codenames.
    const mojito = api.getDevice("xiaomi", "mojito");
    const sunny = api.getDevice("xiaomi", "sunny");
    assert.deepEqual(mojito?.group, ["mojito", "sunny"]);
    assert.deepEqual(sunny?.group, ["mojito", "sunny"]);
    assert.equal(mojito?.roms.length, sunny?.roms.length);

    // Search finds each member as its own device.
    assert.deepEqual(
      api.listDevices("sweetin").map((entry) => entry.codename),
      ["sweetin"],
    );

    // The home page's top list samples one device per brand, so it does not
    // collapse into a single vendor's largest support matrix.
    const topVendors = api
      .getSummary()
      .topDevices.map((device) => device.vendor);
    assert.equal(new Set(topVendors).size, topVendors.length);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("canonical names come from the registry", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    // One codename can name several models; the first is the display name.
    const sweet = api.getDevice("xiaomi", "sweet");
    assert.deepEqual(sweet?.names, [
      "Redmi Note 10 Pro",
      "Redmi Note 10 Pro Max",
    ]);
    assert.equal(sweet?.name, "Redmi Note 10 Pro");

    // A device no roster names still gets its canonical name.
    assert.equal(api.getDevice("xiaomi", "elish")?.name, "Xiaomi Pad 5 Pro");

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("search groups devices, brands and ROMs", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    const empty = api.search("   ");
    assert.deepEqual(empty.totals, { devices: 0, brands: 0, roms: 0 });

    const sweet = api.search("sweet");
    assert.ok(sweet.devices.length > 0);
    assert.ok(sweet.devices.some((device) => device.codename === "sweet"));
    assert.ok(sweet.roms.length > 0);
    assert.ok(sweet.roms.every((rom) => rom.deviceCount > 0));
    assert.ok(
      sweet.devices.every((device) =>
        [device.name ?? "", device.codename, device.vendor]
          .join(" ")
          .toLowerCase()
          .includes("sweet"),
      ),
    );

    const xiaomi = api.search("xiaomi");
    assert.ok(xiaomi.brands.some((brand) => brand.vendor === "xiaomi"));

    // Alternate model names are searchable, not only the first name.
    const alternate = api.search("Redmi Note 10 Pro Max");
    assert.ok(alternate.devices.some((device) => device.codename === "sweet"));

    // Ranking considers the whole match set, not the first 200 by name.
    const matches = api.listDevicesPage({ query: "a" });
    const best = Math.max(...matches.map((device) => device.roms.length));
    assert.equal(api.search("a").devices[0]?.roms.length, best);

    // Search and the ROM pages agree on variant-inclusive device counts.
    const lineageos = api
      .listRomSummaries()
      .find((rom) => rom.id === "lineageos");
    assert.ok(lineageos);
    assert.equal(
      api.search("lineageos").roms.find((rom) => rom.id === "lineageos")
        ?.deviceCount,
      lineageos.deviceCount,
    );

    const catalogue = api.search("aokp");
    assert.equal(catalogue.totals.devices, 0);
    assert.equal(catalogue.roms[0]?.name, "AOKP");
    assert.equal(catalogue.roms[0]?.deviceCount, 0);

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("registry-only devices ship with zero ROMs", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase([], dbPath);
    assert.equal(built.deviceCount, Object.keys(DEVICE_NAMES).length);

    const api = createApi(dbPath);
    const devices = api.listDevices();
    assert.equal(devices.length, Object.keys(DEVICE_NAMES).length);

    // A curated device no roster reports is still part of the catalogue.
    const madrid = api.getDevice("huawei", "madrid");
    assert.equal(madrid?.name, "Huawei Y6 (2019)");
    assert.equal(madrid?.roms.length, 0);
    assert.equal(madrid?.confidence, "unverified");
    assert.deepEqual(madrid?.sources, []);

    const listed = devices.find((device) => device.codename === "madrid");
    assert.deepEqual(listed?.roms, []);
    assert.equal(listed?.confidence, "unverified");
    assert.equal(listed?.name, "Huawei Y6 (2019)");

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("device pages filter by letter and offset", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    const firstX = api.listDevicesPage({ letter: "X", limit: 5 });
    assert.equal(firstX.length, 5);
    assert.ok(
      firstX.every((device) =>
        (device.name ?? device.codename).toUpperCase().startsWith("X"),
      ),
    );

    const xTotal = api.countDevices({ letter: "X" });
    assert.ok(xTotal > 5);
    assert.equal(api.listDevicesPage({ letter: "X" }).length, xTotal);

    const secondX = api.listDevicesPage({
      letter: "X",
      limit: 5,
      offset: 5,
    });
    assert.notDeepEqual(
      firstX.map((device) => device.codename),
      secondX.map((device) => device.codename),
    );

    const numeric = api.listDevicesPage({ letter: "#", limit: 5 });
    assert.ok(numeric.length > 0);
    assert.ok(
      numeric.every(
        (device) => !/^[A-Za-z]/.test(device.name ?? device.codename),
      ),
    );

    assert.equal(
      api.listDevicesPage({ vendor: "xiaomi" }).length,
      api.countDevices({ vendor: "xiaomi" }),
    );

    // Directory pages put ROM-covered devices first, so the first page is
    // useful even when the catalogue tail has no builds.
    const huawei = api.listDevicesPage({ vendor: "huawei" });
    assert.ok(huawei.some((device) => device.roms.length > 0));
    assert.ok(huawei.some((device) => device.roms.length === 0));
    let sawEmptyDevice = false;
    for (const device of huawei) {
      if (device.roms.length === 0) sawEmptyDevice = true;
      else
        assert.equal(sawEmptyDevice, false, "covered device after empty one");
    }

    // No limit keeps the previous full-list behaviour; the page size is capped.
    assert.equal(api.listDevices().length, built.deviceCount);
    assert.equal(api.listDevicesPage({ limit: 1000 }).length, 200);
    assert.equal(
      api.listDevicesPage({ offset: built.deviceCount - 2 }).length,
      2,
    );

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the registry report flags curated entries that miss source names", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(
      [
        buildRecord({
          romId: "lineageos",
          romName: "LineageOS",
          codename: "otter",
          name: "SHIFTphone 8.0",
          names: ["SHIFTphone 8.0", "SHIFTphone 8.1", "SHIFTphone 9"],
          brand: "SHIFT",
        }),
      ],
      dbPath,
    );

    const gap = built.registryReport.nameGaps.find(
      (entry) => entry.codename === "otter",
    );
    assert.deepEqual(gap?.curated, ["SHIFTphone 8.0", "SHIFTphone 8.1"]);
    assert.deepEqual(gap?.observed, ["SHIFTphone 9"]);
    assert.equal(
      built.registryReport.summary.nameGaps,
      built.registryReport.nameGaps.length,
    );

    // Curated names still win, and both models are listed.
    const db = new Database(dbPath, { readonly: true });
    const device = db
      .prepare("select name, names from devices where codename = 'otter'")
      .get() as { name: string; names: string };
    assert.equal(device.name, "SHIFTphone 8.0");
    assert.deepEqual(JSON.parse(device.names), [
      "SHIFTphone 8.0",
      "SHIFTphone 8.1",
    ]);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("devices outside the registry stay unnamed", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(
      [
        buildRecord({
          romId: "test",
          romName: "Test ROM",
          codename: "uncurateddevice",
          name: "Source Model Name",
          names: ["Source Model Name"],
        }),
      ],
      dbPath,
    );

    const db = new Database(dbPath, { readonly: true });
    const device = db
      .prepare("select name, names from devices where codename = ?")
      .get("uncurateddevice") as { name: string | null; names: string | null };
    assert.equal(device.name, null);
    assert.equal(device.names, null);

    // The report still surfaces the source name as a curation candidate.
    assert.equal(built.registryReport.summary.sourceNamed, 1);
    assert.equal(built.registryReport.summary.unnamed, 0);
    assert.equal(built.registryReport.candidates[0]?.name, "Source Model Name");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the registry exposes every curated entry", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase(records, dbPath);
    const api = createApi(dbPath);

    const entries = api.listRegistry();
    assert.equal(entries.length, Object.keys(DEVICE_NAMES).length);

    // The curation report covers every device that is not curated.
    const report = built.registryReport;
    assert.equal(report.summary.registryEntries, entries.length);
    assert.equal(
      report.summary.curated +
        report.summary.sourceNamed +
        report.summary.unnamed,
      report.summary.devices,
    );
    assert.equal(report.summary.devices, built.deviceCount);
    assert.equal(
      report.candidates.length,
      report.summary.devices - report.summary.curated,
    );
    assert.equal(
      report.summary.suspicious,
      report.candidates.filter((candidate) => candidate.suspicious).length,
    );
    for (const candidate of report.candidates) {
      assert.equal(
        candidate.suspicious,
        candidate.issues.length > 0,
        `${candidate.vendor}/${candidate.codename}`,
      );
    }
    assert.equal(
      report.candidates.some((candidate) => candidate.codename === "sweet"),
      false,
      "curated devices are not candidates",
    );
    for (const conflict of report.conflicts) {
      assert.ok(conflict.sources.length > 1);
      assert.ok(
        new Set(conflict.sources.map((source) => source.name)).size > 1,
      );
    }

    const sweet = entries.find(
      (entry) => entry.vendor === "xiaomi" && entry.codename === "sweet",
    );
    assert.deepEqual(sweet?.names, [
      "Redmi Note 10 Pro",
      "Redmi Note 10 Pro Max",
    ]);
    assert.equal(sweet?.name, "Redmi Note 10 Pro");
    assert.equal(sweet?.supported, true);
    assert.ok(sweet?.sources.length);
    assert.ok(
      ["verified", "inferred", "manual", "unverified"].includes(
        sweet?.confidence ?? "",
      ),
    );

    // Registry-only entries are unverified and have no sources.
    const eos = entries.find(
      (entry) => entry.vendor === "xiaomi" && entry.codename === "eos",
    );
    assert.equal(eos?.supported, false);
    assert.equal(eos?.confidence, "unverified");
    assert.deepEqual(eos?.sources, []);

    // Lookup works in both directions through the search filter.
    assert.deepEqual(
      api.listRegistry("sweetin").map((entry) => entry.codename),
      ["sweetin"],
    );
    assert.deepEqual(
      api.listRegistry(undefined, "xiaomi").map((entry) => entry.vendor),
      Array(entries.filter((entry) => entry.vendor === "xiaomi").length).fill(
        "xiaomi",
      ),
    );
    assert.equal(
      api.listRegistry(undefined, "Xiaomi").length,
      api.listRegistry(undefined, "xiaomi").length,
      "vendor filter is case-insensitive",
    );

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a catalogue row merges into the same device under another vendor", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  try {
    const dbPath = join(dir, "unrom.sqlite");
    const records = [
      // Google brands the Nexus 7; the catalogue lists Asus, which built it.
      buildRecord({
        romId: "test-rom",
        romName: "Test ROM",
        codename: "flo",
        brand: "Google",
        name: "Nexus 7 (2013)",
      }),
      // A codename shared by two different models stays split.
      buildRecord({
        romId: "test-rom",
        romName: "Test ROM",
        codename: "apollo",
        brand: "Xiaomi",
        name: "Mi 10T",
      }),
    ];
    const catalog: DeviceSeed[] = [
      { vendor: "asus", codename: "flo", names: ["Nexus 7 (2013)"] },
      { vendor: "zte", codename: "apollo", names: ["N9101"] },
      // A catalogue-only device with a generic name has no mapped row to
      // merge into, so it stays.
      { vendor: "nokia", codename: "redwood", names: ["Smart TV"] },
    ];
    buildDatabase(records, dbPath, catalog);

    const db = new Database(dbPath, { readonly: true });
    const vendors = (codename: string) =>
      (
        db
          .prepare(
            "select vendor from devices where codename = ? order by vendor",
          )
          .all(codename) as Array<{ vendor: string }>
      ).map((row) => row.vendor);

    assert.deepEqual(vendors("flo"), ["google"]);
    const apollo = vendors("apollo");
    assert.ok(
      apollo.includes("xiaomi") && apollo.includes("zte"),
      apollo.join(","),
    );
    // A catalogue-only row with no mapped match is left in place.
    assert.ok(vendors("redwood").includes("nokia"));
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a source naming the manufacturer keeps the curated vendor", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  try {
    const dbPath = join(dir, "unrom.sqlite");
    const records = [
      // Huawei built the Nexus 6P; Google is the device's brand.
      buildRecord({
        romId: "test-rom",
        romName: "Test ROM",
        codename: "angler",
        brand: "Huawei",
        name: "Nexus 6P",
      }),
      // A codename shared with a different device must keep its own vendor.
      buildRecord({
        romId: "test-rom",
        romName: "Test ROM",
        codename: "sirius",
        brand: "Xiaomi",
        name: "Mi 8 SE",
      }),
    ];
    buildDatabase(records, dbPath);

    const db = new Database(dbPath, { readonly: true });
    const vendors = (codename: string) =>
      (
        db
          .prepare("select vendor from devices where codename = ?")
          .all(codename) as Array<{ vendor: string }>
      ).map((row) => row.vendor);

    assert.deepEqual(vendors("angler"), ["google"]);
    // The registry's `sirius` is an Xperia, so the Mi 8 SE name does not match
    // it: the record keeps Xiaomi's own `xmsirius` device instead.
    assert.deepEqual(vendors("sirius"), ["sony"]);
    assert.deepEqual(vendors("xmsirius"), ["xiaomi"]);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("cross-vendor collisions resolve to distinct devices", async () => {
  const records = await parseAllSources();
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase(records, dbPath);
    const db = new Database(dbPath, { readonly: true });
    const vendors = (codename: string) =>
      (
        db
          .prepare(
            "select vendor from devices where codename = ? order by vendor",
          )
          .all(codename) as Array<{ vendor: string }>
      ).map((row) => row.vendor);

    // `sirius` is Sony's Xperia Z2; Xiaomi's Mi 8 SE is aliased to `xmsirius`.
    assert.deepEqual(vendors("sirius"), ["sony"]);
    assert.deepEqual(vendors("xmsirius"), ["xiaomi"]);

    // A Xiaomi Mi 8 SE PixelExperience edge must land on `xmsirius`.
    const onXmsirius = db
      .prepare(
        "select count(*) c from rom_devices where codename = 'xmsirius' and rom_id = 'pixelexperience'",
      )
      .get() as { c: number };
    assert.equal(onXmsirius.c, 1);

    // `tulip` and `oscar` are shared across vendors and must stay separate. The
    // brand-less records for them are seeded to their known vendor.
    assert.deepEqual(vendors("tulip"), ["xiaomi", "zte"]);
    assert.deepEqual(vendors("oscar"), ["oneplus", "realme"]);

    // No record is left unattributed: every codename resolves to a vendor.
    const unknown = db
      .prepare("select codename from devices where vendor = 'unknown'")
      .all() as Array<{ codename: string }>;
    assert.deepEqual(unknown, [], "unattributed devices remain");

    // Emulator images and unified build targets never become devices.
    for (const codename of EXCLUDED_CODENAMES) {
      const found = db
        .prepare("select 1 from devices where codename = ?")
        .get(codename);
      assert.equal(
        found,
        undefined,
        `excluded codename became a device: ${codename}`,
      );
    }
    // GSI targets are matched by shape, not only by the literal list.
    for (const codename of ["gsi", "gsi_gapps", "treble_gsi", "gsi_arm64"]) {
      assert.equal(isExcludedCodename(codename), true, codename);
      assert.equal(
        db.prepare("select 1 from devices where codename = ?").get(codename),
        undefined,
        `GSI became a device: ${codename}`,
      );
    }
    assert.equal(
      db.prepare("select 1 from devices where vendor = 'generic'").get(),
      undefined,
      "generic vendor namespace leaked into devices",
    );
    // Entries retired upstream (`enabled: false`) are not supported devices.
    assert.equal(
      db
        .prepare(
          "select 1 from rom_devices where rom_id = 'mistos' and codename = 'Pong'",
        )
        .get(),
      undefined,
      "a disabled roster entry became a supported device",
    );
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("catalogue emulator images are not devices", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    buildDatabase([], dbPath, [
      { vendor: "google", codename: "tokay", names: ["Pixel 9"] },
      { vendor: "google", codename: "generic_x86_64", names: ["Emulator"] },
      { vendor: "google", codename: "generic_x86_arm", names: ["Emualtor"] },
      { vendor: "google", codename: "emu64xa", names: ["emulator"] },
      {
        vendor: "google",
        codename: "generic_64bitonly_x86_64",
        names: ["gcar emulator"],
      },
    ]);

    const db = new Database(dbPath, { readonly: true });
    const found = (codename: string) =>
      db.prepare("select 1 from devices where codename = ?").get(codename);

    for (const codename of [
      "generic_x86_64",
      "generic_x86_arm",
      "emu64xa",
      "generic_64bitonly_x86_64",
    ]) {
      assert.equal(found(codename), undefined, `${codename} became a device`);
    }
    assert.ok(found("tokay"), "a real catalogue device was dropped");
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("brand and letter summaries cover the whole catalogue", () => {
  const dir = mkdtempSync(join(tmpdir(), "unrom-test-"));
  const dbPath = join(dir, "unrom.sqlite");

  try {
    const built = buildDatabase([], dbPath, [
      { vendor: "google", codename: "catalog_only", names: ["Catalog Only"] },
      { vendor: "realme", codename: "cjk_test", names: ["真我 GT"] },
      { vendor: "realme", codename: "digit_test", names: ["10.or G"] },
    ]);
    const api = createApi(dbPath);

    const brands = api.listBrands();
    const google = brands.find((brand) => brand.vendor === "google");
    assert.ok(google);
    assert.ok(google.deviceCount >= 1);
    assert.ok(google.withRoms <= google.deviceCount);
    assert.equal(
      brands.reduce((sum, brand) => sum + brand.deviceCount, 0),
      built.deviceCount,
    );
    assert.ok(brands.every((brand) => brand.withRoms <= brand.deviceCount));

    const letters = api.letterCounts();
    assert.equal(
      letters.reduce((sum, letter) => sum + letter.deviceCount, 0),
      built.deviceCount,
    );
    assert.equal(letters.at(-1)?.letter, "other");
    assert.equal(
      letters.reduce((sum, letter) => sum + letter.withRoms, 0),
      0,
    );

    const cjk = api.listDevicesPage({ letter: "other" });
    assert.ok(cjk.some((device) => device.codename === "cjk_test"));
    assert.ok(!cjk.some((device) => device.codename === "digit_test"));
    const numeric = api.listDevicesPage({ letter: "#" });
    assert.ok(numeric.some((device) => device.codename === "digit_test"));
    assert.ok(!numeric.some((device) => device.codename === "cjk_test"));

    const summary = api.getSummary();
    assert.equal(summary.deviceCount, built.deviceCount);
    assert.equal(summary.brandCount, brands.length);
    assert.equal(summary.romCount, api.listRoms().length);
    assert.equal(
      summary.coveredRomCount,
      api.listRoms().filter((rom) => rom.deviceCount > 0).length,
    );
    assert.deepEqual(summary.topDevices, []);

    assert.equal(api.getDevice("google", "catalog_only")?.name, "Catalog Only");

    api.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
