import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router";
import CommandPaletteDialog from "@/components/CommandPaletteDialog";
import { Button } from "@/components/ui/button";
import { fetchRomSummaries, fetchSummary } from "@/lib/data";
import type { BrowseDevice, RomSummary } from "@/lib/types";

export interface Suggestions {
  devices: BrowseDevice[];
  roms: RomSummary[];
}

interface SearchDialog {
  /** Opens the one search surface. */
  openSearch: () => void;
}

const SearchContext = createContext<SearchDialog | null>(null);

export function useSearchDialog(): SearchDialog {
  const dialog = useContext(SearchContext);
  if (!dialog) {
    throw new Error("useSearchDialog must be used inside SearchProvider");
  }
  return dialog;
}

/**
 * Owns the single search dialog for the whole shell, so the header button and
 * the home page field open the same thing instead of two lookalikes.
 */
/** A page that is its own search surface owns the search, not the dialog. */
function focusPageSearch(): boolean {
  const field = document.querySelector<HTMLInputElement>("[data-page-search]");
  if (!field) return false;
  field.focus();
  field.select();
  return true;
}

export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestions | null>(null);

  const openSearch = () => {
    setOpen(true);
  };

  // The empty state is the mega menu's shortcut list. Load it on the first
  // open and keep it for the session, so reopening costs nothing.
  useEffect(() => {
    if (!open || suggestions) return;
    let cancelled = false;
    Promise.all([fetchSummary(), fetchRomSummaries()])
      .then(([summary, roms]) => {
        if (cancelled) return;
        setSuggestions({
          devices: summary.topDevices.slice(0, 5),
          roms: roms
            .filter((rom) => rom.status === "active" && rom.deviceCount > 0)
            .sort(
              (a, b) =>
                b.deviceCount - a.deviceCount || a.name.localeCompare(b.name),
            )
            .slice(0, 4),
        });
      })
      .catch(() => {
        if (!cancelled) setSuggestions({ devices: [], roms: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [open, suggestions]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (focusPageSearch()) return;
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <SearchContext.Provider value={{ openSearch }}>
      {children}
      {open && (
        <CommandPaletteDialog
          open={open}
          onOpenChange={setOpen}
          suggestions={suggestions}
        />
      )}
    </SearchContext.Provider>
  );
}

export default function CommandPalette() {
  const { openSearch } = useSearchDialog();
  const { pathname } = useLocation();

  // The directory is its own search surface; a second trigger beside its field
  // only splits the one job.
  if (pathname === "/devices") return null;

  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        if (focusPageSearch()) return;
        openSearch();
      }}
      aria-label="Search devices, brands, and ROMs"
      aria-keyshortcuts="Control+K Meta+K"
      data-nojs-hide
      className="text-muted-foreground max-[701px]:w-9 max-[701px]:px-0"
    >
      {/* The prototype's magnifier: a 7-unit circle on a 24-unit grid, set at
          16px, so it reads at the same weight as the theme toggle beside it.
          The circle, not the box (which the handle skews down), is what the eye
          centres, so it is nudged 1px onto the label's optical centre. */}
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
        className="translate-y-px"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <span className="hidden min-[701px]:inline">Search</span>
    </Button>
  );
}
