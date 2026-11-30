import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useLoaderData } from "react-router";
import DeviceSearch from "@/components/DeviceSearch";
import { RomLogo } from "@/components/RomLogo";
import { VendorGlyph } from "@/components/VendorGlyph";
import { RomPhone, ROM_LOGOS } from "@/components/RomPhone";
import { MENU_ROMS } from "@/lib/nav";
import { StatusPill } from "@/components/StatusPill";
import {
  fetchBrands,
  fetchCurrentSupportDevices,
  fetchDevice,
  fetchDevicesPage,
  fetchRecentBuilds,
  fetchRomSummaries,
  fetchSummary,
} from "@/lib/data";
import { deviceGroup } from "@/lib/device-groups";
import { brandedDeviceName } from "@/lib/devices";
import {
  errorMeta,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { formatDate } from "@/lib/dates";
import { VENDOR_MARKS } from "@/lib/vendor-marks";
import { formatNumber } from "@/lib/utils";
import type {
  BrandSummary,
  BrowseDevice,
  CurrentSupportDevice,
  DeviceDetail,
  RecentBuild,
  RomSummary,
} from "@/lib/types";
import type { Route } from "./+types/home";

async function load() {
  const [summary, roms, brands, recentBuilds, currentSupport] =
    await Promise.all([
      fetchSummary(),
      fetchRomSummaries().catch(() => [] as RomSummary[]),
      fetchBrands().catch(() => [] as BrandSummary[]),
      fetchRecentBuilds(5).catch(() => [] as RecentBuild[]),
      fetchCurrentSupportDevices(6).catch(() => [] as CurrentSupportDevice[]),
    ]);

  const [hardened, relockSupported] = await Promise.all([
    fetchDevicesPage({
      hardened: true,
      sort: "roms",
      limit: 3,
      offset: 0,
    }).catch(() => ({ devices: [] as BrowseDevice[], total: 0 })),
    fetchDevicesPage({
      relock: "supported",
      sort: "roms",
      limit: 3,
      offset: 0,
    }).catch(() => ({ devices: [] as BrowseDevice[], total: 0 })),
  ]);

  const rankedRoms = [...roms].sort((a, b) => b.deviceCount - a.deviceCount);
  const romCounts = new Map(rankedRoms.map((rom) => [rom.id, rom.deviceCount]));

  // The ROMs the hero phone steps through, led by the hardened build.
  const slides = ["grapheneos", "eos", "lineageos"]
    .map((id) => roms.find((rom) => rom.id === id))
    .filter((rom): rom is RomSummary => rom !== undefined);

  // The summary only carries ROM ids, so the example needs one detail request
  // to show the reference behind each ROM. A failure must not take the page
  // down; without it the example block is simply omitted.
  const featured = summary.topDevices[0] ?? null;
  const example = featured
    ? await fetchDevice(featured.vendor, featured.codename).catch(() => null)
    : null;

  // Lead the example with the ROMs people know, not the alphabetically first,
  // and don't let a branded variant (LineageOS for microG) take a second slot
  // from the plain project.
  const exampleRoms: DeviceDetail["roms"] = [];
  const shownNames: string[] = [];
  for (const rom of example
    ? [...example.roms].sort(
        (a, b) =>
          (romCounts.get(b.id) ?? 0) - (romCounts.get(a.id) ?? 0) ||
          a.name.localeCompare(b.name),
      )
    : []) {
    const name = rom.name.toLowerCase();
    if (shownNames.some((shown) => name.startsWith(shown))) continue;
    shownNames.push(name);
    exampleRoms.push(rom);
    if (exampleRoms.length === 3) break;
  }

  // The brands people reach for, not the largest catalogues: the device
  // pages' traffic leans to these names, and a catalogue-ordered strip would
  // lead with ZTE and LG.
  const featuredBrands = [
    "xiaomi",
    "samsung",
    "google",
    "oneplus",
    "tecno",
    "huawei",
    "infinix",
    "oppo",
  ]
    .map((vendor) => brands.find((brand) => brand.vendor === vendor))
    .filter((brand): brand is BrandSummary => brand !== undefined);

  // The same five shortcuts as the Custom ROMs mega menu, so the menu and the
  // home page never disagree about which projects are pinned.
  const browseRoms = MENU_ROMS.map((rom) =>
    roms.find((entry) => entry.id === rom.id),
  ).filter((rom): rom is RomSummary => rom !== undefined);

  return {
    counts: {
      devices: summary.deviceCount,
      brands: summary.brandCount,
      roms: summary.romCount,
      coveredRoms: summary.coveredRomCount,
    },
    // The example already shows this device, so leave it out of the list.
    currentSupportDevices: currentSupport.filter(
      (device) =>
        !example ||
        device.vendor !== example.vendor ||
        device.codename !== example.codename,
    ),
    example,
    exampleRoms,
    slides,
    roms: browseRoms,
    featuredBrands,
    recentBuilds,
    groups: { hardened, relockSupported },
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error) return errorMeta();
  const counts = loaderData?.counts;

  return [
    ...pageMeta({
      title: "Custom ROMs for your device, with sources | unrom",
      description: counts
        ? `Device-to-ROM compatibility for ${formatNumber(counts.devices)} devices, ${formatNumber(counts.brands)} brands and ${formatNumber(counts.roms)} custom ROMs (${formatNumber(counts.coveredRoms)} with device data). Every mapping links its source.`
        : "Device-to-ROM compatibility data, with the source behind every mapping.",
      path: "/",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
  ];
};

export async function loader() {
  return load();
}

// The summary is small and cached client-side; search itself is server-side.
export async function clientLoader() {
  return load();
}

// The three facts behind the catalogue, in the order a reader needs them:
// where a mapping comes from, how sure it is, and how fresh the build is.
const PROVENANCE = [
  {
    title: "Each mapping links its source",
    body: "Every device–ROM pair points at the page that reports it. Links built from a codename are checked before they are published.",
  },
  {
    title: "Confidence is labelled",
    body: "Curated device names carry a confidence: verified, inferred, manual or unverified, shown on the device page with the ROMs that back it.",
  },
  {
    title: "Rebuilt from the sources",
    body: "The catalogue is rebuilt from each project's snapshots, and the last build date is in the footer.",
  },
];

export default function Home() {
  const {
    counts,
    currentSupportDevices,
    example,
    exampleRoms,
    slides,
    roms,
    featuredBrands,
    recentBuilds,
    groups,
  } = useLoaderData<typeof loader>();

  const [slideIndex, setSlideIndex] = useState(0);

  return (
    <section className="flex flex-col gap-10 lg:gap-14">
      <div
        data-motion
        className="hero-panel relative overflow-hidden rounded-3xl bg-panel p-[clamp(24px,4vw,52px)] text-panel-foreground ring-1 ring-black/[0.03] transition-colors sm:rounded-4xl lg:flex lg:min-h-[400px] lg:items-center dark:ring-white/[0.08]"
      >
        <div className="grid w-full gap-8 lg:grid-cols-[minmax(0,590px)_minmax(0,1fr)]">
          <div className="flex w-full min-w-0 max-w-[590px] flex-col gap-6">
            <h1 className="max-sm:order-1 text-balance font-heading text-[clamp(2.2rem,4.4vw,3.35rem)] leading-[0.98] font-extrabold tracking-[-0.045em]">
              Find the ROMs your device can run
            </h1>
            <p className="max-sm:order-3 max-w-[44ch] text-[15.5px] leading-relaxed text-panel-foreground/75 sm:text-[1.06rem]">
              Device-to-ROM mappings taken from each project's own build pages,
              with the source behind every one.
            </p>
            {/* On phones the field follows the headline: at 320px wide the lead
                paragraph pushed it to the bottom of the first screen. From
                640px up the copy reads in its natural order, headline then
                search. */}
            <div className="max-sm:order-2 max-w-[540px]">
              <DeviceSearch />
            </div>
          </div>

          {slides.length > 0 && (
            <div className="relative hidden lg:block">
              <HeroIllustration
                slides={slides}
                index={slideIndex}
                onSelect={setSlideIndex}
              />
            </div>
          )}
        </div>

        {slides.length > 0 && (
          <HeroPhoneBelow
            slides={slides}
            index={slideIndex}
            onSelect={setSlideIndex}
          />
        )}
      </div>

      <FeaturedGroup
        groupId="hardened"
        devices={groups.hardened.devices}
        total={groups.hardened.total}
      />
      <FeaturedGroup
        groupId="relock-supported"
        devices={groups.relockSupported.devices}
        total={groups.relockSupported.total}
      />

      {/* The first step after the promise: a brand grid catches the visitor
          who cannot recall the name or codename the search wants. */}
      {featuredBrands.length > 0 && (
        <section
          aria-labelledby="find-device"
          className="grid gap-x-3 gap-y-5 lg:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)]"
        >
          <div className="flex flex-col gap-2 self-start">
            <h2
              id="find-device"
              className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em]"
            >
              Find your device
            </h2>
            <p className="max-w-[26ch] text-[14px] leading-relaxed text-muted-foreground">
              Pick your brand, then your model.
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {featuredBrands.map((brand) => (
              <li key={brand.vendor}>
                <Link
                  to={`/devices/${brand.vendor}`}
                  prefetch="intent"
                  data-vendor={brand.vendor}
                  className="brand-card group h-full"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="brand-mark flex size-8 shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold"
                    >
                      {VENDOR_MARKS[brand.vendor] ? (
                        <VendorGlyph vendor={brand.vendor} />
                      ) : (
                        brand.vendorName.charAt(0)
                      )}
                    </span>
                    <span className="truncate text-[14.5px] font-[650]">
                      {brand.vendorName}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <Link
                to="/brands"
                prefetch="intent"
                className="group flex h-full min-h-[64px] flex-col justify-center gap-3 rounded-2xl border border-border bg-card p-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground"
                  >
                    <ArrowRight className="size-4" />
                  </span>
                  <span className="truncate text-[14.5px] font-[650]">
                    All {formatNumber(counts.brands)} brands
                  </span>
                </span>
              </Link>
            </li>
          </ul>
        </section>
      )}

      <section
        aria-labelledby="top-devices"
        className="grid gap-x-3 gap-y-5 lg:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)]"
      >
        <div className="flex flex-col gap-2 self-start">
          <h2
            id="top-devices"
            className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em]"
          >
            Devices with the widest current support
          </h2>
          <p className="max-w-[26ch] text-[14px] leading-relaxed text-muted-foreground">
            Ranked by the number of projects that still publish a build in the
            last 90 days.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {currentSupportDevices.map((device) => (
            <li key={`${device.vendor}/${device.codename}`}>
              <Link
                to={`/devices/${device.vendor}/${device.codename}`}
                prefetch="intent"
                className="group flex h-full min-h-[56px] items-center rounded-2xl border border-border bg-card px-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="truncate text-[14.5px] font-[650]">
                  {brandedDeviceName(device)}{" "}
                  <span className="font-mono text-[14px] font-normal text-muted-foreground">
                    ({device.codename})
                  </span>
                </span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              to="/devices"
              prefetch="intent"
              className="group flex h-full min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="text-[14.5px] font-[650]">All devices</span>
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          </li>
        </ul>
      </section>

      {recentBuilds.length > 0 && (
        <section
          aria-labelledby="recently-updated"
          className="grid gap-x-3 gap-y-5 lg:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)]"
        >
          <div className="flex flex-col gap-2 self-start">
            <h2
              id="recently-updated"
              className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em]"
            >
              Recently updated
            </h2>
            <p className="max-w-[26ch] text-[14px] leading-relaxed text-muted-foreground">
              The newest build each project reports for a device, newest first.
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {recentBuilds.map((build) => (
              <li key={`${build.vendor}/${build.codename}`}>
                <div className="group relative flex h-full min-h-[72px] flex-col justify-between gap-2 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-foreground/25 focus-within:ring-3 focus-within:ring-ring/50">
                  <span className="flex items-baseline justify-between gap-3">
                    <Link
                      to={`/roms/${build.romId}`}
                      prefetch="intent"
                      className="relative z-10 truncate text-[14.5px] font-[650] outline-none hover:text-brand focus-visible:underline"
                    >
                      {build.romName}
                    </Link>
                    <time
                      dateTime={build.buildDate}
                      className="shrink-0 font-mono text-[14px] text-muted-foreground"
                    >
                      {formatDate(build.buildDate)}
                    </time>
                  </span>
                  <span className="truncate text-[14px] text-muted-foreground">
                    for{" "}
                    <Link
                      to={`/devices/${build.vendor}/${build.codename}`}
                      prefetch="intent"
                      className="outline-none after:absolute after:inset-0 after:rounded-2xl hover:text-foreground"
                    >
                      {brandedDeviceName({
                        name: build.deviceName,
                        vendorName: build.vendorName,
                        codename: build.codename,
                      })}
                    </Link>{" "}
                    <span className="font-mono">({build.codename})</span>
                  </span>
                </div>
              </li>
            ))}
            <li>
              <Link
                to="/device-groups/recently-updated"
                prefetch="intent"
                className="group flex h-full min-h-[72px] items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="text-[14.5px] font-[650]">
                  Updated in the last 90 days
                </span>
                <ArrowRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </Link>
            </li>
          </ul>
        </section>
      )}

      {/* The one real mapping, kept as proof once there are paths to act on. */}
      {example && <ExampleMapping device={example} roms={exampleRoms} />}

      {roms.length > 0 && (
        <section aria-labelledby="browse-roms" className="flex flex-col gap-5">
          <SectionHeader
            id="browse-roms"
            title="Custom ROMs"
            description={
              <>
                <span className="font-mono text-[14px] text-foreground">
                  {formatNumber(counts.coveredRoms)}
                </span>{" "}
                of{" "}
                <span className="font-mono text-[14px] text-foreground">
                  {formatNumber(counts.roms)}
                </span>{" "}
                ROMs have device data.
              </>
            }
          />
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {roms.map((rom) => (
              <li key={rom.id}>
                <Link
                  to={`/roms/${rom.id}`}
                  prefetch="intent"
                  className="group flex h-full min-h-0 flex-col gap-3.5 rounded-2xl border border-border bg-card p-[18px] outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-[124px]"
                >
                  <span className="flex items-start justify-between gap-2">
                    <RomIcon rom={rom} />
                    {rom.status !== "active" && (
                      <StatusPill status={rom.status} />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-base leading-[1.3] font-[650]">
                      {rom.name}
                    </span>
                    <span className="mt-0.5 block text-[14px] text-muted-foreground tabular-nums">
                      {formatNumber(rom.deviceCount)} devices
                    </span>
                  </span>
                </Link>
              </li>
            ))}
            {/* The sixth tile fills the grid and is the section's link to the
                full index, so the list does not end in half a row. */}
            <li>
              <Link
                to="/roms"
                prefetch="intent"
                className="group flex h-full min-h-0 flex-col justify-between gap-3.5 rounded-2xl border border-border bg-card p-[18px] outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-[124px]"
              >
                <span
                  aria-hidden="true"
                  className="flex size-[42px] items-center justify-center rounded-full bg-accent text-accent-foreground"
                >
                  <ArrowRight className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-base leading-[1.3] font-[650]">
                    All {formatNumber(counts.roms)} ROMs
                  </span>
                  <span className="mt-0.5 block text-[14px] text-muted-foreground">
                    Every project in the catalogue
                  </span>
                </span>
              </Link>
            </li>
          </ul>
        </section>
      )}

      <section aria-labelledby="provenance" className="flex flex-col gap-5">
        <SectionHeader
          id="provenance"
          title="Where this data comes from"
          description="Every mapping is source-linked, and confidence is labelled."
        />
        <div className="grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {PROVENANCE.map((item) => (
            <div key={item.title} className="flex flex-col gap-1.5 p-6">
              <h3 className="text-[14.5px] font-bold">{item.title}</h3>
              <p className="text-[14px] leading-relaxed text-muted-foreground">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-brand/20 bg-accent px-6 py-8 sm:px-[38px] sm:py-[34px]">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-[52ch]">
            <h2 className="font-heading text-[1.8rem] font-extrabold tracking-[-0.03em]">
              The dataset is open
            </h2>
            <p className="mt-1 text-[14px] text-muted-foreground">
              The whole catalogue downloads as JSON or SQLite.
            </p>
          </div>
          <Link
            to="/data"
            prefetch="intent"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-brand px-5 text-[14px] font-[650] text-brand-foreground outline-none hover:bg-brand/90 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Get the data
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </section>
  );
}

/** A section header with the title, optional copy and one action. */
function SectionHeader({
  id,
  title,
  description,
  action,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id={id}
            className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em] sm:text-[1.95rem]"
          >
            {title}
          </h2>
          {description && (
            <p className="max-w-[62ch] text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action && (
          <div className="flex shrink-0 items-center gap-4">{action}</div>
        )}
      </div>
    </div>
  );
}

/** The mark for a ROM card, inline where possible. */
function RomIcon({ rom }: { rom: RomSummary }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-secondary ring-1 ring-border ring-inset"
    >
      {ROM_LOGOS[rom.id] ? (
        <RomLogo id={rom.id} className="size-[21px]" />
      ) : (
        <span className="text-sm font-bold">{rom.name.charAt(0)}</span>
      )}
    </span>
  );
}

/**
 * A real mapping from the dataset: one device, three of its ROMs and the page
 * each one was taken from. It is the home page's proof that the numbers above
 * stand for source-linked data, not just a catalogue.
 */
function ExampleMapping({
  device,
  roms,
}: {
  device: DeviceDetail;
  roms: DeviceDetail["roms"];
}) {
  const total = device.roms.length;

  return (
    <section
      aria-labelledby="example-device"
      className="grid gap-x-3 gap-y-5 lg:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]"
    >
      <div className="flex flex-col justify-center self-start rounded-2xl border border-border bg-secondary p-6">
        <h2
          id="example-device"
          className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em]"
        >
          {brandedDeviceName(device)}
        </h2>
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {roms.map((rom) => (
          <li key={rom.id}>
            <Link
              to={`/roms/${rom.id}`}
              prefetch="intent"
              className="group flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="truncate text-[14.5px] font-[650]">
                {rom.name}
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
        <li>
          <Link
            to={`/devices/${device.vendor}/${device.codename}`}
            prefetch="intent"
            className="group flex min-h-[64px] items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="text-[14.5px] font-[650]">
              See all {formatNumber(total)} {total === 1 ? "ROM" : "ROMs"}
            </span>
            <ArrowRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </Link>
        </li>
      </ul>
    </section>
  );
}

/** A device group surfaced on the home page: a few devices, then its index. */
function FeaturedGroup({
  groupId,
  devices,
  total,
}: {
  groupId: string;
  devices: BrowseDevice[];
  total: number;
}) {
  const group = deviceGroup(groupId);
  if (!group || devices.length === 0) return null;

  return (
    <section
      aria-labelledby={`group-${group.id}`}
      className="grid gap-x-3 gap-y-5 lg:gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)]"
    >
      <div className="flex flex-col gap-2 self-start">
        <h2
          id={`group-${group.id}`}
          className="font-heading text-[1.6rem] leading-[1.1] font-extrabold tracking-[-0.035em]"
        >
          {group.heading}
        </h2>
        <p className="max-w-[26ch] text-[14px] leading-relaxed text-muted-foreground">
          {group.description}
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {devices.map((device) => (
          <li key={`${device.vendor}/${device.codename}`}>
            <Link
              to={`/devices/${device.vendor}/${device.codename}`}
              prefetch="intent"
              className="group flex h-full min-h-[56px] items-center rounded-2xl border border-border bg-card px-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="truncate text-[14.5px] font-[650]">
                {brandedDeviceName(device)}{" "}
                <span className="font-mono text-[14px] font-normal text-muted-foreground">
                  ({device.codename})
                </span>
              </span>
            </Link>
          </li>
        ))}
        <li>
          <Link
            to={group.path}
            prefetch="intent"
            className="group flex h-full min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="text-[14.5px] font-[650]">
              See all {formatNumber(total)} devices
            </span>
            <ArrowRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </Link>
        </li>
      </ul>
    </section>
  );
}

/**
 * The hero visual: a phone running a custom ROM, not a screenshot of unrom.
 *
 * The slides switch by hand from controls inside the screen; nothing advances
 * on its own, so the page's palette never moves while it is being read. The
 * phone itself is decorative and hidden from assistive tech, while the dot
 * buttons are real controls.
 */
function HeroIllustration({
  slides,
  index,
  onSelect,
}: {
  slides: RomSummary[];
  index: number;
  onSelect: (position: number) => void;
}) {
  return (
    <div className="pointer-events-auto absolute top-0 right-0 xl:right-3">
      <div className="relative w-[15.625rem]">
        <RomPhone
          slides={slides}
          index={index}
          label={`${slides[index]?.name ?? "Custom ROM"} home screen`}
        />

        {slides.length > 1 && (
          <div
            role="group"
            aria-label="Slideshow controls"
            className="absolute bottom-[8.4375rem] left-1/2 flex -translate-x-1/2 items-center"
          >
            <SlideDots
              slides={slides}
              index={index}
              onSelect={onSelect}
              tone="screen"
            />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The hero below `lg`: the same phone, smaller and below the copy, cropped by
 * the panel exactly like the large illustration. The negative bottom margin is
 * what lets the panel clip it; the dots step the slide by hand, while the page
 * palette stays on the single CalyxOS accent.
 *
 * Phones keep the copy and the search alone: at 390px the illustration added a
 * full extra screen of green before the first mapping, and it carries no data.
 */
function HeroPhoneBelow({
  slides,
  index,
  onSelect,
}: {
  slides: RomSummary[];
  index: number;
  onSelect: (position: number) => void;
}) {
  return (
    <div className="relative mx-auto mt-8 -mb-[4.5rem] hidden h-[13.5rem] w-32 sm:-mb-[5.5rem] sm:block sm:h-[16.5rem] lg:hidden">
      <div className="origin-top-left scale-[0.5] sm:scale-[0.55]">
        <RomPhone
          slides={slides}
          index={index}
          label={`${slides[index]?.name ?? "Custom ROM"} home screen`}
        />
      </div>
      {slides.length > 1 && (
        <div
          role="group"
          aria-label="Slideshow controls"
          className="absolute bottom-16 left-1/2 flex -translate-x-1/2 items-center"
        >
          <SlideDots
            slides={slides}
            index={index}
            onSelect={onSelect}
            buttonClassName="size-8"
            tone="screen"
          />
        </div>
      )}
    </div>
  );
}

/** The dot buttons, shared by the large illustration and the phone below. */
function SlideDots({
  slides,
  index,
  onSelect,
  buttonClassName = "size-6",
  tone = "panel",
}: {
  slides: RomSummary[];
  index: number;
  onSelect: (position: number) => void;
  buttonClassName?: string;
  tone?: "panel" | "screen";
}) {
  const active =
    tone === "screen"
      ? "bg-white/90 group-hover:bg-white"
      : "bg-panel-foreground/90 group-hover:bg-panel-foreground";
  const idle =
    tone === "screen"
      ? "bg-white/30 group-hover:bg-white/70"
      : "bg-panel-foreground/60 group-hover:bg-panel-foreground/90";

  return (
    <>
      {slides.map((rom, position) => (
        <button
          key={rom.id}
          type="button"
          onClick={() => onSelect(position)}
          aria-label={`Show ${rom.name}`}
          aria-current={position === index ? "true" : undefined}
          className={`group flex ${buttonClassName} items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50`}
        >
          <span
            data-motion
            className={`h-1.5 rounded-full transition-all ${
              position === index ? `w-4 ${active}` : `w-1.5 ${idle}`
            }`}
          />
        </button>
      ))}
    </>
  );
}
