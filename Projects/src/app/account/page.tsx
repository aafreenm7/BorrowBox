import { Suspense } from "react";
import { AccountClient } from "@/components/account/AccountClient";

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm text-[13px] text-on-surface-variant">
          Loading account dashboard...
        </div>
      }
    >
      <AccountClient />
    </Suspense>
  );
}
