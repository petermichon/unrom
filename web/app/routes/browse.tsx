import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BrowseMenuCards } from "@/components/MenuCards";
import { PageHeader } from "@/components/PageHeader";
import { errorMeta, pageMeta } from "@/lib/seo";
import type { Route } from "./+types/browse";

export const meta: Route.MetaFunction = ({ error }) => {
  if (error) return errorMeta();
  return pageMeta({
    title: "Browse the Android device and ROM data | unrom",
    description:
      "The full device directory, brands, custom ROMs, the compatibility index and the open dataset behind unrom.",
    path: "/browse",
  });
};

export default function BrowseRoute() {
  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Browse" }]} />

      <PageHeader
        title="Browse"
        description="The rest of the catalogue: every device, brand and ROM, the compatibility index, and the data behind unrom."
      />

      <BrowseMenuCards
        onNavigate={() => {}}
        className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
      />
    </div>
  );
}
