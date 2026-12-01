import DeviceRow from "@/components/DeviceRow";
import type { BrowseDevice } from "@/lib/types";

/**
 * The directory's device list: one framed surface, name first. Support facts
 * (ROM counts, build dates) belong to the device page and the ranking; here the
 * only job is identification, in name order.
 */
export default function DeviceDirectoryList({
  devices,
  showBrand = true,
  expandable = false,
}: {
  devices: BrowseDevice[];
  showBrand?: boolean;
  expandable?: boolean;
}) {
  return (
    <div className="index-frame">
      <ul className="divide-y divide-border">
        {devices.map((device) => (
          <li key={`${device.vendor}/${device.codename}`}>
            <DeviceRow
              device={device}
              showBrand={showBrand}
              expandable={expandable}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
