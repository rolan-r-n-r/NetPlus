import { describe, it, expect } from "vitest";
import { isValidProbeTarget } from "../utils/probeTarget";

describe("isValidProbeTarget", () => {
  it("accepts valid IPv4, compressed IPv6, LAN hostnames, FQDNs, and HTTP URLs", () => {
    expect(isValidProbeTarget("1.1.1.1")).toBe(true);
    expect(isValidProbeTarget("192.168.1.1")).toBe(true);
    expect(isValidProbeTarget("::1")).toBe(true);
    expect(isValidProbeTarget("2001:db8::1")).toBe(true);
    expect(isValidProbeTarget("https://example.com/health")).toBe(true);
    expect(isValidProbeTarget("http://[::1]:8080/status")).toBe(true);
    expect(isValidProbeTarget("localhost")).toBe(true);
    expect(isValidProbeTarget("router")).toBe(true);
    expect(isValidProbeTarget("nas.local")).toBe(true);
  });

  it("rejects empty values, leading-zero IPv4, out-of-range octets, and shell metacharacters", () => {
    expect(isValidProbeTarget("")).toBe(false);
    expect(isValidProbeTarget("   ")).toBe(false);
    expect(isValidProbeTarget("01.02.03.04")).toBe(false);
    expect(isValidProbeTarget("999.1.1.1")).toBe(false);
    expect(isValidProbeTarget("1.1.1.1; rm -rf /")).toBe(false);
    expect(isValidProbeTarget("example.com && calc")).toBe(false);
    expect(isValidProbeTarget("2001:::1")).toBe(false);
    expect(isValidProbeTarget("-badhost")).toBe(false);
  });
});
