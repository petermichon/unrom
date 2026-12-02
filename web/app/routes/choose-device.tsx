import { type ReactNode } from "react";
import {
  CalendarClock,
  CalendarRange,
  Clock,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Link, redirect, useLoaderData } from "react-router";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/PageHeader";
import { fetchAllSupportRanking, fetchDevice } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { brandedDeviceName } from "@/lib/devices";
import {
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { formatNumber } from "@/lib/utils";
import type {
  DeviceDetail,
  RomSupport,
  SupportRankingDevice,
} from "@/lib/types";
import type { Route } from "./+types/choose-device";

/** A shortlist is a choice, not a catalogue. */
const SHORTLIST_SIZE = 6;
/** Enough alternatives to offer a different brand or size. */
const ALTERNATIVE_SIZE = 3;
/** The last table is a shortlist too; the directory has the rest. */
const OTHERS_SIZE = 50;

interface ShortlistEntry {
  device: SupportRankingDevice;
  /** The current ROMs behind the counts, strongest documented fact first. */
  roms: RomSupport[];
}

/**
 * The ROMs a visitor can recognise: the ones that carry the fact that placed
 * the device here, then the newest builds.
 */
function evidenceRoms(detail: DeviceDetail | undefined): RomSupport[] {
  if (!detail) return [];
  const cutoff = new Date(Date.now() - 90 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const priority = (rom: RomSupport): number => {
    if (rom.verifiedBoot?.status === "supported") return 0;
    if (rom.hardened) return 1;
    if (rom.relock?.status === "supported") return 2;
    return 3;
  };
  return detail.roms
    .filter((rom) => rom.build?.date && rom.build.date >= cutoff)
    .sort(
      (a, b) =>
        priority(a) - priority(b) ||
        (b.build?.date ?? "").localeCompare(a.build?.date ?? "") ||
        a.name.localeCompare(b.name),
    )
    .slice(0, 4);
}

async function load(request: URL) {
  const view = request.searchParams.get("view") === "all" ? "all" : "shortlist";
  // The old page paginated and filtered; both are now columns in the table.
  // Send stale parameters to the clean URL instead of rendering a duplicate.
  if (request.searchParams.has("page") || request.searchParams.has("filter")) {
    throw redirect(
      view === "all" ? "/choose-device?view=all" : "/choose-device",
    );
  }

  const { devices, total } = await fetchAllSupportRanking();
  const hardened = devices.filter((device) => device.hardened > 0);
  const relockOnly = devices.filter(
    (device) => device.hardened === 0 && device.relock > 0,
  );
  const rest = devices
    .filter((device) => device.hardened === 0 && device.relock === 0)
    .slice(0, OTHERS_SIZE);
  const base = {
    hardened,
    relockOnly,
    rest,
    restTotal: Math.max(0, total - hardened.length - relockOnly.length),
    total,
  };

  if (view === "all") {
    return {
      ...base,
      view,
      shortlist: [] as ShortlistEntry[],
      alternatives: [] as ShortlistEntry[],
      hardenedTotal: hardened.length,
      relockTotal: relockOnly.length,
    };
  }

  const shortlistDevices = hardened.slice(0, SHORTLIST_SIZE);
  // One alternative per brand, and preferably a brand the shortlist does not
  // already cover, so the choice is not six more Pixels.
  const alternativeDevices: SupportRankingDevice[] = [];
  const seenVendors = new Set<string>();
  const shortlistVendors = new Set(
    shortlistDevices.map((device) => device.vendor),
  );
  for (const device of relockOnly) {
    if (shortlistVendors.has(device.vendor) || seenVendors.has(device.vendor)) {
      continue;
    }
    seenVendors.add(device.vendor);
    alternativeDevices.push(device);
    if (alternativeDevices.length === ALTERNATIVE_SIZE) break;
  }
  // Fewer than three other brands: fill from the remaining relock devices.
  for (const device of relockOnly) {
    if (alternativeDevices.length === ALTERNATIVE_SIZE) break;
    if (seenVendors.has(device.vendor)) continue;
    seenVendors.add(device.vendor);
    alternativeDevices.push(device);
  }

  const details = await Promise.all(
    [...shortlistDevices, ...alternativeDevices].map((device) =>
      fetchDevice(device.vendor, device.codename),
    ),
  );
  const byKey = new Map(
    details.map((detail) => [`${detail.vendor}/${detail.codename}`, detail]),
  );
  const entry = (device: SupportRankingDevice): ShortlistEntry => ({
    device,
    roms: evidenceRoms(byKey.get(`${device.vendor}/${device.codename}`)),
  });

  return {
    ...base,
    view,
    shortlist: shortlistDevices.map(entry),
    alternatives: alternativeDevices.map(entry),
    hardenedTotal: hardened.length,
    relockTotal: relockOnly.length,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { view, hardened, relockOnly, rest, shortlist, alternatives } =
    loaderData;
  const listed =
    view === "all"
      ? [...hardened, ...relockOnly, ...rest]
      : [...shortlist, ...alternatives].map((entry) => entry.device);

  return [
    ...pageMeta({
      title: "Devices with the most documented custom ROM support | unrom",
      description:
        view === "all"
          ? "Every device with a current custom ROM build, ordered by documented support: hardening, then relocking, then recent builds. Support facts, not a phone review: price, hardware and availability are not covered."
          : "A shortlist of devices with the strongest documented custom ROM support: current builds, active projects, documented hardening and relocking. Support facts, not a phone review: price, hardware and availability are not covered.",
      path: "/choose-device",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(view === "all" ? [{ name: "robots", content: "noindex" }] : []),
    ...(listed.length > 0
      ? [
          {
            "script:ld+json": itemListLd(
              "Devices with documented custom ROM support",
              listed.map((device) => ({
                name: device.name ?? device.codename,
                path: `/devices/${device.vendor}/${device.codename}`,
              })),
            ),
          },
        ]
      : []),
  ];
};

export async function loader({ request }: Route.LoaderArgs) {
  return load(new URL(request.url));
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  return load(new URL(request.url));
}

/** A count that reads as a fact: zero is muted, not a warning. */
function Count({ value }: { value: number }) {
  return (
    <span
      className={
        value === 0
          ? "font-mono text-sm text-muted-foreground tabular-nums"
          : "font-mono text-sm tabular-nums"
      }
    >
      {formatNumber(value)}
    </span>
  );
}

/** A date the current projects report, or a dash when none does. */
function DateCell({ value }: { value: string | null }) {
  if (!value) {
    return (
      <span
        className="font-mono text-sm text-muted-foreground"
        aria-label="none reported"
      >
        —
      </span>
    );
  }
  return (
    <time dateTime={value} className="font-mono text-sm tabular-nums">
      {value}
    </time>
  );
}

/**
 * A column label with its unit on a second line. The ranking counts ROMs, not
 * devices, and a bare 6 or 2 under a date-looking header does not say so.
 */
function HeaderLabel({
  icon,
  label,
  unit,
}: {
  icon: ReactNode;
  label: string;
  unit: string;
}) {
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="inline-flex items-center gap-1">
        {icon}
        {label}
      </span>
      <span className="text-sm font-normal tracking-normal normal-case text-muted-foreground">
        {unit}
      </span>
    </span>
  );
}

function RankingTable({
  devices,
  caption,
}: {
  devices: SupportRankingDevice[];
  caption: string;
}) {
  return (
    <div className="index-frame overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border bg-secondary/45 text-sm font-[650] tracking-[0.06em] text-muted-foreground uppercase">
            <th scope="col" className="px-4 py-3 sm:px-5">
              Device
            </th>
            <th
              scope="col"
              className="px-2 py-3 text-right sm:px-3"
              title="Current ROMs with a build in the last 30 days"
            >
              <HeaderLabel
                icon={
                  <CalendarClock
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                }
                label="30d"
                unit="ROMs"
              />
            </th>
            <th
              scope="col"
              className="hidden px-2 py-3 text-right sm:table-cell sm:px-3"
              title="Current ROMs with a build in the last 90 days"
            >
              <HeaderLabel
                icon={
                  <CalendarRange
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                }
                label="90d"
                unit="ROMs"
              />
            </th>
            <th
              scope="col"
              className="px-2 py-3 text-right sm:px-3"
              title="Current ROMs that document relocking after installation"
            >
              <HeaderLabel
                icon={
                  <LockKeyhole
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                }
                label="Relock"
                unit="ROMs"
              />
            </th>
            <th
              scope="col"
              className="hidden px-5 py-3 text-right lg:table-cell"
              title="Newest security patch date a current ROM reports"
            >
              <HeaderLabel
                icon={
                  <FileCheck2
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                }
                label="Patch"
                unit="date"
              />
            </th>
            <th
              scope="col"
              className="hidden px-5 py-3 text-right lg:table-cell"
              title="Newest build date a current ROM reports"
            >
              <HeaderLabel
                icon={
                  <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                }
                label="Newest"
                unit="date"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          {devices.map((device) => (
            <tr
              key={`${device.vendor}/${device.codename}`}
              className="border-b border-border last:border-0"
            >
              <td className="px-4 py-3 sm:px-5">
                <Link
                  to={`/devices/${device.vendor}/${device.codename}`}
                  prefetch="intent"
                  className="text-[14.5px] font-[650] hover:underline"
                >
                  {brandedDeviceName(device)}
                </Link>{" "}
                <span className="hidden font-mono text-sm text-muted-foreground sm:inline">
                  ({device.codename})
                </span>
              </td>
              <td className="px-2 py-3 text-right sm:px-3">
                <Count value={device.updated30} />
              </td>
              <td className="hidden px-2 py-3 text-right sm:table-cell sm:px-3">
                <Count value={device.updated90} />
              </td>
              <td className="px-2 py-3 text-right sm:px-3">
                <Count value={device.relock} />
              </td>
              <td className="hidden px-5 py-3 text-right lg:table-cell">
                <DateCell value={device.latestPatch} />
              </td>
              <td className="hidden px-5 py-3 text-right lg:table-cell">
                <DateCell value={device.newestBuild} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionHeading({
  id,
  title,
  description,
  icon,
}: {
  id: string;
  title: string;
  description: string;
  /** Keeps the property's mark when the column itself is gone. */
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <h2
        id={id}
        className="flex items-center gap-2 font-heading text-xl leading-[1.1] font-extrabold tracking-[-0.03em]"
      >
        {icon}
        {title}
      </h2>
      <p className="max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

export default function ChooseDeviceRoute() {
  const {
    view,
    hardened,
    relockOnly,
    rest,
    restTotal,
    total,
    shortlist,
    alternatives,
    hardenedTotal,
    relockTotal,
  } = useLoaderData<typeof loader>();

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Most supported devices" },
        ]}
      />

      <PageHeader
        title="Most supported devices"
        description={
          view === "all"
            ? "Every device with a current build, ordered by documented support. This is the comparison behind the shortlist."
            : "If you're choosing a phone to run custom ROMs, start here. These have the strongest documented support: current builds, several active projects, and projects that document hardening or relocking. Support facts only — no price, hardware or availability."
        }
      />

      {view === "all" ? (
        <RankingView
          hardened={hardened}
          relockOnly={relockOnly}
          rest={rest}
          restTotal={restTotal}
          total={total}
        />
      ) : (
        <ShortlistView
          shortlist={shortlist}
          alternatives={alternatives}
          hardenedTotal={hardenedTotal}
          relockTotal={relockTotal}
        />
      )}
    </div>
  );
}

function ShortlistView({
  shortlist,
  alternatives,
  hardenedTotal,
  relockTotal,
}: {
  shortlist: ShortlistEntry[];
  alternatives: ShortlistEntry[];
  hardenedTotal: number;
  relockTotal: number;
}) {
  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="shortlist" className="flex flex-col gap-3">
        <SectionHeading
          id="shortlist"
          title="The shortlist"
          description="Devices with a current project that documents security patches, exploit mitigations and relocking."
          icon={<ShieldCheck className="size-5" aria-hidden="true" />}
        />
        <ul className="grid gap-3 sm:grid-cols-2">
          {shortlist.map((entry) => (
            <ShortlistCard
              key={`${entry.device.vendor}/${entry.device.codename}`}
              entry={entry}
            />
          ))}
        </ul>
        {shortlist.length < hardenedTotal && (
          <p className="text-sm text-muted-foreground">
            Showing {formatNumber(shortlist.length)} of{" "}
            {formatNumber(hardenedTotal)} devices with documented hardening.{" "}
            <Link
              to="/choose-device?view=all#hardened-support"
              className="text-muted-foreground hover:text-foreground"
            >
              See all {formatNumber(hardenedTotal)}
            </Link>
            .
          </p>
        )}
      </section>

      {alternatives.length > 0 && (
        <section aria-labelledby="alternatives" className="flex flex-col gap-3">
          <SectionHeading
            id="alternatives"
            title="Also consider"
            description="No current project documents the full hardening claim, but at least one documents relocking."
            icon={<LockKeyhole className="size-5" aria-hidden="true" />}
          />
          <ul className="index-frame divide-y divide-border">
            {alternatives.map((entry) => (
              <AlternativeRow
                key={`${entry.device.vendor}/${entry.device.codename}`}
                entry={entry}
              />
            ))}
          </ul>
          {alternatives.length < relockTotal && (
            <p className="text-sm text-muted-foreground">
              Showing {formatNumber(alternatives.length)} of{" "}
              {formatNumber(relockTotal)} devices with documented relocking.{" "}
              <Link
                to="/choose-device?view=all#relock-support"
                className="text-muted-foreground hover:text-foreground"
              >
                See all {formatNumber(relockTotal)}
              </Link>
              .
            </p>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm text-muted-foreground">
        <p>
          Support facts only — no price, hardware or availability. Not a phone
          review.
        </p>
        <Link
          to="/choose-device?view=all"
          className="text-muted-foreground hover:text-foreground"
        >
          Compare all devices by documented support
        </Link>
      </div>
    </div>
  );
}

function ShortlistCard({ entry }: { entry: ShortlistEntry }) {
  const { device, roms } = entry;
  return (
    <li>
      <Link
        to={`/devices/${device.vendor}/${device.codename}`}
        prefetch="intent"
        className="group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex flex-col gap-0.5">
          <span className="font-heading text-lg leading-tight font-extrabold tracking-[-0.02em]">
            {brandedDeviceName(device)}
          </span>
          <span className="font-mono text-sm text-muted-foreground">
            {device.codename}
          </span>
        </span>
        <span className="text-sm text-muted-foreground">
          {formatNumber(device.updated90)} current{" "}
          {device.updated90 === 1 ? "ROM" : "ROMs"}
          {device.newestBuild && (
            <> · newest build {formatDate(device.newestBuild)}</>
          )}
        </span>
        {roms.length > 0 && (
          <span className="flex flex-wrap gap-1.5">
            {roms.map((rom) => (
              <span
                key={rom.id}
                className="rounded-full bg-secondary px-2 py-0.5 text-sm text-muted-foreground"
              >
                {rom.name}
              </span>
            ))}
          </span>
        )}
        <span className="mt-auto text-sm font-medium text-foreground">
          See support and sources →
        </span>
      </Link>
    </li>
  );
}

function AlternativeRow({ entry }: { entry: ShortlistEntry }) {
  const { device } = entry;
  return (
    <li>
      <Link
        to={`/devices/${device.vendor}/${device.codename}`}
        prefetch="intent"
        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-4 outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[14.5px] font-[650]">
            {brandedDeviceName(device)}
          </span>
          <span className="font-mono text-sm text-muted-foreground">
            {device.codename}
          </span>
        </span>
        <span className="text-sm text-muted-foreground">
          {formatNumber(device.updated90)} current{" "}
          {device.updated90 === 1 ? "ROM" : "ROMs"}
          {device.newestBuild && (
            <> · newest build {formatDate(device.newestBuild)}</>
          )}
        </span>
      </Link>
    </li>
  );
}

function RankingView({
  hardened,
  relockOnly,
  rest,
  restTotal,
  total,
}: {
  hardened: SupportRankingDevice[];
  relockOnly: SupportRankingDevice[];
  rest: SupportRankingDevice[];
  restTotal: number;
  total: number;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm text-muted-foreground">
        <p role="status" aria-live="polite" className="tabular-nums">
          {formatNumber(total)} {total === 1 ? "device" : "devices"} with a
          current build · {formatNumber(hardened.length)} hardened ·{" "}
          {formatNumber(relockOnly.length)} relock only
        </p>
        <Link
          to="/choose-device"
          className="text-muted-foreground hover:text-foreground"
        >
          Back to the shortlist
        </Link>
      </div>

      {hardened.length === 0 && relockOnly.length === 0 && rest.length === 0 ? (
        <div className="index-frame px-6 py-16 text-center">
          <p className="font-heading text-lg font-bold">No devices match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            No device has a current build right now.
          </p>
        </div>
      ) : (
        <>
          {hardened.length > 0 && (
            <section
              aria-labelledby="hardened-support"
              className="flex flex-col gap-3"
            >
              <SectionHeading
                id="hardened-support"
                title="Hardened support"
                description="A current project documents security patches, exploit mitigations and relocking."
                icon={<ShieldCheck className="size-5" aria-hidden="true" />}
              />
              <RankingTable
                devices={hardened}
                caption="Devices with documented hardening, ordered by recent builds and relocking"
              />
            </section>
          )}

          {relockOnly.length > 0 && (
            <section
              aria-labelledby="relock-support"
              className="flex flex-col gap-3"
            >
              <SectionHeading
                id="relock-support"
                title="Relock support"
                description="No current project documents the full hardening claim; at least one documents relocking."
                icon={<LockKeyhole className="size-5" aria-hidden="true" />}
              />
              <RankingTable
                devices={relockOnly}
                caption="Devices with documented relocking and no hardened project, ordered by recent builds"
              />
            </section>
          )}

          {rest.length > 0 && (
            <section
              aria-labelledby="other-support"
              className="flex flex-col gap-3"
            >
              <SectionHeading
                id="other-support"
                title="Other current support"
                description="No current project documents hardening or relocking in our data. Ordered by builds in the last 30 and 90 days."
              />
              <RankingTable
                devices={rest}
                caption="Other devices with a current build, ordered by recent builds"
              />
              <p className="text-sm text-muted-foreground">
                Top {formatNumber(rest.length)} of {formatNumber(restTotal)}{" "}
                shown.{" "}
                <Link
                  to="/devices?updated=1"
                  className="text-muted-foreground hover:text-foreground"
                >
                  See every device with current support
                </Link>
                .
              </p>
            </section>
          )}

          <div className="flex flex-col gap-2 text-sm leading-relaxed text-muted-foreground">
            <p>
              <strong className="font-semibold text-foreground">
                Hardened
              </strong>{" "}
              lists devices where a current project documents security patches,
              exploit mitigations and relocking.{" "}
              <strong className="font-semibold text-foreground">
                Relock support
              </strong>{" "}
              lists devices where a current project documents relocking, but
              none meets the full hardening claim.{" "}
              <strong className="font-semibold text-foreground">
                30d / 90d
              </strong>{" "}
              count current ROMs with a build in the last 30 or 90 days.{" "}
              <strong className="font-semibold text-foreground">Relock</strong>{" "}
              counts current ROMs that document relocking.{" "}
              <strong className="font-semibold text-foreground">Patch</strong>{" "}
              and{" "}
              <strong className="font-semibold text-foreground">Newest</strong>{" "}
              are the newest dates a current project reports. A zero or dash
              means no current project documents it in our data, not that the
              property is absent.
            </p>
            <p>
              Hardened devices come first, then devices with documented
              relocking, then the rest. Within each section, ordered by builds
              in the last 30 days, then 90 days, then documented relocking, with
              the newest patch and build as tiebreaks.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
