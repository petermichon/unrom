import { SearchIcon } from "lucide-react";
import { Link } from "react-router";
import { useSearchDialog } from "@/components/CommandPalette";
import { SEARCH_PLACEHOLDER } from "@/lib/search";

/**
 * The hero's way into the one search surface. It looks like a field but is a
 * link: with scripts it opens the dialog, without them it is the device
 * directory. Either way there is only one search to learn.
 */
export default function DeviceSearch() {
  const { openSearch } = useSearchDialog();

  return (
    <Link
      to="/devices"
      aria-label="Search devices, brands, and ROMs"
      aria-haspopup="dialog"
      onClick={(event) => {
        event.preventDefault();
        openSearch();
      }}
      className="flex h-[54px] w-full items-center gap-2.5 rounded-full border border-[color-mix(in_srgb,var(--panel-foreground)_8%,transparent)] bg-card pr-2 pl-[18px] text-base text-muted-foreground outline-none transition-colors hover:border-[color-mix(in_srgb,var(--panel-foreground)_22%,transparent)] hover:text-panel-foreground focus-visible:border-[color-mix(in_srgb,var(--panel-foreground)_55%,transparent)] focus-visible:ring-3 focus-visible:ring-panel-foreground/40"
    >
      <SearchIcon
        className="size-[18px] shrink-0 opacity-60"
        aria-hidden="true"
      />
      <span className="truncate">{SEARCH_PLACEHOLDER}</span>
      {/* The whole field is the target; on phones the pill would squeeze the
          placeholder ("Devices, brands, ROMs") into an ellipsis. */}
      <span className="ml-auto hidden h-[38px] shrink-0 items-center rounded-full bg-brand px-4 text-[14px] font-[650] text-brand-foreground sm:inline-flex">
        Search
      </span>
    </Link>
  );
}
