import { Link } from "react-router";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DeviceDetail, RomSupport } from "@/lib/types";

/**
 * The options a device actually has, one row per ROM. The facts live on the
 * device–ROM pair, so they are read from the pair rather than summarised for
 * the device; `hardened` is the server's project-level fact applied to the
 * pair.
 */
const NINETY_DAYS = 90 * 24 * 60 * 60 * 1000;

function isRecent(rom: RomSupport): boolean {
  if (!rom.build?.date) return false;
  const time = new Date(`${rom.build.date}T00:00:00Z`).getTime();
  return Number.isFinite(time) && Date.now() - time <= NINETY_DAYS;
}

function buildText(rom: RomSupport): string {
  if (!rom.build?.date) return "no build published";
  return `updated ${formatDate(rom.build.date)}`;
}

function Chip({
  label,
  title,
  href,
  ariaLabel,
}: {
  label: string;
  title: string;
  href?: string;
  ariaLabel?: string;
}) {
  const className =
    "rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground";
  if (!href) {
    return (
      <span title={title} className={className}>
        {label}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      title={title}
      aria-label={ariaLabel}
      className={cn(
        className,
        "underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
      )}
    >
      {label}
    </a>
  );
}

/** One ROM on this device: its build, its facts and the page that states them. */
function OptionRow({ rom }: { rom: RomSupport }) {
  const relock = rom.relock?.status === "supported";
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
      <Link
        to={`/roms/${rom.id}`}
        prefetch="intent"
        className="text-[14px] font-[650] hover:underline"
      >
        {rom.name}
      </Link>
      <span className="text-xs text-muted-foreground">{buildText(rom)}</span>
      {rom.inheritedFrom && (
        <span className="text-xs text-muted-foreground">
          via {rom.inheritedFrom}
        </span>
      )}
      <span className="ml-auto flex flex-wrap items-center gap-1.5">
        {rom.buildKind === "unofficial" && (
          <Chip
            label="unofficial"
            title="The source lists this as an unofficial build"
          />
        )}
        {isRecent(rom) && (
          <Chip label="recent" title="A build published in the last 90 days" />
        )}
        {relock && (
          <Chip
            label="relock"
            href={rom.relock?.sourceUrl}
            ariaLabel={`Relock source for ${rom.name}`}
            title={
              rom.relock?.scope === "rom"
                ? "The project documents relocking the bootloader for the devices it builds"
                : "The project documents relocking the bootloader for this device"
            }
          />
        )}
        {rom.hardened && (
          <Chip
            label="hardened"
            href={rom.hardening?.mitigations.sourceUrl}
            ariaLabel={`Hardening source for ${rom.name}`}
            title={
              rom.hardening
                ? `${rom.hardening.patches.summary} ${rom.hardening.mitigations.summary}`
                : "The project documents security updates and exploit protections"
            }
          />
        )}
        {rom.referenceUrl && (
          <a
            href={rom.referenceUrl}
            target="_blank"
            rel="noopener"
            aria-label={`Source for ${rom.name}`}
            className="text-xs text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            source
          </a>
        )}
      </span>
    </li>
  );
}

export default function DeviceOptions({ device }: { device: DeviceDetail }) {
  const roms = [...device.roms].sort((a, b) => {
    const left = a.build?.date ?? "";
    const right = b.build?.date ?? "";
    return right.localeCompare(left) || a.name.localeCompare(b.name);
  });

  return (
    <div className="border-t border-border bg-secondary/25 px-5 py-3">
      <p className="pb-1 text-xs font-medium text-muted-foreground">
        ROM options · newest build first
      </p>
      <ul className="fade-scroll max-h-72 divide-y divide-border/70 overflow-y-auto">
        {roms.map((rom) => (
          <OptionRow key={rom.id} rom={rom} />
        ))}
      </ul>
    </div>
  );
}
