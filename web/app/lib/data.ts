import type {
  BootloaderPolicy,
  BrandSummary,
  BrowseDevice,
  CurrentSupportDevice,
  DeviceDetail,
  DeviceOption,
  LetterSummary,
  Meta,
  RecentBuild,
  RomDetail,
  RomSummary,
  SearchResponse,
  Summary,
  SupportRankingDevice,
} from "@/lib/types";

/** Rows per page in the device directory, shared by the page and its preload. */
export const DIRECTORY_PAGE_SIZE = 50;

// Server-side loaders reach the API directly; in the browser the app is
// same-origin (Caddy proxies /api), so a relative path is used.
function apiBase(): string {
  if (typeof window !== "undefined") return "";
  return process.env.API_URL ?? "http://127.0.0.1:3000";
}

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${apiBase()}${path}`);
  if (!response.ok) {
    throw new Response(`API request failed: ${path}`, {
      status: response.status,
    });
  }
  return (await response.json()) as T;
}

// The browser keeps the responses it has already seen so a navigation back to
// a page is instant instead of waiting on another round trip. In-flight
// requests are shared too. A new deploy changes the dataset hash, which clears
// the cache; the server never caches across requests.
const CACHE_LIMIT = 40;
const clientCache = new Map<string, Promise<unknown>>();
let contentHash: string | null = null;

/** Called with the root meta hash; a new dataset invalidates every page. */
export function syncContentHash(hash: string): void {
  if (contentHash === null) {
    contentHash = hash;
    return;
  }
  if (contentHash === hash) return;
  contentHash = hash;
  clientCache.clear();
}

/**
 * Cache a browser-side load by key. In-flight promises are shared, and the
 * least recently used entry is evicted past the limit. The server never
 * caches.
 */
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (typeof window === "undefined") return load();

  const hit = clientCache.get(key);
  if (hit) {
    // Refresh insertion order so the limit evicts the least recently used.
    clientCache.delete(key);
    clientCache.set(key, hit);
    return hit as Promise<T>;
  }

  const pending = load().catch((error: unknown) => {
    clientCache.delete(key);
    throw error;
  });
  clientCache.set(key, pending);
  if (clientCache.size > CACHE_LIMIT) {
    const oldest = clientCache.keys().next().value;
    if (oldest !== undefined) clientCache.delete(oldest);
  }
  return pending;
}

async function get<T>(
  path: string,
  { cache = true }: { cache?: boolean } = {},
): Promise<T> {
  return cache ? cached(path, () => fetchJson<T>(path)) : fetchJson<T>(path);
}

export function fetchAllDevices(): Promise<BrowseDevice[]> {
  return get<BrowseDevice[]>("/api/devices?all=true");
}

export function fetchSearch(q: string): Promise<SearchResponse> {
  return fetchJson<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}`);
}

export function fetchSummary(): Promise<Summary> {
  return get<Summary>("/api/summary");
}

/** One row per device, newest build first (the home page's freshness list). */
export function fetchRecentBuilds(limit = 6): Promise<RecentBuild[]> {
  return get<RecentBuild[]>(`/api/builds/recent?limit=${limit}`);
}

/** The API's own index, used by the data page to list endpoints. */
export interface ApiIndex {
  name: string;
  endpoints: string[];
}

export function fetchApiIndex(): Promise<ApiIndex> {
  return get<ApiIndex>("/api");
}

async function headContentLength(path: string): Promise<number | null> {
  try {
    const response = await fetch(`${apiBase()}${path}`, { method: "HEAD" });
    if (!response.ok) return null;
    const value = response.headers.get("content-length");
    return value ? Number(value) : null;
  } catch {
    return null;
  }
}

/**
 * Export sizes are not in any JSON response, so ask the API with HEAD. A
 * failure is non-fatal: the data page still links to the downloads.
 */
export async function fetchExportSizes(): Promise<{
  json: number | null;
  sqlite: number | null;
}> {
  const [json, sqlite] = await Promise.all([
    headContentLength("/api/export/json"),
    headContentLength("/api/export/sqlite"),
  ]);
  return { json, sqlite };
}

export function fetchDeviceLetters(): Promise<LetterSummary[]> {
  return get<LetterSummary[]>("/api/devices/letters");
}

export function fetchBrands(): Promise<BrandSummary[]> {
  return get<BrandSummary[]>("/api/brands");
}

/** Vendor-level policy; `null` means no policy has been curated for the vendor. */
export function fetchBootloaderPolicy(
  vendor: string,
): Promise<BootloaderPolicy | null> {
  const path = `/api/bootloader-policies/${encodeURIComponent(vendor)}`;
  return cached(path, async () => {
    const response = await fetch(`${apiBase()}${path}`);
    if (response.status === 404) return null;
    if (!response.ok) {
      throw new Response(`API request failed: ${path}`, {
        status: response.status,
      });
    }
    return (await response.json()) as BootloaderPolicy;
  });
}

export async function fetchDevicesPage(options: {
  q?: string;
  letter?: string;
  vendor?: string;
  hasRoms?: boolean;
  relock?: "supported" | "unsupported" | "unknown";
  updatedWithinDays?: number;
  hardened?: boolean;
  sort?: "name" | "coverage" | "roms";
  limit: number;
  offset: number;
}): Promise<{ devices: BrowseDevice[]; total: number }> {
  const params = new URLSearchParams({
    limit: String(options.limit),
    offset: String(options.offset),
  });
  if (options.q) params.set("q", options.q);
  if (options.letter) params.set("letter", options.letter);
  if (options.vendor) params.set("vendor", options.vendor);
  if (options.hasRoms !== undefined) {
    params.set("hasRoms", String(options.hasRoms));
  }
  if (options.relock) params.set("relock", options.relock);
  if (options.updatedWithinDays !== undefined) {
    params.set("updated", String(options.updatedWithinDays));
  }
  if (options.hardened !== undefined) {
    params.set("hardened", String(options.hardened));
  }
  if (options.sort) params.set("sort", options.sort);
  return cached(`/api/devices?${params}`, async () => {
    const response = await fetch(`${apiBase()}/api/devices?${params}`);
    if (!response.ok) {
      throw new Response("API request failed: /api/devices", {
        status: response.status,
      });
    }
    return {
      devices: (await response.json()) as BrowseDevice[],
      total: Number(response.headers.get("x-total-count") ?? 0),
    };
  });
}

/** Devices ranked by active projects with a build in the last 90 days. */
export function fetchCurrentSupportDevices(options: {
  limit: number;
  offset?: number;
  relock?: "supported";
  hardened?: boolean;
}): Promise<{ devices: CurrentSupportDevice[]; total: number }> {
  const params = new URLSearchParams({ limit: String(options.limit) });
  if (options.offset) params.set("offset", String(options.offset));
  if (options.relock) params.set("relock", options.relock);
  if (options.hardened !== undefined) {
    params.set("hardened", String(options.hardened));
  }
  return cached(`/api/devices/current-support?${params}`, async () => {
    const response = await fetch(
      `${apiBase()}/api/devices/current-support?${params}`,
    );
    if (!response.ok) {
      throw new Response("API request failed: /api/devices/current-support", {
        status: response.status,
      });
    }
    return {
      devices: (await response.json()) as CurrentSupportDevice[],
      total: Number(response.headers.get("x-total-count") ?? 0),
    };
  });
}

/** Devices ordered by documented support: hardening, recency, relocking. */
export function fetchSupportRanking(options: {
  limit: number;
  offset?: number;
}): Promise<{ devices: SupportRankingDevice[]; total: number }> {
  const params = new URLSearchParams({ limit: String(options.limit) });
  if (options.offset) params.set("offset", String(options.offset));
  return cached(`/api/devices/support-ranking?${params}`, async () => {
    const response = await fetch(
      `${apiBase()}/api/devices/support-ranking?${params}`,
    );
    if (!response.ok) {
      throw new Response("API request failed: /api/devices/support-ranking", {
        status: response.status,
      });
    }
    return {
      devices: (await response.json()) as SupportRankingDevice[],
      total: Number(response.headers.get("x-total-count") ?? 0),
    };
  });
}

/**
 * The device–ROM pairs that document a quality fact: hardening first, then
 * relocking. Random ports and reference-only pairs are deliberately absent.
 */
export async function fetchQualityPairs(): Promise<{
  hardened: DeviceOption[];
  relock: DeviceOption[];
}> {
  const [hardenedPage, relockPage] = await Promise.all([
    fetchOptionsPage({ hardened: true, limit: 200, offset: 0 }),
    fetchOptionsPage({ relock: "supported", limit: 200, offset: 0 }),
  ]);
  const byQuality = (a: DeviceOption, b: DeviceOption): number =>
    (b.build?.date ?? "").localeCompare(a.build?.date ?? "") ||
    (b.build?.securityPatch ?? "").localeCompare(
      a.build?.securityPatch ?? "",
    ) ||
    (a.name ?? a.codename).localeCompare(b.name ?? b.codename) ||
    a.romName.localeCompare(b.romName);

  return {
    hardened: hardenedPage.options
      .filter((option) => option.hardened)
      .sort(byQuality),
    relock: relockPage.options
      .filter(
        (option) => !option.hardened && option.relock?.status === "supported",
      )
      .sort(byQuality),
  };
}

/** Every device in the support ranking, for the tier split. */
export async function fetchAllSupportRanking(): Promise<{
  devices: SupportRankingDevice[];
  total: number;
}> {
  const all: SupportRankingDevice[] = [];
  let total = 0;
  for (;;) {
    const page = await fetchSupportRanking({ limit: 200, offset: all.length });
    total = page.total;
    all.push(...page.devices);
    if (all.length >= total || page.devices.length === 0) break;
  }
  return { devices: all, total };
}

/** Every device–ROM option, for the sitemap's pair pages. */
export async function fetchAllOptions(): Promise<DeviceOption[]> {
  const all: DeviceOption[] = [];
  for (;;) {
    const { options, total } = await fetchOptionsPage({
      limit: 200,
      offset: all.length,
    });
    all.push(...options);
    if (all.length >= total || options.length === 0) break;
  }
  return all;
}

/** One page of device–ROM options, with the total for the active filters. */
export function fetchOptionsPage(options: {
  q?: string;
  vendor?: string;
  rom?: string;
  hardened?: boolean;
  relock?: "supported";
  updatedWithinDays?: number;
  patchWithinDays?: number;
  sort?: "build" | "device" | "rom";
  limit: number;
  offset: number;
}): Promise<{ options: DeviceOption[]; total: number }> {
  const params = new URLSearchParams({
    limit: String(options.limit),
    offset: String(options.offset),
  });
  if (options.q) params.set("q", options.q);
  if (options.vendor) params.set("vendor", options.vendor);
  if (options.rom) params.set("rom", options.rom);
  if (options.hardened !== undefined) {
    params.set("hardened", String(options.hardened));
  }
  if (options.relock) params.set("relock", options.relock);
  if (options.updatedWithinDays !== undefined) {
    params.set("updated", String(options.updatedWithinDays));
  }
  if (options.patchWithinDays !== undefined) {
    params.set("patch", String(options.patchWithinDays));
  }
  if (options.sort) params.set("sort", options.sort);
  return cached(`/api/options?${params}`, async () => {
    const response = await fetch(`${apiBase()}/api/options?${params}`);
    if (!response.ok) {
      throw new Response("API request failed: /api/options", {
        status: response.status,
      });
    }
    return {
      options: (await response.json()) as DeviceOption[],
      total: Number(response.headers.get("x-total-count") ?? 0),
    };
  });
}

export function fetchDevice(
  vendor: string,
  codename: string,
): Promise<DeviceDetail> {
  return get<DeviceDetail>(
    `/api/devices/${encodeURIComponent(vendor)}/${encodeURIComponent(codename)}`,
  );
}

export function fetchRoms(): Promise<RomDetail[]> {
  return get<RomDetail[]>("/api/roms");
}

/** One row per ROM with its device count, without the device lists. */
export function fetchRomSummaries(): Promise<RomSummary[]> {
  return get<RomSummary[]>("/api/roms/summary");
}

export function fetchRom(id: string): Promise<RomDetail> {
  return get<RomDetail>(`/api/roms/${encodeURIComponent(id)}`);
}

// Meta is the deploy detector, so it bypasses the page cache. A short TTL
// keeps navigation off the network without delaying a new dataset for long.
const META_TTL = 10_000;
let metaCache: { at: number; value: Promise<Meta> } | null = null;

export function fetchMeta(): Promise<Meta> {
  if (typeof window === "undefined") return fetchJson<Meta>("/api/meta");
  const now = Date.now();
  if (metaCache && now - metaCache.at < META_TTL) return metaCache.value;
  const value = fetchJson<Meta>("/api/meta").catch((error: unknown) => {
    if (metaCache?.value === value) metaCache = null;
    throw error;
  });
  metaCache = { at: now, value };
  return value;
}
