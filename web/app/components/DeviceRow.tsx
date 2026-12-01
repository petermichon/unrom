import { Link } from "react-router";
import { deviceName } from "@/lib/devices";
import type { BrowseDevice } from "@/lib/types";

/**
 * A device in a list: name, then brand and codename. The row exists to open the
 * device page; support facts live there.
 */
export default function DeviceRow({
  device,
  showBrand = true,
}: {
  device: BrowseDevice;
  /** Hide the brand line when the page is already scoped to one brand. */
  showBrand?: boolean;
}) {
  return (
    <Link
      to={`/devices/${device.vendor}/${device.codename}`}
      prefetch="intent"
      className="device-row min-w-0 flex-1"
    >
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="truncate text-[14.5px] font-[650]">
          {deviceName(device)}
        </span>
        <span className="truncate text-sm text-muted-foreground">
          {showBrand && <>{device.vendorName} </>}
          <span className="font-mono">({device.codename})</span>
        </span>
      </span>
    </Link>
  );
}
