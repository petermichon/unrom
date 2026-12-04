/**
 * OpenAPI 3.1 description of the unrom API.
 *
 * Every shape here mirrors `@unrom/contract`; that package stays the single
 * source of truth for the DTOs, and this document is the machine-readable view
 * of it so clients (and their generators) do not have to reverse-engineer the
 * endpoints from the README.
 */

import { REPO_URL } from "../repo.ts";

const nullableString = { type: ["string", "null"] };

const errorSchema = {
  type: "object",
  required: ["error"],
  properties: {
    error: { type: "string" },
  },
};

const romChipSchema = {
  type: "object",
  required: ["id", "name"],
  properties: {
    id: { type: "string" },
    name: { type: "string" },
  },
};

const buildInfoSchema = {
  type: "object",
  required: ["date", "securityPatch"],
  description:
    "What the newest build the source lists for this device reports. `null` means the source does not publish the fact, not that it is missing upstream.",
  properties: {
    date: {
      ...nullableString,
      format: "date",
      description: "Date of the newest build.",
    },
    securityPatch: {
      ...nullableString,
      format: "date",
      description: "Security patch level that build reports.",
    },
  },
};

const relockInfoSchema = {
  type: "object",
  required: ["status", "summary", "sourceUrl", "verifiedAt", "scope"],
  description:
    "Whether the bootloader can be locked again after this ROM is installed, in the project's own words.",
  properties: {
    status: {
      type: "string",
      enum: ["supported", "unsupported", "unknown"],
    },
    summary: {
      type: "string",
      description: "The source's wording, kept alongside the status.",
    },
    sourceUrl: { type: "string", format: "uri" },
    verifiedAt: { type: "string", format: "date" },
    scope: {
      type: "string",
      enum: ["rom", "device"],
      description:
        "`device` when the statement is about this device, `rom` when it covers every device the ROM supports.",
    },
  },
};

const verifiedBootInfoSchema = {
  type: "object",
  required: ["status", "summary", "sourceUrl", "verifiedAt", "scope"],
  description:
    "Whether the project documents verified boot for its builds, in its own words. Not the same fact as relocking.",
  properties: {
    status: {
      type: "string",
      enum: ["supported", "unsupported", "unknown"],
    },
    summary: {
      type: "string",
      description: "The project's wording, kept alongside the status.",
    },
    sourceUrl: { type: "string", format: "uri" },
    verifiedAt: { type: "string", format: "date" },
    scope: {
      type: "string",
      enum: ["rom", "device"],
      description:
        "`device` when the statement is about this device, `rom` when it covers every device the ROM supports.",
    },
  },
};

const hardeningStatementSchema = {
  type: "object",
  required: ["summary", "sourceUrl", "verifiedAt"],
  properties: {
    summary: { type: "string" },
    sourceUrl: { type: "string", format: "uri" },
    verifiedAt: { type: "string", format: "date" },
  },
};

const hardeningInfoSchema = {
  type: "object",
  required: ["patches", "mitigations"],
  description:
    "Project-level statements about the builds: the security updates they include and the exploit protections they ship.",
  properties: {
    patches: { $ref: "#/components/schemas/HardeningStatement" },
    mitigations: { $ref: "#/components/schemas/HardeningStatement" },
  },
};

const buildKindSchema = {
  type: "string",
  enum: ["official", "unofficial", "unknown"],
  description:
    "Whether the source states this is the project's own build. `unknown` means it publishes no statement, not that the build is unofficial.",
};

const romSupportSchema = {
  type: "object",
  required: [
    "id",
    "name",
    "referenceUrl",
    "referenceKind",
    "inheritedFrom",
    "build",
    "buildKind",
    "relock",
    "hardened",
    "hardening",
    "status",
    "installUrl",
    "projectInstallUrl",
  ],
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    referenceUrl: { ...nullableString, format: "uri" },
    referenceKind: {
      type: "string",
      enum: ["observed", "derived"],
      description:
        "`observed` means the source published the URL; `derived` means it was built from the codename.",
    },
    inheritedFrom: {
      ...nullableString,
      description:
        "Set when the ROM supports this device via a covering build target.",
    },
    build: {
      ...buildInfoSchema,
      type: ["object", "null"],
      description:
        "Null when the source publishes no build metadata for this device.",
    },
    buildKind: { $ref: "#/components/schemas/BuildKind" },
    relock: {
      ...relockInfoSchema,
      type: ["object", "null"],
      description:
        "Null when no project statement covers this ROM on this device.",
    },
    verifiedBoot: {
      ...verifiedBootInfoSchema,
      type: ["object", "null"],
      description:
        "Null when no project statement covers verified boot for this pair.",
    },
    hardened: {
      type: "boolean",
      description:
        "The project documents security updates and exploit protections, and this pair documents relocking.",
    },
    hardening: {
      ...hardeningInfoSchema,
      type: ["object", "null"],
      description:
        "Null when the project publishes no hardening statement for its builds.",
    },
    status: {
      type: "string",
      enum: ["active", "discontinued", "unknown"],
    },
    installUrl: {
      ...nullableString,
      format: "uri",
      description:
        "The install guide the project publishes for this device; null when it publishes none. unrom links it and never reproduces the steps.",
    },
    projectInstallUrl: {
      ...nullableString,
      format: "uri",
      description:
        "The project-wide install guide for projects that publish one guide for every device; null when none is recorded.",
    },
  },
};

const deviceOptionSchema = {
  type: "object",
  required: [
    "vendor",
    "vendorName",
    "codename",
    "name",
    "romId",
    "romName",
    "romStatus",
    "build",
    "buildKind",
    "relock",
    "inheritedFrom",
    "referenceUrl",
    "hardened",
    "hardening",
  ],
  description: "One device–ROM match, with the device and ROM names attached.",
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    codename: { type: "string" },
    name: nullableString,
    romId: { type: "string" },
    romName: { type: "string" },
    romStatus: {
      type: "string",
      enum: ["active", "discontinued", "unknown"],
    },
    build: {
      ...buildInfoSchema,
      type: ["object", "null"],
      description:
        "Null when the source publishes no build metadata for this device.",
    },
    buildKind: { $ref: "#/components/schemas/BuildKind" },
    relock: {
      ...relockInfoSchema,
      type: ["object", "null"],
      description:
        "Null when no project statement covers this ROM on this device.",
    },
    verifiedBoot: {
      ...verifiedBootInfoSchema,
      type: ["object", "null"],
      description:
        "Null when no project statement covers verified boot for this pair.",
    },
    inheritedFrom: {
      ...nullableString,
      description: "Set when the build is inherited from a sibling codename.",
    },
    referenceUrl: { ...nullableString, format: "uri" },
    hardened: {
      type: "boolean",
      description:
        "The project documents security updates and exploit protections, and this pair documents relocking.",
    },
    hardening: {
      ...hardeningInfoSchema,
      type: ["object", "null"],
      description:
        "Null when the project publishes no hardening statement for its builds.",
    },
  },
};

const deviceSummarySchema = {
  type: "object",
  required: ["vendor", "codename", "name", "romCount"],
  properties: {
    vendor: { type: "string" },
    codename: { type: "string" },
    name: nullableString,
    romCount: { type: "integer", minimum: 0 },
  },
};

const browseDeviceSchema = {
  type: "object",
  required: [
    "vendor",
    "vendorName",
    "codename",
    "name",
    "names",
    "aliases",
    "group",
    "roms",
    "match",
    "confidence",
  ],
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    codename: { type: "string" },
    name: { ...nullableString, description: "Primary marketing name." },
    match: {
      type: "array",
      description:
        "Why this row matched the active property filter, one entry per qualifying ROM; empty on a plain list.",
      items: {
        type: "object",
        required: ["filter", "romId", "romName", "facts", "sources"],
        properties: {
          filter: {
            type: "string",
            enum: ["relock", "updated", "hardened"],
          },
          romId: { type: "string" },
          romName: { type: "string" },
          facts: {
            type: "array",
            items: { type: "string" },
            description: "The facts that qualified the pair.",
          },
          sources: {
            type: "array",
            description:
              "Where each fact can be checked; empty when it has no single page.",
            items: {
              type: "object",
              required: ["label", "url"],
              properties: {
                label: { type: "string" },
                url: { type: "string", format: "uri" },
              },
            },
          },
        },
      },
    },
    names: {
      type: "array",
      items: { type: "string" },
      description: "Every canonical model name for this codename.",
    },
    aliases: {
      type: "array",
      items: { type: "string" },
      description: "Alternate codenames that resolve to this device.",
    },
    group: {
      type: "array",
      items: { type: "string" },
      description: "Every codename a single build is valid for.",
    },
    roms: { type: "array", items: { $ref: "#/components/schemas/RomChip" } },
    confidence: {
      type: ["string", "null"],
      enum: ["verified", "inferred", "manual", "unverified", null],
      description:
        "How well source data backs the curated names; null when uncurated.",
    },
  },
};

const vendorSupportSchema = {
  type: "object",
  required: ["endsAt", "sourceUrl", "checkedAt"],
  description:
    "The vendor's stated end of security support for this model, matched from the committed vendor-support snapshot.",
  properties: {
    endsAt: {
      type: "string",
      format: "date",
      description: "Last date the vendor states security support.",
    },
    sourceUrl: {
      type: "string",
      format: "uri",
      description: "The vendor page that states the date.",
    },
    checkedAt: {
      type: "string",
      format: "date",
      description: "When the vendor-support snapshot was fetched.",
    },
  },
};

const deviceDetailSchema = {
  type: "object",
  required: [
    "vendor",
    "vendorName",
    "codename",
    "name",
    "names",
    "aliases",
    "group",
    "roms",
    "vendorSupport",
    "confidence",
    "sources",
  ],
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    codename: { type: "string" },
    name: nullableString,
    names: { type: "array", items: { type: "string" } },
    aliases: { type: "array", items: { type: "string" } },
    group: { type: "array", items: { type: "string" } },
    roms: {
      type: "array",
      items: { $ref: "#/components/schemas/RomSupport" },
    },
    vendorSupport: {
      ...vendorSupportSchema,
      type: ["object", "null"],
      description:
        "Null when no vendor page states an end date for this model.",
    },
    confidence: {
      type: ["string", "null"],
      enum: ["verified", "inferred", "manual", "unverified", null],
      description:
        "How well source data backs the curated names; null when uncurated.",
    },
    sources: {
      type: "array",
      items: { type: "string" },
      description: "ROM ids whose reported names match the curated names.",
    },
  },
};

const bootloaderPolicySchema = {
  type: "object",
  required: [
    "vendor",
    "vendorName",
    "status",
    "scope",
    "summary",
    "conditions",
    "sourceUrl",
    "verifiedAt",
  ],
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    status: {
      type: "string",
      enum: ["supported", "conditional", "unsupported", "unknown"],
      description: "The vendor's official position, not a per-device check.",
    },
    scope: {
      type: "string",
      enum: ["all", "most", "some", "unknown"],
      description:
        "How much of the vendor's lineup the policy is meant to cover.",
    },
    summary: { type: "string" },
    conditions: { type: "array", items: { type: "string" } },
    sourceUrl: { type: "string", format: "uri" },
    verifiedAt: {
      type: "string",
      format: "date",
      description: "Date the vendor source was last checked.",
    },
  },
};

const registryEntrySchema = {
  type: "object",
  required: [
    "vendor",
    "vendorName",
    "codename",
    "name",
    "names",
    "supported",
    "confidence",
    "sources",
  ],
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    codename: { type: "string" },
    name: nullableString,
    names: { type: "array", items: { type: "string" } },
    supported: {
      type: "boolean",
      description:
        "Whether the device appears in the current ROM coverage data.",
    },
    confidence: {
      type: "string",
      enum: ["verified", "inferred", "manual", "unverified"],
      description: "How well source data backs the curated names.",
    },
    sources: {
      type: "array",
      items: { type: "string" },
      description: "ROM ids whose reported names match the curated names.",
    },
  },
};

const romSourceHealthSchema = {
  type: "object",
  required: ["file", "lastSuccessAt", "lastError"],
  description:
    "One source behind the ROM: when the pipeline last read it successfully and the most recent failure, if any.",
  properties: {
    file: {
      type: "string",
      description: "Snapshot file the fetcher reads.",
    },
    lastSuccessAt: {
      ...nullableString,
      format: "date-time",
      description: "When the source last returned data.",
    },
    lastError: {
      ...nullableString,
      description:
        "The most recent failed attempt, cleared by a successful one.",
    },
  },
};

const romDetailSchema = {
  type: "object",
  required: [
    "id",
    "name",
    "status",
    "tagline",
    "sourceUrl",
    "deviceCount",
    "devices",
    "build",
    "sourceHealth",
  ],
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    status: {
      type: "string",
      enum: ["active", "discontinued", "unknown"],
      description: "Whether the project still ships builds upstream.",
    },
    tagline: {
      ...nullableString,
      description:
        "A few words describing what the project is for. Static copy, null when none is curated.",
    },
    sourceUrl: {
      ...nullableString,
      description:
        "The project's source host, where its builds can be checked, or null when none is recorded.",
    },
    deviceCount: {
      type: "integer",
      minimum: 0,
      description:
        "Devices currently in the dataset; 0 for a ROM we track but hold no build data for.",
    },
    devices: {
      type: "array",
      items: { $ref: "#/components/schemas/DeviceSummary" },
    },
    build: {
      type: ["object", "null"],
      description:
        "How current this ROM's builds are, across the devices it supports. Null when no device reports build metadata.",
      required: ["newest", "devicesWithBuild", "sourceUrl"],
      properties: {
        newest: {
          type: "string",
          format: "date",
          description: "Newest build date any of its devices reports.",
        },
        devicesWithBuild: {
          type: "integer",
          minimum: 0,
          description:
            "How many of its devices report a build date, out of `deviceCount`.",
        },
        sourceUrl: {
          ...nullableString,
          format: "uri",
          description:
            "Where the newest build can be checked; null when the ROM publishes no build feed.",
        },
      },
    },
    sourceHealth: {
      type: "array",
      items: { $ref: "#/components/schemas/RomSourceHealth" },
      description:
        "When the pipeline last reached each source behind this ROM. Empty when the project has no fetchable source.",
    },
  },
};

const mappingSchema = {
  type: "object",
  required: [
    "vendor",
    "vendorName",
    "codename",
    "deviceName",
    "romId",
    "romName",
    "referenceUrl",
    "referenceKind",
    "reportedCodename",
    "build",
    "buildKind",
    "relock",
  ],
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    codename: { type: "string" },
    deviceName: nullableString,
    romId: { type: "string" },
    romName: { type: "string" },
    referenceUrl: { ...nullableString, format: "uri" },
    referenceKind: { type: "string", enum: ["observed", "derived"] },
    reportedCodename: nullableString,
    build: {
      ...buildInfoSchema,
      type: ["object", "null"],
      description:
        "Null when the source publishes no build metadata for this device.",
    },
    buildKind: { $ref: "#/components/schemas/BuildKind" },
    relock: {
      ...relockInfoSchema,
      type: ["object", "null"],
      description:
        "Null when no project statement covers this ROM on this device.",
    },
    verifiedBoot: {
      ...verifiedBootInfoSchema,
      type: ["object", "null"],
      description:
        "Null when no project statement covers verified boot for this pair.",
    },
  },
};

const jsonResponse = (schema: unknown) => ({
  description: "Successful response.",
  content: { "application/json": { schema } },
});

const searchParameters = [
  {
    name: "q",
    in: "query",
    required: false,
    description: "Case-insensitive substring match on name or codename.",
    schema: { type: "string" },
  },
  {
    name: "vendor",
    in: "query",
    required: false,
    description: "Exact vendor id, e.g. `google`.",
    schema: { type: "string" },
  },
];

const deviceListParameters = [
  ...searchParameters,
  {
    name: "letter",
    in: "query",
    required: false,
    description:
      "Display-name initial: A-Z, `#` for names starting with a digit, or " +
      "`other` for non-Latin and punctuation names.",
    schema: { type: "string", pattern: "^(?:[A-Z#]|other)$" },
  },
  {
    name: "hasRoms",
    in: "query",
    required: false,
    description:
      "Only devices with (`true`) or without (`false`) at least one ROM " +
      "build, counting builds inherited from a covered variant.",
    schema: { type: "boolean" },
  },
  {
    name: "relock",
    in: "query",
    required: false,
    description:
      "Only devices with at least one mapping whose project documents this " +
      "bootloader-relock status. `unknown` matches documented unknowns, not " +
      "pairs nobody has written a statement for.",
    schema: {
      type: "string",
      enum: ["supported", "unsupported", "unknown"],
    },
  },
  {
    name: "hardened",
    in: "query",
    required: false,
    description:
      "Only devices whose ROM documents relocking, current security patches " +
      "and platform mitigations. Project statements, not verification.",
    schema: { type: "boolean" },
  },
  {
    name: "updated",
    in: "query",
    required: false,
    description:
      "Only devices with a build newer than this many days, counting any ROM.",
    schema: { type: "integer", minimum: 1, maximum: 3650 },
  },
  {
    name: "sort",
    in: "query",
    required: false,
    description:
      "`name` for alphabetical order, `coverage` to put devices with ROM " +
      "data first, or `roms` to order by how many ROMs a device supports. " +
      "Brand and letter pages default to `coverage`; pass `name` to force " +
      "alphabetical order.",
    schema: { type: "string", enum: ["name", "coverage", "roms"] },
  },
  {
    name: "limit",
    in: "query",
    required: false,
    description: "Page size, 1-200. Defaults to 100.",
    schema: { type: "integer", minimum: 1, maximum: 200 },
  },
  {
    name: "offset",
    in: "query",
    required: false,
    description: "Rows to skip. Defaults to 0.",
    schema: { type: "integer", minimum: 0 },
  },
  {
    name: "all",
    in: "query",
    required: false,
    description:
      "Return the full filtered list instead of a page. Intended for bulk " +
      "consumers such as sitemaps; cannot be combined with `limit`.",
    schema: { type: "boolean" },
  },
];

const letterSummarySchema = {
  type: "object",
  required: ["letter", "deviceCount", "withRoms"],
  properties: {
    letter: { type: "string", pattern: "^(?:[A-Z#]|other)$" },
    deviceCount: { type: "integer", minimum: 0 },
    withRoms: {
      type: "integer",
      minimum: 0,
      description:
        "Devices with at least one ROM build, directly or via a covered variant.",
    },
  },
};

const brandSummarySchema = {
  type: "object",
  required: ["vendor", "vendorName", "deviceCount", "withRoms"],
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    deviceCount: { type: "integer", minimum: 0 },
    withRoms: {
      type: "integer",
      minimum: 0,
      description:
        "Devices with at least one ROM build, directly or via a covered variant.",
    },
  },
};

const romSummarySchema = {
  type: "object",
  required: ["id", "name", "status", "deviceCount"],
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    status: { type: "string", enum: ["active", "discontinued", "unknown"] },
    deviceCount: { type: "integer", minimum: 0 },
  },
};

const currentSupportDeviceSchema = {
  type: "object",
  required: ["vendor", "vendorName", "codename", "name", "romCount"],
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    codename: { type: "string" },
    name: { ...nullableString, description: "Primary marketing name." },
    romCount: {
      type: "integer",
      minimum: 0,
      description:
        "Distinct active projects with a build for the device in the last 90 days.",
    },
  },
};

const supportRankingDeviceSchema = {
  type: "object",
  required: [
    "vendor",
    "vendorName",
    "codename",
    "name",
    "updated30",
    "updated90",
    "hardened",
    "relock",
    "latestPatch",
    "newestBuild",
  ],
  properties: {
    vendor: { type: "string" },
    vendorName: { type: "string" },
    codename: { type: "string" },
    name: { ...nullableString, description: "Primary marketing name." },
    updated30: {
      type: "integer",
      minimum: 0,
      description: "Distinct active projects with a build in the last 30 days.",
    },
    updated90: {
      type: "integer",
      minimum: 0,
      description: "Distinct active projects with a build in the last 90 days.",
    },
    hardened: {
      type: "integer",
      minimum: 0,
      description:
        "Current projects that document hardening and relocking for the device.",
    },
    relock: {
      type: "integer",
      minimum: 0,
      description:
        "Current projects that document relocking after installation.",
    },
    latestPatch: {
      ...nullableString,
      format: "date",
      description:
        "Newest security patch level the current projects report, if any.",
    },
    newestBuild: {
      ...nullableString,
      format: "date",
      description: "Newest build date the current projects report.",
    },
  },
};

const recentBuildSchema = {
  type: "object",
  required: [
    "romId",
    "romName",
    "vendor",
    "vendorName",
    "codename",
    "deviceName",
    "buildDate",
    "securityPatch",
  ],
  properties: {
    romId: { type: "string" },
    romName: { type: "string" },
    vendor: { type: "string" },
    vendorName: { type: "string" },
    codename: { type: "string" },
    deviceName: { ...nullableString, description: "Primary marketing name." },
    buildDate: {
      type: "string",
      format: "date",
      description: "Newest build the project reports for the device.",
    },
    securityPatch: { ...nullableString, format: "date" },
  },
};

const summarySchema = {
  type: "object",
  required: [
    "deviceCount",
    "brandCount",
    "romCount",
    "coveredRomCount",
    "topDevices",
  ],
  properties: {
    deviceCount: { type: "integer", minimum: 0 },
    brandCount: { type: "integer", minimum: 0 },
    romCount: { type: "integer", minimum: 0 },
    coveredRomCount: { type: "integer", minimum: 0 },
    topDevices: {
      type: "array",
      items: { $ref: "#/components/schemas/BrowseDevice" },
    },
  },
};

const searchResponseSchema = {
  type: "object",
  required: ["devices", "brands", "roms", "totals"],
  properties: {
    devices: {
      type: "array",
      items: { $ref: "#/components/schemas/BrowseDevice" },
    },
    brands: {
      type: "array",
      items: { $ref: "#/components/schemas/BrandSummary" },
    },
    roms: {
      type: "array",
      items: { $ref: "#/components/schemas/RomSummary" },
    },
    totals: {
      type: "object",
      required: ["devices", "brands", "roms"],
      properties: {
        devices: { type: "integer", minimum: 0 },
        brands: { type: "integer", minimum: 0 },
        roms: { type: "integer", minimum: 0 },
      },
    },
  },
};

const badRequest = {
  description: "A query parameter is invalid.",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
    },
  },
};

const notFound = {
  description: "No entity matches the requested key.",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
    },
  },
};

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "unrom API",
    version: "1.9.0",
    summary: "Open database for device–ROM compatibility.",
    description:
      "Which custom Android ROMs support which devices. Every response is " +
      "the same JSON the web app renders, and the full dataset is available " +
      "as JSON or SQLite exports. Data is licensed ODbL-1.0; code is AGPL-3.0-only. " +
      "Android is a trademark of Google LLC. All other product names, logos, and " +
      "brands are property of their respective owners and are used for " +
      "identification purposes only. unrom is not affiliated with or endorsed by " +
      "any of them.",
    license: {
      name: "ODbL-1.0",
      url: "https://opendatacommons.org/licenses/odbl/1-0/",
    },
  },
  externalDocs: {
    description: "Source repository",
    url: REPO_URL,
  },
  servers: [{ url: "/", description: "This host" }],
  tags: [
    { name: "meta", description: "Health and dataset freshness." },
    { name: "devices", description: "Devices and their ROM support." },
    { name: "brands", description: "Device counts by vendor." },
    {
      name: "bootloader",
      description: "Vendor-level bootloader-unlock policies.",
    },
    { name: "roms", description: "ROMs and the devices they support." },
    { name: "registry", description: "Curated device name mappings." },
    { name: "data", description: "Flat mappings and bulk exports." },
  ],
  paths: {
    "/api": {
      get: {
        tags: ["meta"],
        summary: "List the available endpoints",
        operationId: "getApiIndex",
        responses: {
          200: jsonResponse({
            type: "object",
            required: ["name", "endpoints"],
            properties: {
              name: { type: "string" },
              endpoints: { type: "array", items: { type: "string" } },
            },
          }),
        },
      },
    },
    "/api/health": {
      get: {
        tags: ["meta"],
        summary: "Liveness probe",
        operationId: "getHealth",
        responses: {
          200: jsonResponse({
            type: "object",
            required: ["ok"],
            properties: { ok: { type: "boolean" } },
          }),
        },
      },
    },
    "/api/meta": {
      get: {
        tags: ["meta"],
        summary: "Dataset freshness",
        description:
          "`contentHash` changes whenever the baked dataset changes, so it " +
          "doubles as a cheap ETag for clients.",
        operationId: "getMeta",
        responses: {
          200: jsonResponse({ $ref: "#/components/schemas/Meta" }),
        },
      },
    },
    "/api/summary": {
      get: {
        tags: ["meta"],
        summary: "Dataset counts and top ROM-covered devices",
        operationId: "getSummary",
        responses: {
          200: jsonResponse({ $ref: "#/components/schemas/Summary" }),
        },
      },
    },
    "/api/devices": {
      get: {
        tags: ["devices"],
        summary: "Browse devices",
        description:
          "Returns devices matching the filters, paged with `limit`/`offset` " +
          "(100 by default). The `x-total-count` response header reports the " +
          "total. Pass `all=true` for the full filtered list.",
        operationId: "listDevices",
        parameters: deviceListParameters,
        responses: {
          200: {
            ...jsonResponse({
              type: "array",
              items: { $ref: "#/components/schemas/BrowseDevice" },
            }),
            headers: {
              "x-total-count": {
                description: "Total rows matching the filters, before paging.",
                schema: { type: "integer", minimum: 0 },
              },
            },
          },
        },
      },
    },
    "/api/devices/{vendor}/{codename}": {
      get: {
        tags: ["devices"],
        summary: "Get one device with its ROM support",
        operationId: "getDevice",
        parameters: [
          {
            name: "vendor",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
          {
            name: "codename",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: jsonResponse({ $ref: "#/components/schemas/DeviceDetail" }),
          404: notFound,
        },
      },
    },
    "/api/brands": {
      get: {
        tags: ["brands"],
        summary: "List brands with device and ROM counts",
        operationId: "listBrands",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/BrandSummary" },
          }),
        },
      },
    },
    "/api/bootloader-policies": {
      get: {
        tags: ["bootloader"],
        summary: "List vendor-level bootloader-unlock policies",
        description:
          "Policies are vendor-level only. Carrier, region, variant and " +
          "firmware conditions can change the result for an individual device.",
        operationId: "listBootloaderPolicies",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/BootloaderPolicy" },
          }),
        },
      },
    },
    "/api/bootloader-policies/{vendor}": {
      get: {
        tags: ["bootloader"],
        summary: "Get one vendor's bootloader-unlock policy",
        operationId: "getBootloaderPolicy",
        parameters: [
          {
            name: "vendor",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: jsonResponse({
            $ref: "#/components/schemas/BootloaderPolicy",
          }),
          404: notFound,
        },
      },
    },
    "/api/devices/letters": {
      get: {
        tags: ["devices"],
        summary: "Device counts by first letter",
        operationId: "listDeviceLetters",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/LetterSummary" },
          }),
        },
      },
    },
    "/api/search": {
      get: {
        tags: ["search"],
        summary: "Grouped search over devices, brands and ROMs",
        description:
          "Caps results (20 devices, 10 brands, 20 ROMs) and reports totals " +
          "for each group.",
        operationId: "search",
        parameters: [
          {
            name: "q",
            in: "query",
            required: false,
            description: "Search terms; every term must match.",
            schema: { type: "string" },
          },
        ],
        responses: {
          200: jsonResponse({
            $ref: "#/components/schemas/SearchResponse",
          }),
        },
      },
    },
    "/api/builds/recent": {
      get: {
        tags: ["devices"],
        summary: "Newest builds across the catalogue",
        description:
          "One row per device, carrying the newest build date any project " +
          "reports for it, newest first. `limit` defaults to 6 (max 50).",
        operationId: "listRecentBuilds",
        parameters: [
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 50, default: 6 },
          },
        ],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/RecentBuild" },
          }),
          400: badRequest,
        },
      },
    },
    "/api/devices/current-support": {
      get: {
        tags: ["devices"],
        summary: "Devices with the widest current support",
        description:
          "Ranked by distinct active projects that report a build for the " +
          "device in the last 90 days, so dormant ports do not count. " +
          "`limit` defaults to 6 (max 200); the filtered total is in " +
          "`x-total-count`. `relock` and `hardened` narrow which devices " +
          "qualify without changing how the ranking is counted.",
        operationId: "listCurrentSupportDevices",
        parameters: [
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 200, default: 6 },
          },
          {
            name: "offset",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 0 },
          },
          {
            name: "relock",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["supported"] },
          },
          {
            name: "hardened",
            in: "query",
            required: false,
            schema: { type: "boolean" },
          },
        ],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/CurrentSupportDevice" },
          }),
          400: badRequest,
        },
      },
    },
    "/api/devices/support-ranking": {
      get: {
        tags: ["devices"],
        summary: "Devices ordered by documented support",
        description:
          "Ordered by documented hardening, then builds in the last 30 " +
          "and 90 days, then documented relocking. Counts are distinct " +
          "active projects with a build in the last 90 days; a zero means " +
          "no current project documents that fact, not that it is absent. " +
          "`limit` defaults to 20 (max 200); the total is in " +
          "`x-total-count`.",
        operationId: "listSupportRankingDevices",
        parameters: [
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 200, default: 20 },
          },
          {
            name: "offset",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 0 },
          },
        ],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/SupportRankingDevice" },
          }),
          400: badRequest,
        },
      },
    },
    "/api/registry": {
      get: {
        tags: ["registry"],
        summary: "Browse curated name mappings",
        operationId: "listRegistry",
        parameters: [...searchParameters],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/RegistryEntry" },
          }),
        },
      },
    },
    "/api/options": {
      get: {
        tags: ["devices"],
        summary: "Device–ROM options",
        description:
          "One row per device–ROM match, including builds inherited from a " +
          "sibling codename. The filters match the compatibility index; the " +
          "filtered total is in `x-total-count`.",
        operationId: "listOptions",
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "vendor", in: "query", schema: { type: "string" } },
          { name: "rom", in: "query", schema: { type: "string" } },
          { name: "hardened", in: "query", schema: { type: "boolean" } },
          {
            name: "relock",
            in: "query",
            schema: { type: "string", enum: ["supported"] },
          },
          {
            name: "updated",
            in: "query",
            description: "Only builds in the last N days.",
            schema: { type: "integer", minimum: 1, maximum: 3650 },
          },
          {
            name: "patch",
            in: "query",
            description: "Only builds whose patch level is in the last N days.",
            schema: { type: "integer", minimum: 1, maximum: 3650 },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: ["build", "device", "rom"],
              default: "build",
            },
          },
          {
            name: "limit",
            in: "query",
            schema: {
              type: "integer",
              minimum: 1,
              maximum: 200,
              default: 50,
            },
          },
          {
            name: "offset",
            in: "query",
            schema: { type: "integer", minimum: 0 },
          },
        ],
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/DeviceOption" },
          }),
          400: badRequest,
        },
      },
    },
    "/api/roms": {
      get: {
        tags: ["roms"],
        summary: "List ROMs",
        description: "Includes the devices each ROM supports.",
        operationId: "listRoms",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/RomDetail" },
          }),
        },
      },
    },
    "/api/roms/summary": {
      get: {
        tags: ["roms"],
        summary: "List ROMs with device counts only",
        description:
          "Compact form of `/api/roms`: one row per ROM, without the device " +
          "lists. Sorted by device count, then name.",
        operationId: "listRomSummaries",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/RomSummary" },
          }),
        },
      },
    },
    "/api/roms/{id}": {
      get: {
        tags: ["roms"],
        summary: "Get one ROM",
        operationId: "getRom",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          200: jsonResponse({ $ref: "#/components/schemas/RomDetail" }),
          404: notFound,
        },
      },
    },
    "/api/data": {
      get: {
        tags: ["data"],
        summary: "Flat device–ROM mappings",
        description:
          "One row per (device, ROM) pair, with provenance for each edge.",
        operationId: "listMappings",
        responses: {
          200: jsonResponse({
            type: "array",
            items: { $ref: "#/components/schemas/Mapping" },
          }),
        },
      },
    },
    "/api/export/json": {
      get: {
        tags: ["data"],
        summary: "Download the full dataset as JSON",
        operationId: "exportJson",
        responses: {
          200: {
            description: "Dataset attachment.",
            content: {
              "application/json": { schema: { type: "object" } },
            },
          },
        },
      },
    },
    "/api/export/sqlite": {
      get: {
        tags: ["data"],
        summary: "Download the full dataset as SQLite",
        operationId: "exportSqlite",
        responses: {
          200: {
            description: "SQLite database attachment.",
            content: {
              "application/vnd.sqlite3": {
                schema: { type: "string", format: "binary" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Error: errorSchema,
      Meta: {
        type: "object",
        required: ["generatedAt", "contentHash"],
        properties: {
          generatedAt: { type: "string", format: "date-time" },
          contentHash: { type: "string" },
        },
      },
      RomChip: romChipSchema,
      RomSupport: romSupportSchema,
      HardeningStatement: hardeningStatementSchema,
      HardeningInfo: hardeningInfoSchema,
      BuildKind: buildKindSchema,
      DeviceOption: deviceOptionSchema,
      DeviceSummary: deviceSummarySchema,
      BrowseDevice: browseDeviceSchema,
      LetterSummary: letterSummarySchema,
      BrandSummary: brandSummarySchema,
      RomSummary: romSummarySchema,
      Summary: summarySchema,
      RecentBuild: recentBuildSchema,
      CurrentSupportDevice: currentSupportDeviceSchema,
      SupportRankingDevice: supportRankingDeviceSchema,
      SearchResponse: searchResponseSchema,
      DeviceDetail: deviceDetailSchema,
      BootloaderPolicy: bootloaderPolicySchema,
      RegistryEntry: registryEntrySchema,
      RomDetail: romDetailSchema,
      RomSourceHealth: romSourceHealthSchema,
      VendorSupport: vendorSupportSchema,
      Mapping: mappingSchema,
    },
  },
};
