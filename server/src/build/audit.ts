import {
  UNKNOWN_VENDOR,
  isExcludedCodename,
  isValidCodename,
} from "../data/identity.ts";
import type { NormalizedRomDevice } from "../normalized.ts";
import type { UnattributedRecord } from "./database.ts";

// Global dataset invariants, checked once per build instead of rebuilt inside
// every test. An issue names the roster and the record, so a refresh failure
// says what to fix rather than which aggregate query broke.

export type AuditIssueCode =
  | "unattributed-record"
  | "unknown-device"
  | "excluded-codename"
  | "invalid-codename"
  | "duplicate-device";

export interface AuditIssue {
  code: AuditIssueCode;
  /** One sentence a maintainer can act on. */
  message: string;
  romId?: string;
  file?: string;
  codename?: string;
  brand?: string | null;
}

export interface AuditInput {
  records: readonly NormalizedRomDevice[];
  /** The built device table: `(vendor, codename)` rows. */
  devices: readonly { vendor: string; codename: string }[];
  /** Records the build could not attribute; carries the roster that named them. */
  unattributed: readonly UnattributedRecord[];
  sources: readonly { id: string; file: string }[];
  generatedAt: string;
}

export interface AuditReport {
  generatedAt: string;
  checked: { records: number; devices: number };
  issues: AuditIssue[];
}

const FIX =
  "map the brand in VENDOR_BY_BRAND or seed the codename in VENDOR_BY_CODENAME (server/src/data/identity.ts)";

function filesByRom(
  sources: readonly { id: string; file: string }[],
): Map<string, string[]> {
  const files = new Map<string, string[]>();
  for (const source of sources) {
    const list = files.get(source.id) ?? [];
    list.push(source.file);
    files.set(source.id, list);
  }
  return files;
}

/**
 * Audit a built dataset. Records that resolved to `unknown` are reported with
 * their roster; a device left `unknown` without a record behind it is reported
 * separately, so catalogue or seed regressions cannot hide.
 */
export function auditBuild(input: AuditInput): AuditReport {
  const issues: AuditIssue[] = [];
  const files = filesByRom(input.sources);
  const explained = new Set<string>();

  for (const entry of input.unattributed) {
    explained.add(entry.codename);
    const file = files.get(entry.romId)?.join(", ");
    const subject = entry.brand
      ? `brand "${entry.brand}"`
      : "no brand and no name the registry knows";
    const name = entry.name ? ` ("${entry.name}")` : "";
    issues.push({
      code: "unattributed-record",
      romId: entry.romId,
      file,
      codename: entry.codename,
      brand: entry.brand,
      message: `${entry.romId} lists ${entry.codename}${name} with ${subject} and no vendor resolves; ${FIX}`,
    });
  }

  const seenDevices = new Set<string>();
  for (const device of input.devices) {
    const key = `${device.vendor}\0${device.codename}`;
    if (seenDevices.has(key)) {
      issues.push({
        code: "duplicate-device",
        codename: device.codename,
        message: `device ${device.vendor}/${device.codename} appears twice`,
      });
    }
    seenDevices.add(key);

    if (device.vendor === UNKNOWN_VENDOR) {
      if (!explained.has(device.codename)) {
        issues.push({
          code: "unknown-device",
          codename: device.codename,
          message: `device ${device.codename} has no vendor and no source record explains it; ${FIX}`,
        });
      }
    }

    if (isExcludedCodename(device.codename)) {
      issues.push({
        code: "excluded-codename",
        codename: device.codename,
        message: `${device.codename} is an emulator image or unified build target, not a device`,
      });
    } else if (!isValidCodename(device.codename)) {
      issues.push({
        code: "invalid-codename",
        codename: device.codename,
        message: `${device.codename} is not a valid codename`,
      });
    }
  }

  const order = (issue: AuditIssue) =>
    `${issue.code}\0${issue.codename ?? ""}\0${issue.romId ?? ""}\0${issue.message}`;
  issues.sort((a, b) => order(a).localeCompare(order(b)));

  return {
    generatedAt: input.generatedAt,
    checked: {
      records: input.records.length,
      devices: input.devices.length,
    },
    issues,
  };
}
