import { memo } from "react";
import { Icon } from "../icons";

export interface ZeroEgressBadgeProps {
  title: string;
  description?: string;
  variant?: "compact" | "detailed";
  className?: string;
}

/** Single canonical Zero-Egress badge replacing duplicated Export & Plugins copies. */
export const ZeroEgressBadge = memo(function ZeroEgressBadge({
  title,
  description,
  variant = "detailed",
  className = "",
}: ZeroEgressBadgeProps) {
  if (variant === "compact") {
    return (
      <div className={`np-badge-v2 np-badge-v2--good ${className}`.trim()} role="note">
        <Icon name="lock" style={{ width: "12px", height: "12px" }} />
        <span>{title}</span>
      </div>
    );
  }

  return (
    <div className={`np-export__privacy-badge ${className}`.trim()} role="note">
      <div className="np-export__privacy-icon" aria-hidden="true">
        <Icon name="lock" style={{ width: "20px", height: "20px" }} />
      </div>
      <div className="np-export__privacy-text">
        <strong className="np-export__privacy-title">{title}</strong>
        {description && <p className="np-export__privacy-desc">{description}</p>}
      </div>
    </div>
  );
});

ZeroEgressBadge.displayName = "ZeroEgressBadge";
