import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import {
  Command,
  CommandDialog,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SEARCH_PLACEHOLDER, tokenize } from "@/lib/search";
import { useSearch } from "@/lib/use-search";
import type { Suggestions } from "@/components/CommandPalette";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suggestions: Suggestions | null;
}

/** A message in the list body, so the dialog never grows an empty state. */
function Notice({
  children,
  status = false,
}: {
  children: ReactNode;
  status?: boolean;
}) {
  return (
    <div
      role={status ? "status" : undefined}
      aria-live={status ? "polite" : undefined}
      className="px-2.5 py-3 text-[14px] text-muted-foreground"
    >
      {children}
    </div>
  );
}

/** One result: the name, which opens its page. */
function Row({
  value,
  label,
  onSelect,
}: {
  value: string;
  label: string;
  onSelect: () => void;
}) {
  return (
    <CommandItem
      value={value}
      onSelect={onSelect}
      className="flex items-center gap-3 px-2.5 py-[9px]"
    >
      <span className="truncate">{label}</span>
    </CommandItem>
  );
}

// Mounted by `CommandPalette` while the dialog is open.
export default function CommandPaletteDialog({
  open,
  onOpenChange,
  suggestions,
}: Props) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const { data, loading, error } = useSearch(query);
  const terms = tokenize(query);
  const navigate = useNavigate();

  const go = (href: string) => {
    onOpenChange(false);
    navigate(href);
  };

  const noResults =
    !error &&
    terms.length > 0 &&
    !loading &&
    data.totals.devices === 0 &&
    data.totals.brands === 0 &&
    data.totals.roms === 0;

  // Base UI locks the document with `overflow: hidden` on <html>, which iOS
  // ignores: the page behind a modal still pans, and the keyboard's reveal
  // scroll drags it. Pinning the body is the lock that holds there. Taking the
  // <html> overflow first also stops Base UI layering its own lock on top: it
  // would snapshot the pinned body and restore that snapshot on close, leaving
  // the page stuck. `scrollbar-gutter` keeps the page from shifting when the
  // scrollbar goes.
  useLayoutEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;
    const previousOverflow = html.style.overflow;
    const previousGutter = html.style.scrollbarGutter;
    const previous = body.style.cssText;
    html.style.overflow = "hidden";
    html.style.scrollbarGutter = "stable";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    return () => {
      body.style.cssText = previous;
      html.style.overflow = previousOverflow;
      html.style.scrollbarGutter = previousGutter;
      window.scrollTo(0, scrollY);
    };
  }, []);

  const suggestionsEmpty =
    !suggestions ||
    (suggestions.devices.length === 0 && suggestions.roms.length === 0);

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search unrom"
      description="Find a device, brand, or ROM"
      overlayClassName="bg-[rgba(16,17,14,0.38)]"
      className="top-[12vh] flex max-h-[85dvh] w-[min(560px,calc(100vw-2rem))]! max-w-none! translate-y-0! flex-col gap-0 rounded-2xl! bg-card p-2.5 shadow-[0_18px_40px_-20px_rgba(23,24,21,0.22)] ring-1 ring-border max-sm:top-[72px]! max-sm:max-h-[min(70dvh,32rem)]! sm:max-w-none!"
    >
      <Command
        shouldFilter={false}
        className="min-h-0 rounded-none! bg-transparent p-0"
      >
        <CommandInput
          wrapperClassName="p-0"
          fieldClassName="h-12! gap-2.5! rounded-xl! border-0! bg-muted! px-3! shadow-none! has-[[data-slot=input-group-control]:focus-visible]:ring-0! dark:bg-muted!"
          iconClassName="size-[18px]"
          className="text-base"
          aria-label="Search devices, brands, and ROMs"
          placeholder={SEARCH_PLACEHOLDER}
          value={query}
          onValueChange={setQuery}
          inputRef={inputRef}
          trailing={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={query ? "Clear search" : "Close search"}
              onClick={() => {
                if (query) {
                  setQuery("");
                  inputRef.current?.focus();
                  return;
                }
                onOpenChange(false);
              }}
              className="size-[30px] shrink-0 rounded-full text-muted-foreground hover:bg-card hover:text-foreground dark:hover:bg-card"
            >
              <X className="size-4" />
            </Button>
          }
        />
        <div role="status" aria-live="polite" className="sr-only">
          {loading
            ? "Searching"
            : terms.length > 0 && !error
              ? `${data.totals.devices} ${
                  data.totals.devices === 1 ? "device" : "devices"
                }, ${data.totals.brands} ${
                  data.totals.brands === 1 ? "brand" : "brands"
                }, ${data.totals.roms} ${
                  data.totals.roms === 1 ? "ROM" : "ROMs"
                }`
              : null}
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-1.5 pt-3 pb-1.5">
          <CommandList
            aria-label={terms.length > 0 ? "Results" : "Suggestions"}
            className="max-h-none min-h-0 max-w-none flex-1 overflow-y-auto"
          >
            {error ? (
              <Notice status>Search is unavailable right now.</Notice>
            ) : null}

            {!error && terms.length === 0 && suggestions
              ? suggestions.devices.map((device) => (
                  <Row
                    key={`suggest-${device.vendor}-${device.codename}`}
                    value={`suggest-${device.vendor}-${device.codename}`}
                    label={device.name ?? device.codename}
                    onSelect={() =>
                      go(`/devices/${device.vendor}/${device.codename}`)
                    }
                  />
                ))
              : null}

            {!error && terms.length === 0 && suggestions
              ? suggestions.roms.map((rom) => (
                  <Row
                    key={`suggest-${rom.id}`}
                    value={`suggest-${rom.name}`}
                    label={rom.name}
                    onSelect={() => go(`/roms/${rom.id}`)}
                  />
                ))
              : null}

            {!error && terms.length === 0 && suggestionsEmpty ? (
              <Notice>Type to search devices, brands, and ROMs.</Notice>
            ) : null}

            {!error
              ? data.brands.map((brand) => (
                  <Row
                    key={`brand-${brand.vendor}`}
                    value={`brand-${brand.vendor}`}
                    label={brand.vendorName}
                    onSelect={() => go(`/devices/${brand.vendor}`)}
                  />
                ))
              : null}

            {!error
              ? data.devices.map((device) => (
                  <Row
                    key={`${device.vendor}-${device.codename}`}
                    value={`${device.vendor}-${device.codename}`}
                    label={device.name ?? device.codename}
                    onSelect={() =>
                      go(`/devices/${device.vendor}/${device.codename}`)
                    }
                  />
                ))
              : null}

            {!error
              ? data.roms.map((rom) => (
                  <Row
                    key={rom.id}
                    value={rom.name}
                    label={rom.name}
                    onSelect={() => go(`/roms/${rom.id}`)}
                  />
                ))
              : null}

            {!error &&
            terms.length > 0 &&
            !loading &&
            data.totals.devices > 0 ? (
              <Row
                value="all-devices"
                label={`Every device matching “${query.trim()}”`}
                onSelect={() =>
                  go(`/devices?q=${encodeURIComponent(query.trim())}`)
                }
              />
            ) : null}

            {noResults ? <Notice status>No results found.</Notice> : null}
          </CommandList>
        </div>
      </Command>
    </CommandDialog>
  );
}
