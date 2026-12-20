import { forwardRef, memo } from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "../utils/cn";

export type BadgeVariant =
  | "evidence-count"
  | "confidence"
  | "confidence-word"
  | "posture"
  | "kind"
  | "trust"
  | "level"
  | "tone";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "good"
  | "notable"
  | "finding"
  | "info"
  | "confidence-low"
  | "confidence-mid"
  | "confidence-high";

export interface BadgeProps extends ComponentPropsWithoutRef<"span"> {
  variant?: BadgeVariant;
  tone?: BadgeTone;
  children?: ReactNode;
  className?: string;
}

const badgeClasses: Record<BadgeVariant, string> = {
  "evidence-count": "np-evidence-count",
  confidence: "np-confidence",
  "confidence-word": "np-confidence-word",
  posture: "np-posture",
  kind: "np-finding__kind",
  trust: "np-plugin__trust",
  level: "np-recording__level",
  tone: "np-badge-v2",
};

export const Badge = memo(
  forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
    { variant = "tone", tone, children, className, ...props },
    ref
  ) {
    return (
      <span
        {...props}
        ref={ref}
        className={cn(
          badgeClasses[variant],
          tone && `np-badge-v2 np-badge-v2--${tone}`,
          className
        )}
      >
        {children}
      </span>
    );
  })
);

Badge.displayName = "Badge";
