export interface Meta {
  generatedAt: string;
  contentHash: string;
}

/** Which property filter a browse row satisfied, and the facts behind it. */
export type DeviceFilterKind = "relock" | "updated" | "hardened";

export interface DeviceMatchSource {
  /** The fact the link checks, e.g. `relock`, `patches`, `builds`. */
  label: string;
  url: string;
}

export interface DeviceMatch {
  filter: DeviceFilterKind;
  romId: string;
  romName: string;
  /** The facts that qualified the pair, in the source's terms. */
  facts: string[];
  /** Empty when the fact has no single page to check. */
  sources: DeviceMatchSource[];
}

export interface DeviceSummary {
  vendor: string;
  codename: string;
  name: string | null;
  romCount: number;
}

/**
 * How a citation was obtained. `observed` means the source itself named the
 * URL; `derived` means it was built from the codename and is not evidence of
 * the page existing.
 */
export type ReferenceKind = "observed" | "derived";

/**
 * Whether the source states that this build is the project's own. `unknown`
 * means the source publishes no such statement, not that it is unofficial.
 */
export type BuildKind = "official" | "unofficial" | "unknown";

/**
 * What the newest published build for a device reports. Both dates are
 * `YYYY-MM-DD`; `null` means the source does not publish that fact, never that
 * it is missing upstream.
 */
export interface BuildInfo {
  /** Date of the newest build the source lists for this device. */
  date: string | null;
  /** Security patch level that build reports. */
  securityPatch: string | null;
}

/**
 * Whether the bootloader can be locked again after this ROM is installed, in
 * the project's own words. `scope` says whether the statement is about this
 * device (`device`) or about every device the ROM supports (`rom`).
 */
export interface RelockInfo {
  status: "supported" | "unsupported" | "unknown";
  /** The source's wording, so the claim is not collapsed into a boolean. */
  summary: string;
  sourceUrl: string;
  verifiedAt: string;
  scope: "rom" | "device";
}

/**
 * Whether the project documents verified boot for its builds. A pair fact with
 * the same shape as relocking, but a different question: relocking is about the
 * bootloader accepting the ROM's keys, verified boot about the firmware and OS
 * images being checked before use.
 */
export interface VerifiedBootInfo {
  status: "supported" | "unsupported" | "unknown";
  /** The project's wording, so the claim is not collapsed into a boolean. */
  summary: string;
  sourceUrl: string;
  verifiedAt: string;
  scope: "rom" | "device";
}

/** A project-level statement about its builds, with the page that states it. */
export interface HardeningStatement {
  summary: string;
  sourceUrl: string;
  verifiedAt: string;
}

/**
 * What a project documents about its own builds: the security updates they
 * include and the exploit protections they ship. Project-level facts, applied
 * to a pair only when the pair also documents relocking.
 */
export interface HardeningInfo {
  patches: HardeningStatement;
  mitigations: HardeningStatement;
}

export interface RomSupport {
  id: string;
  name: string;
  referenceUrl: string | null;
  referenceKind: ReferenceKind;
  /** Set when the ROM supports this device via a covering build target. */
  inheritedFrom: string | null;
  /** Null when the source publishes no build metadata for this device. */
  build: BuildInfo | null;
  /**
   * Whether the source states this is the project's own build. `unknown` when
   * it publishes no statement, so an unofficial port is never implied.
   */
  buildKind: BuildKind;
  /** Null when no project statement covers this ROM on this device. */
  relock: RelockInfo | null;
  /** Null when no project statement covers verified boot for this pair. */
  verifiedBoot: VerifiedBootInfo | null;
  /**
   * The project documents security updates and exploit protections, and the
   * pair documents relocking. A project-level fact applied to this pair.
   */
  hardened: boolean;
  /** The project's own hardening statements, when it publishes them. */
  hardening: HardeningInfo | null;
  /** Whether the project still ships builds. */
  status: RomStatus;
  /**
   * The install guide the project publishes for this device; null when the
   * project has none. unrom links it and never reproduces the steps.
   */
  installUrl: string | null;
  /**
   * The project-wide install guide, for projects that publish one guide for
   * every device instead of a page per codename. Null when none is recorded.
   */
  projectInstallUrl: string | null;
}

export interface DeviceDetail {
  vendor: string;
  vendorName: string;
  codename: string;
  name: string | null;
  /** Every canonical model name for this codename. */
  names: string[];
  aliases: string[];
  /** Every codename a single build is valid for, including this one. */
  group: string[];
  roms: RomSupport[];
  /** The vendor's stated support end; null when no vendor page states one. */
  vendorSupport: VendorSupport | null;
  /** How well source data backs the curated names; null when uncurated. */
  confidence: RegistryConfidence | null;
  /** ROM ids whose reported names match the curated names. */
  sources: string[];
}

/**
 * One device–ROM option: the atomic fact the compatibility index lists. The
 * same facts as a `RomSupport`, with the device and ROM names attached so the
 * option can stand alone in a list.
 */
export interface DeviceOption {
  vendor: string;
  vendorName: string;
  codename: string;
  name: string | null;
  romId: string;
  romName: string;
  romStatus: RomStatus;
  /** Null when the source publishes no build metadata. */
  build: BuildInfo | null;
  /** Whether the source states this is the project's own build. */
  buildKind: BuildKind;
  /** Null when no project statement covers this ROM on this device. */
  relock: RelockInfo | null;
  /** Null when no project statement covers verified boot for this pair. */
  verifiedBoot: VerifiedBootInfo | null;
  /** Set when the build is inherited from a sibling codename. */
  inheritedFrom: string | null;
  /** The page that reports this option, when one is recorded. */
  referenceUrl: string | null;
  /** Documented security updates and exploit protections, on a relockable pair. */
  hardened: boolean;
  /** The project's own hardening statements, when it publishes them. */
  hardening: HardeningInfo | null;
}

/** The vendor's stated end of support for one device model. */
export interface VendorSupport {
  /** `YYYY-MM-DD`, the last date the vendor states security support. */
  endsAt: string;
  /** The vendor page that states the date. */
  sourceUrl: string;
  /** When the vendor-support snapshot was fetched. */
  checkedAt: string;
}

/** A vendor support date keyed to the device it belongs to, for the export. */
export interface VendorSupportRecord extends VendorSupport {
  vendor: string;
  codename: string;
}

/** A vendor's official position on unlocking its devices' bootloaders. */
export type BootloaderPolicyStatus =
  "supported" | "conditional" | "unsupported" | "unknown";

/** How much of a vendor's current lineup a policy is meant to cover. */
export type BootloaderPolicyScope = "all" | "most" | "some" | "unknown";

/**
 * Vendor-level only. A device can still differ by carrier, region, model
 * variant, or firmware; the conditions carry those caveats.
 */
export interface BootloaderPolicy {
  vendor: string;
  vendorName: string;
  status: BootloaderPolicyStatus;
  scope: BootloaderPolicyScope;
  summary: string;
  conditions: string[];
  sourceUrl: string;
  /** Date the vendor source was last checked, ISO `YYYY-MM-DD`. */
  verifiedAt: string;
}

/** A curated `(vendor, codename)` → model name mapping. */
export type RegistryConfidence =
  "verified" | "inferred" | "manual" | "unverified";

export interface RegistryEntry {
  vendor: string;
  vendorName: string;
  codename: string;
  name: string | null;
  /** Every curated model name for this codename. */
  names: string[];
  /** Whether the device appears in the current ROM coverage data. */
  supported: boolean;
  /** How well source data backs the curated names. */
  confidence: RegistryConfidence;
  /** ROM ids whose reported names match the curated names. */
  sources: string[];
}

export interface RomChip {
  id: string;
  name: string;
}

/** Whether the project still ships builds. */
export type RomStatus = "active" | "discontinued" | "unknown";

export interface BrowseDevice {
  vendor: string;
  vendorName: string;
  codename: string;
  name: string | null;
  /** Every canonical model name for this codename. */
  names: string[];
  aliases: string[];
  /** Every codename one build is valid for, including this one. */
  group: string[];
  roms: RomChip[];
  /** Why this row matched the active property filter; empty otherwise. */
  match: DeviceMatch[];
  /** How well source data backs the curated names; null when uncurated. */
  confidence: RegistryConfidence | null;
}

export interface RomSummary {
  id: string;
  name: string;
  status: RomStatus;
  deviceCount: number;
}

/** Counts and top devices for the home page, without the full catalogue. */
export interface Summary {
  deviceCount: number;
  brandCount: number;
  romCount: number;
  /** ROMs with at least one device build. */
  coveredRomCount: number;
  /** Highest ROM-count devices, already sorted. */
  topDevices: BrowseDevice[];
}

/**
 * A device ranked by how many projects still build for it, rather than by the
 * full support count (which includes dormant ports). One row per device.
 */
export interface CurrentSupportDevice {
  vendor: string;
  vendorName: string;
  codename: string;
  name: string | null;
  /** Distinct active projects with a build in the last 90 days. */
  romCount: number;
}

/**
 * A device ordered by the support each project documents for itself, not by
 * the raw number of projects. Counts are distinct active projects with a build
 * in the last 90 days; `updated30` narrows that to the last 30 days.
 * `latestPatch` is the newest security patch level any current project reports.
 */
export interface SupportRankingDevice {
  vendor: string;
  vendorName: string;
  codename: string;
  name: string | null;
  /** Distinct active projects with a build in the last 30 days. */
  updated30: number;
  /** Distinct active projects with a build in the last 90 days. */
  updated90: number;
  /** Current projects that document hardening and relocking. */
  hardened: number;
  /** Current projects that document relocking. */
  relock: number;
  /** Newest security patch level the current projects report, if any. */
  latestPatch: string | null;
  /** Newest build date the current projects report. */
  newestBuild: string | null;
}

/**
 * One device's newest build, for the home page's freshness list. One row per
 * device: when several projects report the same newest date, the first ROM by
 * name carries it.
 */
export interface RecentBuild {
  romId: string;
  romName: string;
  vendor: string;
  vendorName: string;
  codename: string;
  deviceName: string | null;
  /** `YYYY-MM-DD`; the newest build the source lists for the device. */
  buildDate: string;
  /** Security patch level that build reports, `YYYY-MM-DD`. */
  securityPatch: string | null;
}

export interface BrandSummary {
  vendor: string;
  vendorName: string;
  deviceCount: number;
  /** Devices with at least one ROM build, directly or via a covered variant. */
  withRoms: number;
}

/** Grouped, capped results for the home and command-palette searches. */
export interface LetterSummary {
  /**
   * Uppercase letter, `#` for names starting with a digit, or `other` for
   * non-Latin and punctuation names.
   */
  letter: string;
  deviceCount: number;
  /** Devices with at least one ROM build, directly or via a covered variant. */
  withRoms: number;
}

export interface SearchResponse {
  devices: BrowseDevice[];
  brands: BrandSummary[];
  roms: RomSummary[];
  totals: {
    devices: number;
    brands: number;
    roms: number;
  };
}

export interface RomDetail extends RomSummary {
  /** A static description of the project; null when none is curated. */
  tagline: string | null;
  /** The project's source host (its GitHub/GitLab page); null when none is recorded. */
  sourceUrl: string | null;
  devices: DeviceSummary[];
  /** Null when no device of this ROM reports build metadata. */
  build: RomBuildSummary | null;
  /**
   * When the pipeline last reached each source behind this ROM. Empty for a
   * tracked project with no fetchable source. A successful fetch says the
   * roster was read, not that it changed.
   */
  sourceHealth: RomSourceHealth[];
}

/** The pipeline's record of one source behind a ROM. */
export interface RomSourceHealth {
  /** Snapshot file the fetcher reads; the pipeline's name for the source. */
  file: string;
  /** When the source last returned data, ISO 8601; null when it never has. */
  lastSuccessAt: string | null;
  /** The most recent failed attempt, cleared by a successful one. */
  lastError: string | null;
}

/** How current this ROM's builds are, across the devices it supports. */
export interface RomBuildSummary {
  /** Newest build date any of its devices reports, `YYYY-MM-DD`. */
  newest: string;
  /** How many of its devices report a build date, out of `deviceCount`. */
  devicesWithBuild: number;
  /** Where the claim can be checked; null when the ROM publishes no feed. */
  sourceUrl: string | null;
}

export interface DeviceVariant {
  vendor: string;
  codename: string;
  variantCodename: string;
  source: string;
  evidence: string;
}

export interface Mapping {
  vendor: string;
  vendorName: string;
  codename: string;
  deviceName: string | null;
  romId: string;
  romName: string;
  referenceUrl: string | null;
  referenceKind: ReferenceKind;
  reportedCodename: string | null;
  /** Null when the source publishes no build metadata for this device. */
  build: BuildInfo | null;
  /** Whether the source states this is the project's own build. */
  buildKind: BuildKind;
  /** Null when no project statement covers this ROM on this device. */
  relock: RelockInfo | null;
  /** Null when no project statement covers verified boot for this pair. */
  verifiedBoot: VerifiedBootInfo | null;
}
