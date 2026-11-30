import { fetchAllOptions, fetchMeta } from "@/lib/data";
import { isIndexablePair, pairPath } from "@/lib/pairs";
import { sitemapResponse } from "@/lib/sitemap";

export async function loader() {
  const [options, meta] = await Promise.all([fetchAllOptions(), fetchMeta()]);
  return sitemapResponse(
    options
      .filter(isIndexablePair)
      .map((option) => pairPath(option.vendor, option.codename, option.romId)),
    meta,
    "pairs",
  );
}
