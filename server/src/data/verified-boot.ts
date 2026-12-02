import type { VerifiedBootInfo } from "@unrom/contract";

export interface VerifiedBootRule {
  romId: string;
  scope: VerifiedBootInfo["scope"];
  /** Device-scoped rules only. */
  vendor?: string;
  codename?: string;
  status: VerifiedBootInfo["status"];
  /** The project's own wording, kept alongside the status. */
  summary: string;
  sourceUrl: string;
  verifiedAt: string;
}

/**
 * Curated from the projects' own documentation. Verified boot is the firmware
 * and OS signature check, not the bootloader accepting the ROM's keys; a
 * project can document one without the other. Only projects that publish the
 * statement are listed, and the rules mirror `relock.ts`.
 */
export const VERIFIED_BOOT_RULES: VerifiedBootRule[] = [
  {
    romId: "grapheneos",
    scope: "rom",
    status: "supported",
    summary:
      "Documents verified boot with rollback protection for firmware and the OS (Android Verified Boot).",
    sourceUrl: "https://grapheneos.org/features",
    verifiedAt: "2026-12-02",
  },
];

/**
 * The most specific statement covering a ROM on a device: `rom + device`, then
 * `device`, then the ROM-wide rule. Null means no project statement covers the
 * pair, which is not the same as "verified boot is unsupported".
 */
export function resolveVerifiedBoot(
  rules: VerifiedBootRule[],
  romId: string,
  vendor: string,
  codename: string,
): VerifiedBootInfo | null {
  const matching = rules.filter((rule) => rule.romId === romId);
  const device = matching.find(
    (rule) =>
      rule.scope === "device" &&
      rule.vendor === vendor &&
      (rule.codename === null ||
        rule.codename === undefined ||
        rule.codename === codename),
  );
  const chosen = device ?? matching.find((rule) => rule.scope === "rom");
  if (!chosen) return null;

  return {
    status: chosen.status,
    summary: chosen.summary,
    sourceUrl: chosen.sourceUrl,
    verifiedAt: chosen.verifiedAt,
    scope: chosen.scope,
  };
}

export function verifiedBootFor(
  romId: string,
  vendor: string,
  codename: string,
): VerifiedBootInfo | null {
  return resolveVerifiedBoot(VERIFIED_BOOT_RULES, romId, vendor, codename);
}
