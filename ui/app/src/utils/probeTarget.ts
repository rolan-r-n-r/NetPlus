/** Shared probe target validator (aligned with src-tauri/src/ipc/query.rs).
 *  Accepts strict IPv4 (no leading zeros), compressed/full IPv6 (e.g. 2001:db8::1),
 *  single-label LAN hostnames (router, localhost, nas), and FQDNs.
 *  Rejects empty values, whitespace, and shell metacharacters. */
export function isValidProbeTarget(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 253) return false;
  if (/[\s;|&$`<>\\'"\x00-\x1f]/.test(trimmed)) return false;

  // Strip optional http(s):// scheme and path
  let host = trimmed.replace(/^https?:\/\//i, "").split("/")[0] ?? "";
  if (!host) return false;

  // Bracketed IPv6 literal: [2001:db8::1] or [2001:db8::1]:8080
  const bracketed = host.match(/^\[([^\]]+)\](?::(\d+))?$/);
  if (bracketed && bracketed[1]) {
    if (bracketed[2]) {
      const p = Number.parseInt(bracketed[2], 10);
      if (!Number.isInteger(p) || p < 1 || p > 65535) return false;
    }
    host = bracketed[1];
  } else if ((host.match(/:/g) || []).length === 1) {
    // host:port (non-IPv6)
    const [h, portStr] = host.split(":");
    const p = Number.parseInt(portStr ?? "", 10);
    if (!h || !Number.isInteger(p) || p < 1 || p > 65535) return false;
    host = h;
  }

  // Strict IPv4 (0..255, no leading zeros like 01.02.03.04)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return host.split(".").every((octet) => {
      if (octet.length > 1 && octet.startsWith("0")) return false;
      const n = Number.parseInt(octet, 10);
      return n >= 0 && n <= 255;
    });
  }

  // Compressed or full IPv6 (contains >= 2 colons)
  if (host.includes(":")) {
    if (!/^[0-9a-fA-F:]+$/.test(host)) return false;
    if (host.includes(":::")) return false;
    const doubleColons = host.match(/::/g) || [];
    if (doubleColons.length > 1) return false;
    const parts = host.split(":").filter((p) => p.length > 0);
    if (parts.some((p) => p.length > 4)) return false;
    return doubleColons.length === 1 ? parts.length < 8 : parts.length === 8;
  }

  // Single-label LAN hostname or FQDN
  return host.split(".").every(
    (label) =>
      label.length > 0 &&
      label.length <= 63 &&
      /^[a-zA-Z0-9_-]+$/.test(label) &&
      !label.startsWith("-") &&
      !label.endsWith("-")
  );
}
