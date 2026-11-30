import { Link, useLoaderData } from "react-router";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/PageHeader";
import { fetchCurrentSupportDevices } from "@/lib/data";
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

const LIMIT = 50;

async function load() {
  return { devices: await fetchCurrentSupportDevices(LIMIT) };
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { devices } = loaderData;

  return [
    ...pageMeta({
      title: "Devices with the most current custom ROM support | unrom",
      description:
        "Devices ranked by how many projects still publish a build in the last 90 days. Support facts, not a phone review: no price, hardware or availability.",
      path: "/choose-device",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(devices.length > 0
      ? [
          {
            "script:ld+json": itemListLd(
              "Devices with current custom ROM support",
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

export async function loader() {
  return load();
}

export async function clientLoader() {
  return load();
}

export default function ChooseDeviceRoute() {
  const { devices } = useLoaderData<typeof loader>();

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ label: "Home", to: "/" }, { label: "Most supported" }]}
      />

      <PageHeader
        title="Most supported devices"
        description="Ranked by how many active projects still publish a build in the last 90 days. These are support facts, not a phone review: price, hardware and availability are not covered."
      />

      <p className="text-sm text-muted-foreground">
        <Link to="/devices?updated=1" className="hover:text-foreground">
          See every device with current support
        </Link>
        , or filter the directory by{" "}
        <Link to="/devices?relock=supported" className="hover:text-foreground">
          relock support
        </Link>{" "}
        or{" "}
        <Link to="/devices?hardened=1" className="hover:text-foreground">
          documented hardening
        </Link>
        .
      </p>

      {devices.length === 0 ? (
        <div className="index-frame px-6 py-16 text-center">
          <p className="font-heading text-lg font-bold">No current builds</p>
          <p className="mt-1 text-sm text-muted-foreground">
            No device has a build in the last 90 days right now.
          </p>
        </div>
      ) : (
        <div className="index-frame">
          <div className="flex items-center gap-4 bg-secondary/45 px-5 py-3 text-[10.5px] font-[650] tracking-[0.1em] text-muted-foreground uppercase">
            <span className="w-6 text-right">#</span>
            <span className="flex-1">Device</span>
            <span className="text-right">Current ROMs</span>
          </div>
          <ol className="divide-y divide-border">
            {devices.map((device, index) => (
              <li
                key={`${device.vendor}/${device.codename}`}
                className="flex items-baseline gap-4 px-5 py-3"
              >
                <span className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                  <Link
                    to={`/devices/${device.vendor}/${device.codename}`}
                    prefetch="intent"
                    className="truncate text-[14.5px] font-[650] hover:underline"
                  >
                    {brandedDeviceName(device)}
                  </Link>
                  <span className="truncate font-mono text-xs text-muted-foreground">
                    ({device.codename})
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[14px] text-muted-foreground tabular-nums">
                  <span className="sr-only">Current ROMs: </span>
                  {formatNumber(device.romCount)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {devices.length >= LIMIT && (
        <p className="text-sm text-muted-foreground">
          Showing the top {LIMIT}.{" "}
          <Link to="/devices?updated=1" className="hover:text-foreground">
            See every device with current support
          </Link>
          .
        </p>
      )}
    </div>
  );
}
