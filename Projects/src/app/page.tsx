"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  FlaskConical,
  Laptop,
  Plus,
  Search,
  Trophy,
  Wrench,
} from "lucide-react";
import { useBorrowBox } from "@/context/BorrowBoxContext";
import { AuthExperience } from "@/components/auth/AuthExperience";
import { ListingCard } from "@/components/shared/ListingCard";
import { Category } from "@/types/borrowbox";

const CATEGORY_SHORTCUTS: {
  id: Category;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "Calculators", label: "Calculators", icon: Calculator },
  { id: "Textbooks", label: "Textbooks", icon: BookOpen },
  { id: "Lab Gear", label: "Lab Gear", icon: FlaskConical },
  { id: "Study Tech", label: "Study Tech", icon: Laptop },
  { id: "Engineering", label: "Engineering", icon: Wrench },
  { id: "Sports & Rec", label: "Sports & Rec", icon: Trophy },
];

export default function HomePage() {
  const router = useRouter();
  const { state, currentUser, isHydrated } = useBorrowBox();
  const [searchQuery, setSearchQuery] = useState("");

  if (!isHydrated) {
    return (
      <div className="py-12 text-center text-[13px] text-on-surface-variant">
        Loading BorrowBox...
      </div>
    );
  }

  // First-time or signed-out visitors land on the account creation experience.
  if (!currentUser) {
    return <AuthExperience mode="register" />;
  }

  const availableListings = state.listings.filter(
    (l) => l.availabilityStatus === "available"
  );

  const recentListings = [...availableListings]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .slice(0, 6);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : "/browse");
  };

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Welcome + Lend Action + Borrow Search */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-on-surface">
              Hi, {currentUser.name.split(" ")[0]}
            </h1>
            <p className="text-[13px] sm:text-[14px] text-on-surface-variant">
              Borrow what you need for class and lend items you own at{" "}
              {currentUser.collegeName}.
            </p>
          </div>

          <Link
            href="/lend"
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-primary-container hover:bg-inverse-surface text-on-primary text-[13px] font-semibold transition-colors shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Lend an Item</span>
          </Link>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items to borrow (calculators, textbooks, lab kits...)"
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-lowest text-on-surface text-[14px] placeholder:text-on-surface-variant/70 border border-outline-variant focus:outline-none focus:ring-2 focus:ring-secondary"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-4 sm:px-5 rounded-xl bg-secondary hover:bg-secondary-container text-on-secondary text-[14px] font-semibold transition-colors cursor-pointer shrink-0"
          >
            Search
          </button>
        </form>
      </section>

      {/* Useful Category Shortcuts */}
      <section className="space-y-2.5">
        <h2 className="text-[14px] font-semibold text-on-surface-variant">
          Categories
        </h2>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORY_SHORTCUTS.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.id}
                href={`/browse?category=${encodeURIComponent(cat.id)}`}
                className="shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface-container-lowest border border-outline-variant hover:border-secondary/50 text-[13px] font-medium text-on-surface transition-colors whitespace-nowrap"
              >
                <Icon className="w-4 h-4 text-secondary shrink-0" />
                <span>{cat.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recently Listed Items to Borrow */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-bold tracking-tight text-on-surface">
            Recently listed to borrow
          </h2>
          <Link
            href="/browse"
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-secondary hover:underline"
          >
            <span>Browse all</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {recentListings.map((item) => (
            <ListingCard key={item.id} listing={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
