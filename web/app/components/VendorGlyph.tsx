import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { VENDOR_MARKS } from "@/lib/vendor-marks";

/**
 * The vendor's own glyph, painted in whatever colour its container sets. The
 * shape comes from the source file; the mask keeps it unmodified while the
 * surrounding chip supplies the palette colour.
 */
export function VendorGlyph({
  vendor,
  className,
}: {
  vendor: string;
  className?: string;
}) {
  const src = VENDOR_MARKS[vendor];
  if (!src) return null;

  return (
    <span
      aria-hidden="true"
      className={cn("vendor-glyph", className)}
      style={{ "--vendor-mark": `url("${src}")` } as CSSProperties}
    />
  );
}
