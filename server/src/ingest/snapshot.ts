import { ALLOWED_EMPTY_FILES, sources } from "../sources/registry.ts";
import {
  PLAY_DEVICES_FILE,
  parsePlayDevices,
} from "../sources/play-devices.ts";

/**
 * The fetched payload must parse to at least one record before it replaces a
 * committed snapshot. A source that returns an empty roster or an error page
 * is a failed fetch, not a new empty dataset: keeping the previous snapshot is
 * what lets a partial refresh still publish. Normalize parses the snapshot
 * again later; this check only guards the write.
 */
export function snapshotProblem(file: string, raw: string): string | null {
  if (raw.trim() === "") return "empty response";
  try {
    // The Play catalogue feeds the device catalogue, not a ROM roster, so it
    // has no normalizer in the source registry; validate it with its parser.
    if (file === PLAY_DEVICES_FILE) {
      return parsePlayDevices(raw).length > 0 ? null : "parsed to no records";
    }
    const normalizer = sources.find((source) => source.file === file);
    if (!normalizer) return `no normalizer for ${file}`;
    const records = normalizer.parse(raw);
    if (records.length === 0 && !ALLOWED_EMPTY_FILES.has(file)) {
      return "parsed to no records";
    }
  } catch (error) {
    return `does not parse: ${
      error instanceof Error ? error.message : String(error)
    }`;
  }
  return null;
}
