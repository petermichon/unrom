/**
 * Install guides published by the ROM project itself, addressed by codename.
 *
 * unrom does not publish install steps: the steps differ by device, ROM and
 * Android version, and a stale copy is worse than none. These are the projects
 * whose per-device guide has a stable address we can link, so a pair page can
 * send the reader to the project's own instructions. A ROM absent here has no
 * guide link, not a missing page.
 */
const PER_DEVICE_GUIDES: Record<string, (codename: string) => string> = {
  lineageos: (codename) =>
    `https://wiki.lineageos.org/devices/${encodeURIComponent(codename)}/install`,
  calyxos: (codename) =>
    `https://calyxos.org/install/devices/${encodeURIComponent(codename)}/`,
  eos: (codename) =>
    `https://doc.e.foundation/devices/${encodeURIComponent(codename)}/install`,
};

/**
 * The project's install guide for a device, or null when it publishes none.
 * The codename is the build target: a variant inherits that target's guide.
 */
export function installGuide(romId: string, codename: string): string | null {
  return PER_DEVICE_GUIDES[romId]?.(codename) ?? null;
}

/** The ROM projects with a per-device install guide, for the router page. */
export const INSTALL_GUIDE_PROJECTS = [
  {
    id: "lineageos",
    name: "LineageOS",
    indexUrl: "https://wiki.lineageos.org/devices/",
  },
  { id: "calyxos", name: "CalyxOS", indexUrl: "https://calyxos.org/install/" },
  {
    id: "eos",
    name: "/e/OS",
    indexUrl: "https://doc.e.foundation/devices",
  },
] as const;
