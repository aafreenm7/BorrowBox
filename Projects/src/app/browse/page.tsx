import { Suspense } from "react";
import { BrowseMarketplace } from "@/components/browse/BrowseMarketplace";

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm text-[13px] text-on-surface-variant">
          Loading campus marketplace...
        </div>
      }
    >
      <BrowseMarketplace />
    </Suspense>
  );
}
