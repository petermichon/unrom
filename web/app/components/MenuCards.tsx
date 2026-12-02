import {
  Database,
  FileText,
  Layers,
  LayoutGridCircles,
  Link2,
  Package,
  Tag,
} from "lucide-react";

import { PanelCard } from "@/components/PanelCard";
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

/**
 * The secondary, database-shaped surface: the catalogue and the data behind
 * unrom. The two primary jobs are not here; this is what a visitor browses
 * when they already know what they are looking for.
 */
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
      />
      <PanelCard
        to="/rom-compatibility"
        title="ROM compatibility"
        subtitle="Every device–ROM option"
        icon={<Link2 className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
      />
      <PanelCard
        to="/device-groups"
        title="Device groups"
        subtitle="Hardened, relocking and recent"
        icon={<Layers className="size-5" strokeWidth={DEVICE_ICON_STROKE} />}
        onNavigate={onNavigate}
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
