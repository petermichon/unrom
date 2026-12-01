import { Link, useLoaderData } from "react-router";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PageHeader } from "@/components/PageHeader";
import {
  DirectoryPager,
  FilterGroup,
  FilterToggle,
} from "@/components/directory";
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

const PAGE_SIZE = 50;

type SupportFilter = "all" | "relock" | "hardened";

interface Filters {
  filter: SupportFilter;
  page: number;
}

function parseFilters(request: URL): Filters {
  const filterRaw = request.searchParams.get("filter");
  return {
    filter:
      filterRaw === "relock" || filterRaw === "hardened" ? filterRaw : "all",
    page: Math.max(
      1,
      Math.trunc(Number(request.searchParams.get("page")) || 1),
    ),
  };
}

function pageHref(filters: Filters, overrides: Partial<Filters> = {}): string {
  const next = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (next.filter !== "all") params.set("filter", next.filter);
  if (next.page > 1) params.set("page", String(next.page));
  const search = params.toString();
  return search ? `/choose-device?${search}` : "/choose-device";
}

async function load(request: URL) {
  const filters = parseFilters(request);
  const { devices, total } = await fetchCurrentSupportDevices({
    limit: PAGE_SIZE,
    offset: (filters.page - 1) * PAGE_SIZE,
    relock: filters.filter === "relock" ? "supported" : undefined,
    hardened: filters.filter === "hardened" ? true : undefined,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (filters.page > pages) throw new Response("Not found", { status: 404 });

  return {
    filters,
    devices,
    total,
    pages,
    isIndexable: filters.page === 1 && filters.filter === "all",
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
  if (error || !loaderData) return errorMeta();
  const { devices, isIndexable } = loaderData;

  return [
    ...pageMeta({
      title: "Devices with the most current custom ROM support | unrom",
      description:
        "Devices ranked by how many projects still publish a build in the last 90 days. Support facts, not a phone review: no price, hardware or availability.",
      path: "/choose-device",
    }),
    ...modifiedMeta(updatedAtFromMatches(matches)),
    ...(isIndexable ? [] : [{ name: "robots", content: "noindex" }]),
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

export async function loader({ request }: Route.LoaderArgs) {
  return load(new URL(request.url));
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  return load(new URL(request.url));
}

export default function ChooseDeviceRoute() {
  const { filters, devices, total, pages } = useLoaderData<typeof loader>();
  const first = total === 0 ? 0 : (filters.page - 1) * PAGE_SIZE + 1;
  const last = total === 0 ? 0 : first + devices.length - 1;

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
        description="Ranked by how many active projects still publish a build in the last 90 days. These are support facts, not a phone review: price, hardware and availability are not covered."
      />

      <p className="text-sm text-muted-foreground">
        <Link to="/devices?updated=1" className="hover:text-foreground">
          See every device with current support
        </Link>{" "}
        in the full directory.
      </p>

      <FilterGroup label="Filter">
        <FilterToggle
          href={pageHref(filters, { filter: "all", page: 1 })}
          active={filters.filter === "all"}
          label="All"
        />
        <FilterToggle
          href={pageHref(filters, { filter: "relock", page: 1 })}
          active={filters.filter === "relock"}
          label="Relock support"
          hint="A ROM documents locking the bootloader again"
        />
        <FilterToggle
          href={pageHref(filters, { filter: "hardened", page: 1 })}
          active={filters.filter === "hardened"}
          label="Hardened"
          hint="A ROM documents security updates and exploit protections"
        />
      </FilterGroup>

      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-muted-foreground tabular-nums"
        >
          {formatNumber(total)} {total === 1 ? "device" : "devices"}
          {total > 0 && (
            <>
              {" "}
              · showing {formatNumber(first)}–{formatNumber(last)}
            </>
          )}
        </p>
        {pages > 1 && (
          <p className="text-sm text-muted-foreground">
            Page {formatNumber(filters.page)} of {formatNumber(pages)}
          </p>
        )}
      </div>

      {devices.length === 0 ? (
        <div className="index-frame px-6 py-16 text-center">
          <p className="font-heading text-lg font-bold">No devices match</p>
          <p className="mt-1 text-sm text-muted-foreground">
            No device with that support property has a current build right now.
          </p>
        </div>
      ) : (
        <div className="index-frame">
          <div className="flex items-center gap-4 bg-secondary/45 px-5 py-3 text-[10.5px] font-[650] tracking-[0.1em] text-muted-foreground uppercase">
            <span className="w-8 text-right">#</span>
            <span className="flex-1">Device</span>
            <span className="text-right">Current ROMs</span>
          </div>
          <ol className="divide-y divide-border">
            {devices.map((device, index) => (
              <li
                key={`${device.vendor}/${device.codename}`}
                className="flex items-baseline gap-4 px-5 py-3"
              >
                <span className="w-8 shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">
                  {formatNumber((filters.page - 1) * PAGE_SIZE + index + 1)}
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

      <DirectoryPager
        page={filters.page}
        pages={pages}
        hrefForPage={(page) => pageHref(filters, { page })}
      />
    </div>
  );
}
