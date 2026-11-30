import { readFile } from "node:fs/promises";

import { VENDOR_SUPPORT_PATH } from "../paths.ts";
import {
  VENDOR_SUPPORT_VENDORS,
  auditVendorSupport,
  type VendorSupportSnapshot,
} from "../data/vendor-support.ts";

// Freshness and shape gate for the vendor-support snapshot. The refresh fetches
// it; this check fails when the fetch has not run for too long or a product
// silently disappears.

const DEFAULT_MAX_AGE_DAYS = 30;

const configured = process.env.VENDOR_SUPPORT_MAX_AGE_DAYS;
const maxAgeDays =
  configured === undefined ? DEFAULT_MAX_AGE_DAYS : Number(configured);
if (!Number.isFinite(maxAgeDays) || maxAgeDays < 0) {
  console.error(
    `VENDOR_SUPPORT_MAX_AGE_DAYS must be a number, got ${configured}`,
  );
  process.exit(2);
}

function fail(message: string): never {
  console.log(`✗ ${message} → ${VENDOR_SUPPORT_PATH}`);
  process.exit(1);
}

let raw: string;
try {
  raw = await readFile(VENDOR_SUPPORT_PATH, "utf8");
} catch {
  fail("no vendor-support snapshot");
}

let snapshot: VendorSupportSnapshot;
try {
  snapshot = JSON.parse(raw) as VendorSupportSnapshot;
} catch {
  fail("vendor-support snapshot is not valid JSON");
}

const audit = auditVendorSupport(snapshot, new Date(), maxAgeDays);
if (audit.problems.length > 0) {
  for (const problem of audit.problems) console.log(`✗ ${problem}`);
  fail(`${audit.problems.length} problem(s) in the vendor-support snapshot`);
}

const counts = VENDOR_SUPPORT_VENDORS.map(
  (vendor) => `${vendor} ${snapshot.products[vendor].length}`,
).join(", ");
console.log(
  `✓ vendor support snapshot ${audit.ageDays} day(s) old (allowed ${maxAgeDays}): ${counts} → ${VENDOR_SUPPORT_PATH}`,
);
