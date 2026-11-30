import {
  Clock,
  Database,
  FileText,
  LayoutGridCircles,
  Lock,
  Package,
  Shield,
  ShieldCheck,
  Tag,
} from "lucide-react";

import { MENU_BRANDS, MENU_ROMS } from "@/lib/nav";
import { VENDOR_MARKS } from "@/lib/vendor-marks";
import { PanelCard } from "@/components/PanelCard";
import { VendorGlyph } from "@/components/VendorGlyph";
import { hasRomMenuMark, RomMenuMark } from "@/components/RomMenuMark";
import { cn } from "@/lib/utils";

interface MenuCardsProps {
  onNavigate: () => void;
  /** Grid columns for the shell; the items themselves are identical. */
  className?: string;
}

const GRID = "grid gap-1.5";

/**
 * Lucide draws on a 24-unit grid, so at 20px its 2-unit stroke lands at about
 * 1.67px. A small bump matches the solid brand and ROM marks; 2.5 starts to
 * clog the grid-circles glyph.
 */
const DEVICE_ICON_STROKE = 2.25;

/** The fallback mark for a vendor or project with no published glyph. */
function Monogram({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="text-sm font-bold">
      {name.charAt(0)}
    </span>
  );
}

/**
 * The menu is curated navigation, not a data view: it renders before any
 * request and stays usable when the API is down. Live counts and statuses
 * belong to the pages it opens. Shared by the desktop mega panel and the phone
 * sheet so the two cannot drift.
 *
 * Devices are the directory itself, so this card exists only for the phone
 * sheet, which has no trigger link.
 */
export function DeviceMenuCards({ onNavigate, className }: MenuCardsProps) {
  return (
    <div className={cn(GRID, className)}>
      <PanelCard
        to="/devices"
        title="All devices"
        subtitle="Search by name or codename"
        icon={
          <LayoutGridCircles
            className="size-5"
            strokeWidth={DEVICE_ICON_STROKE}
          />
        }
        onNavigate={onNavigate}
      />
    </div>
  );
}

/**
 * The compatibility index is where the support properties belong: these cards
 * filter device–ROM options, not the device directory.
 */
export function CompatibilityMenuCards({
  onNavigate,
  className,
}: MenuCardsProps) {
  return (
    <div className={cn(GRID, className)}>
      <PanelCard
        to="/rom-compatibility"
        title="All options"
        subtitle="Every device and ROM"
        icon={
          <LayoutGridCircles
            className="size-5"
            strokeWidth={DEVICE_ICON_STROKE}
          />
        }
        onNavigate={onNavigate}
        className="min-[961px]:hidden"
      />
      <PanelCard
        to="/rom-compatibility?hardened=1"
        title="Hardened"
        subtitle="Security updates and relocking"
        icon={<Shield className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/rom-compatibility?relock=supported"
        title="Relockable"
        subtitle="Bootloader can be locked again"
        icon={<Lock className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/rom-compatibility?updated=1"
        title="Recent builds"
        subtitle="A build in the last 90 days"
        icon={<Clock className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/rom-compatibility?patch=1"
        title="Recent patches"
        subtitle="Patch level from the last 90 days"
        icon={
          <ShieldCheck className="size-5" strokeWidth={DEVICE_ICON_STROKE} />
        }
        onNavigate={onNavigate}
      />
    </div>
  );
}

/** The second job: picking a device, not checking the one in hand. */
export function ChooseMenuCards({ onNavigate, className }: MenuCardsProps) {
  return (
    <div className={cn(GRID, className)}>
      <PanelCard
        to="/devices?updated=1"
        title="Current support"
        subtitle="A build in the last 90 days"
        icon={<Clock className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/devices?relock=supported"
        title="Relockable devices"
        subtitle="Bootloader can be locked again"
        icon={<Lock className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/devices?hardened=1"
        title="Hardened devices"
        subtitle="Documented security work"
        icon={<Shield className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/devices"
        title="All devices"
        subtitle="Search by name or codename"
        icon={
          <LayoutGridCircles
            className="size-5"
            strokeWidth={DEVICE_ICON_STROKE}
          />
        }
        onNavigate={onNavigate}
      />
    </div>
  );
}

/** The secondary, database-shaped surface: entities and data. */
export function BrowseMenuCards({ onNavigate, className }: MenuCardsProps) {
  return (
    <div className={cn(GRID, className)}>
      <PanelCard
        to="/devices"
        title="All devices"
        subtitle="Search by name or codename"
        icon={
          <LayoutGridCircles
            className="size-5"
            strokeWidth={DEVICE_ICON_STROKE}
          />
        }
        onNavigate={onNavigate}
        className="min-[961px]:hidden"
      />
      <PanelCard
        to="/brands"
        title="Brands"
        subtitle="Every vendor in the catalogue"
        icon={<Tag className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/roms"
        title="Custom ROMs"
        subtitle="Every project unrom tracks"
        icon={<Package className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/data"
        title="Data & API"
        subtitle="JSON, SQLite and the API"
        icon={<Database className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/methodology"
        title="Methodology"
        subtitle="How the data is checked"
        icon={<FileText className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
    </div>
  );
}

export function BrandMenuCards({ onNavigate, className }: MenuCardsProps) {
  return (
    <div className={cn(GRID, className)}>
      {MENU_BRANDS.map((brand) => (
        <PanelCard
          key={brand.id}
          to={`/devices/${brand.id}`}
          title={brand.name}
          subtitle={brand.description}
          icon={
            VENDOR_MARKS[brand.id] ? (
              <VendorGlyph vendor={brand.id} className="size-5" />
            ) : (
              <Monogram name={brand.name} />
            )
          }
          onNavigate={onNavigate}
        />
      ))}
      <PanelCard
        to="/brands"
        title="All brands"
        subtitle="Full catalogue"
        icon={<LayoutGridCircles className="size-5" />}
        onNavigate={onNavigate}
      />
    </div>
  );
}

export function RomMenuCards({ onNavigate, className }: MenuCardsProps) {
  return (
    <div className={cn(GRID, className)}>
      {MENU_ROMS.map((rom) => (
        <PanelCard
          key={rom.id}
          to={`/roms/${rom.id}`}
          title={rom.name}
          subtitle={rom.description}
          icon={
            hasRomMenuMark(rom.id) ? (
              <RomMenuMark id={rom.id} />
            ) : (
              <Monogram name={rom.name} />
            )
          }
          onNavigate={onNavigate}
        />
      ))}
      <PanelCard
        to="/roms"
        title="All ROMs"
        subtitle="Full catalogue"
        icon={<LayoutGridCircles className="size-5" />}
        onNavigate={onNavigate}
      />
    </div>
  );
}
