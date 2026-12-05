import { ROM_LOGOS } from "@/components/RomPhone";
import { cn } from "@/lib/utils";

/**
 * Marks that ship white or near-white, so they would disappear on a light
 * chip. The rest keep their own colours: a project's logo is its identity, and
 * flattening every one of them into the interface ink makes unrelated projects
 * look like one family.
 */
const WHITE_ARTWORK = new Set([
  "grapheneos",
  "iode",
  "lineageos",
  "lineageos-microg",
]);

/** The project's own mark, at its own colours. Decorative: the name sits beside it. */
export function RomLogo({ id, className }: { id: string; className?: string }) {
  const src = ROM_LOGOS[id];
  if (!src) return null;

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      className={cn(
        "object-contain",
        WHITE_ARTWORK.has(id) &&
          "brightness-0 opacity-[0.72] dark:invert dark:opacity-85",
        className,
      )}
    />
  );
}
