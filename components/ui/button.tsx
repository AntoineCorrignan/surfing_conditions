import * as React from "react";
import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
};

export function Button({ className, variant = "primary", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-ocean-500 disabled:cursor-not-allowed disabled:opacity-60",
        variant === "primary" && "bg-ocean-700 text-white hover:bg-ocean-900",
        variant === "secondary" && "border border-ocean-100 bg-white text-ocean-900 hover:bg-ocean-50",
        variant === "ghost" && "text-ocean-900 hover:bg-ocean-50",
        variant === "danger" && "bg-coral text-white hover:brightness-95",
        className
      )}
      {...props}
    />
  );
}
