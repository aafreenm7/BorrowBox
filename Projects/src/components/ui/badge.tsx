import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide transition-colors",
  {
    variants: {
      variant: {
        brand: "bg-secondary text-on-secondary",
        navy: "bg-primary-container text-on-primary",
        neutral: "bg-surface-container text-on-surface-variant",
        available:
          "bg-status-available-bg text-status-available-fg",
        pending:
          "bg-status-pending-bg text-status-pending-fg",
        approved:
          "bg-status-approved-bg text-status-approved-fg",
        rejected:
          "bg-status-rejected-bg text-status-rejected-fg",
        active:
          "bg-status-active-bg text-status-active-fg",
        completed:
          "bg-status-completed-bg text-status-completed-fg",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
