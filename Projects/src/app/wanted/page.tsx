import { Suspense } from "react";
import { WantedBoardClient } from "@/components/wanted/WantedBoardClient";

export default function WantedPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm text-[13px] text-on-surface-variant">
          Loading Wanted Board...
        </div>
      }
    >
      <WantedBoardClient />
    </Suspense>
  );
}
