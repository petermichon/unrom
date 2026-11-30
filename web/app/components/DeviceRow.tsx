import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router";
import DeviceOptions from "@/components/DeviceOptions";
import { fetchDevice } from "@/lib/data";
import { deviceName } from "@/lib/devices";
import type { BrowseDevice, DeviceDetail, DeviceMatch } from "@/lib/types";

interface Props {
  device: BrowseDevice;
  /** Hide the brand line when the page is already scoped to one brand. */
  showBrand?: boolean;
  /** Offer the device's ROM options inline, fetched on demand. */
  expandable?: boolean;
}

export default function DeviceRow({
  device,
  showBrand = true,
  expandable = false,
}: Props) {
  const count = device.roms.length;
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<DeviceDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const panelId = `options-${device.vendor}-${device.codename}`;

  async function toggle() {
    if (!open && !detail && !loading) {
      setLoading(true);
      setError(false);
      try {
        setDetail(await fetchDevice(device.vendor, device.codename));
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    }
    setOpen((value) => !value);
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-stretch">
        <Link
          to={`/devices/${device.vendor}/${device.codename}`}
          prefetch="intent"
          className="device-row min-w-0 flex-1"
        >
          <span className="flex min-w-0 flex-1 items-baseline gap-2">
            <span className="truncate text-[14.5px] font-[650]">
              {deviceName(device)}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {showBrand && <>{device.vendorName} </>}
              <span className="font-mono">({device.codename})</span>
            </span>
          </span>
          <span className="shrink-0 font-mono text-[14px] text-muted-foreground tabular-nums">
            <span className="sr-only">{count === 1 ? "ROM: " : "ROMs: "}</span>
            {count}
          </span>
        </Link>
        {expandable && (
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={`${open ? "Hide" : "Show"} ROM options for ${deviceName(device)}`}
            className="inline-flex size-11 shrink-0 items-center justify-center self-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ChevronDown
              aria-hidden="true"
              className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>
        )}
      </div>
      {device.match.length > 0 && (
        <div className="-mt-1 flex flex-col gap-1 px-3 pb-3">
          {device.match.map((match) => (
            <MatchLine key={`${match.filter}-${match.romId}`} match={match} />
          ))}
        </div>
      )}
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label={`ROM options for ${deviceName(device)}`}
        >
          {loading ? (
            <p
              role="status"
              className="border-t border-border bg-secondary/25 px-5 py-3 text-sm text-muted-foreground"
            >
              Loading ROM options…
            </p>
          ) : error ? (
            <p className="border-t border-border bg-secondary/25 px-5 py-3 text-sm text-muted-foreground">
              Could not load the options.{" "}
              <Link
                to={`/devices/${device.vendor}/${device.codename}`}
                className="font-medium text-foreground hover:underline"
              >
                Open the device page
              </Link>
              .
            </p>
          ) : detail ? (
            <DeviceOptions device={detail} />
          ) : null}
        </div>
      )}
    </div>
  );
}

/**
 * Why the row is in this filtered list, in the terms the filter uses, with the
 * pages that state each fact. Rendered outside the row link so the sources can
 * be links of their own.
 */
function MatchLine({ match }: { match: DeviceMatch }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
      <span className="font-medium text-foreground/80">{match.romName}</span>
      {match.facts.length > 0 && (
        <>
          <span aria-hidden="true">·</span>
          <span>{match.facts.join(", ")}</span>
        </>
      )}
      {match.sources.length > 0 && (
        <span>
          (<span className="sr-only">Sources: </span>
          {match.sources.map((source, index) => (
            <span key={source.url}>
              {index > 0 && ", "}
              <a
                href={source.url}
                target="_blank"
                rel="noopener"
                className="underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {source.label}
              </a>
            </span>
          ))}
          )
        </span>
      )}
    </p>
  );
}
