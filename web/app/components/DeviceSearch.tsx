import { SearchIcon } from "lucide-react";
import { Link } from "react-router";
import { useSearchDialog } from "@/components/CommandPalette";
import { SEARCH_PLACEHOLDER } from "@/lib/search";

interface Props {
  examples?: string[];
}

/**
 * The hero's way into the one search surface. It looks like a field but is a
 * link: with scripts it opens the dialog, without them it is the device
 * directory. Either way there is only one search to learn.
 */
export default function DeviceSearch({ examples = [] }: Props) {
  const { openSearch } = useSearchDialog();

  return (
    <div className="flex flex-col gap-3">
      <Link
        to="/devices"
        aria-label="Search devices, brands, and ROMs"
        aria-haspopup="dialog"
        onClick={(event) => {
          event.preventDefault();
          openSearch();
        }}
        className="flex h-[54px] w-full items-center gap-2.5 rounded-full border border-[color-mix(in_srgb,var(--panel-foreground)_8%,transparent)] bg-card px-[18px] text-base text-muted-foreground outline-none transition-colors hover:border-[color-mix(in_srgb,var(--panel-foreground)_22%,transparent)] hover:text-panel-foreground focus-visible:border-[color-mix(in_srgb,var(--panel-foreground)_55%,transparent)] focus-visible:ring-3 focus-visible:ring-panel-foreground/40"
      >
        <SearchIcon
          className="size-[18px] shrink-0 opacity-60"
          aria-hidden="true"
        />
        <span className="truncate">{SEARCH_PLACEHOLDER}</span>
      </Link>

      {examples.length > 0 && (
        <div
          data-nojs-hide
          className="flex flex-wrap items-center gap-x-[7px] gap-y-2 text-xs"
        >
          <span className="text-[13px] text-panel-foreground/70">Try:</span>
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              aria-label={`Search for ${example}`}
              onClick={() => openSearch(example)}
              className="inline-flex min-h-7 items-center rounded-full border border-[color-mix(in_srgb,var(--panel-foreground)_8%,transparent)] bg-card/55 px-3 text-[12.5px] font-[550] text-panel-foreground outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-panel-foreground"
            >
              {example}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
