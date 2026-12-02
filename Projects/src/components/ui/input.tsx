import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "w-full h-11 rounded-xl bg-surface-container-low px-3.5 text-[14px] text-on-surface placeholder:text-on-surface-variant/70 border border-outline-variant/40 focus:outline-none focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary transition-all disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
