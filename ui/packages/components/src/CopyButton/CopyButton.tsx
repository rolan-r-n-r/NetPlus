import { useEffect, useRef, useState } from "react";
import { cn } from "../utils/cn";

export interface CopyButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  failedLabel?: string;
  className?: string;
  onCopied?: () => void;
  onError?: (err: unknown) => void;
}

export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  failedLabel = "Copy failed",
  className,
  onCopied,
  onError,
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(value);
      if (!mountedRef.current) return;
      setStatus("copied");
      onCopied?.();
    } catch (err) {
      if (!mountedRef.current) return;
      setStatus("error");
      onError?.(err);
    } finally {
      if (mountedRef.current) {
        timerRef.current = setTimeout(() => {
          if (mountedRef.current) setStatus("idle");
        }, 2000);
      }
    }
  };

  const text =
    status === "copied" ? copiedLabel : status === "error" ? failedLabel : label;

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-live="polite"
      className={cn(
        "np-copy-v2",
        status === "copied" && "np-copy-v2--copied",
        status === "error" && "np-copy-v2--error",
        className
      )}
    >
      <span>{text}</span>
    </button>
  );
}
