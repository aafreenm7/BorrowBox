import { Suspense } from "react";
import { ListingDetailClient } from "@/components/listings/ListingDetailClient";

async function ListingDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ListingDetailClient listingId={id} />;
}

export default function ListingDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm text-[13px] text-on-surface-variant">
          Loading listing details...
        </div>
      }
    >
      <ListingDetailLoader params={params} />
    </Suspense>
  );
}
