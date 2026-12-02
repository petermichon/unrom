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
import { fetchSupportRanking } from "@/lib/data";
import { brandedDeviceName } from "@/lib/devices";
import {
  errorMeta,
  itemListLd,
  modifiedMeta,
  pageMeta,
  updatedAtFromMatches,
} from "@/lib/seo";
import { formatNumber } from "@/lib/utils";
import type { Route } from "./+types/choose-device";

/** The ranking is a shortlist of the top, not a directory of every device. */
const PAGE_SIZE = 50;

async function load(request: URL) {
  // The old page paginated and filtered; both are now columns in the table.
  // Send stale parameters to the clean URL instead of rendering a duplicate.
  if (request.searchParams.has("page") || request.searchParams.has("filter")) {
    throw redirect("/choose-device");
  }

  const { devices, total } = await fetchSupportRanking({ limit: PAGE_SIZE });

  return { devices, total };
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { devices } = loaderData;

  return [
    ...pageMeta({
      title: "Devices with the most documented custom ROM support | unrom",
      description:
        "Devices ordered by the support each project documents: hardening first, then builds in the last 30 and 90 days, then relocking. Support facts, not a phone review: price, hardware and availability are not covered.",
      path: "/choose-device",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(devices.length > 0
      ? [
          {
            "script:ld+json": itemListLd(
              "Devices with documented custom ROM support",
              devices.map((device) => ({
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
          ? "font-mono text-xs text-muted-foreground tabular-nums"
          : "font-mono text-[13px] tabular-nums"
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
        className="font-mono text-xs text-muted-foreground"
        aria-label="none reported"
      >
        —
      </span>
    );
  }
  return (
    <time dateTime={value} className="font-mono text-xs tabular-nums">
      {value}
    </time>
  );
}

export default function ChooseDeviceRoute() {
  const { devices, total } = useLoaderData<typeof loader>();

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Most supported devices" },
        ]}
      />

      <PageHeader
        title="Most supported devices"
        description="Ordered by the support each project documents: hardening first, then builds in the last 30 and 90 days, then relocking. These are support facts from each project's own pages, not a phone review: price, hardware and availability are not covered."
      />

      <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm text-muted-foreground">
        <p role="status" aria-live="polite" className="tabular-nums">
          {formatNumber(total)} {total === 1 ? "device" : "devices"} with a
          current build
        </p>
        {devices.length < total && (
          <p className="tabular-nums">
            Top {formatNumber(devices.length)} shown
          </p>
        )}
      </div>

      {devices.length === 0 ? (
        <div className="index-frame px-6 py-16 text-center">
          <p className="font-heading text-lg font-bold">No devices match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            No device has a current build right now.
          </p>
        </div>
      ) : (
        <>
          <div className="index-frame overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">
                Devices ordered by documented hardening, then recent builds,
                then relocking
              </caption>
              <thead>
                <tr className="border-b border-border bg-secondary/45 text-[10.5px] font-[650] tracking-[0.1em] text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-3 sm:px-5">
                    Device
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-3 text-right sm:px-3"
                    title="Current projects that document security patches, exploit mitigations and relocking"
                  >
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      Hardened
                    </span>
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-3 text-right sm:px-3"
                    title="Current projects with a build in the last 30 days"
                  >
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      30d
                    </span>
                  </th>
                  <th
                    scope="col"
                    className="hidden px-2 py-3 text-right sm:table-cell sm:px-3"
                    title="Current projects with a build in the last 90 days"
                  >
                    <span className="inline-flex items-center gap-1">
                      <CalendarRange
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      90d
                    </span>
                  </th>
                  <th
                    scope="col"
                    className="px-2 py-3 text-right sm:px-3"
                    title="Current projects that document relocking after installation"
                  >
                    <span className="inline-flex items-center gap-1">
                      <LockKeyhole
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      Relock
                    </span>
                  </th>
                  <th
                    scope="col"
                    className="hidden px-5 py-3 text-right lg:table-cell"
                    title="Newest security patch level a current project reports"
                  >
                    <span className="inline-flex items-center gap-1">
                      <FileCheck2
                        className="size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      Patch
                    </span>
                  </th>
                  <th
                    scope="col"
                    className="hidden px-5 py-3 text-right lg:table-cell"
                    title="Newest build date a current project reports"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                      Newest
                    </span>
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
                      <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                        ({device.codename})
                      </span>
                    </td>
                    <td className="px-2 py-3 text-right sm:px-3">
                      <Count value={device.hardened} />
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

          <div className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground">
            <p>
              <strong className="font-semibold text-foreground">
                Hardened
              </strong>{" "}
              counts current projects that document security patches, exploit
              mitigations and relocking.{" "}
              <strong className="font-semibold text-foreground">
                30d / 90d
              </strong>{" "}
              count current projects with a build in the last 30 or 90 days.{" "}
              <strong className="font-semibold text-foreground">Relock</strong>{" "}
              counts current projects that document relocking.{" "}
              <strong className="font-semibold text-foreground">Patch</strong>{" "}
              and{" "}
              <strong className="font-semibold text-foreground">Newest</strong>{" "}
              are the newest dates a current project reports. A zero or dash
              means no current project documents it in our data, not that the
              property is absent.
            </p>
            <p>
              Ordered by documented hardening, then builds in the last 30 days,
              then 90 days, then documented relocking.{" "}
              <Link
                to="/devices?updated=1"
                className="text-muted-foreground hover:text-foreground"
              >
                See every device with current support
              </Link>
              .
            </p>
          </div>
        </>
      )}
    </div>
  );
}
