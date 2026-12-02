import Link from "next/link";
import { ArrowLeft, PackageSearch } from "lucide-react";

export default function NotFound() {
  return (
    <div className="rounded-2xl bg-surface-container-lowest p-8 shadow-sm text-center space-y-4 max-w-lg mx-auto my-8">
      <div className="w-12 h-12 rounded-full bg-surface-container-low text-secondary flex items-center justify-center mx-auto">
        <PackageSearch className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h1 className="text-[20px] font-bold text-on-surface">
          Page Not Found
        </h1>
        <p className="text-[13px] text-on-surface-variant">
          The BorrowBox route or listing you requested could not be found.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-container transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Return Home</span>
      </Link>
    </div>
  );
}
