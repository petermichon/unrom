import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

// Nothing to subscribe to: the store's value only changes once, when the
// browser takes over from the server, and React re-reads it after hydration.
const noSubscribe = () => () => {};

/**
 * One round control that flips light and dark, the way the prototype does: the
 * next theme is named in the label, and CSS picks the icon so it is right
 * before hydration.
 *
 * next-themes resolves the stored theme during the first client render, so the
 * server cannot name the same next theme. The label stays neutral until mount
 * instead: a mismatch would not be patched up, leaving a dark-preferring
 * visitor with a label that names the theme they are already in.
 */
export function ModeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const next = resolvedTheme === "dark" ? "light" : "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={mounted ? `Switch to ${next} theme` : "Toggle theme"}
      data-nojs-hide
      onClick={() => setTheme(next)}
    >
      <Sun className="size-4 dark:hidden" aria-hidden="true" />
      <Moon className="hidden size-4 dark:block" aria-hidden="true" />
    </Button>
  );
}
