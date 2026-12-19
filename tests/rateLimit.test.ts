import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  getClientIp,
  resetRateLimits,
} from "@/lib/rateLimit";

describe("rateLimit", () => {
  it("allows up to the limit and blocks subsequent requests until window expires", () => {
    resetRateLimits();
    const t0 = 1_000_000;
    const windowMs = 10 * 60 * 1000;

    for (let i = 0; i < 5; i++) {
      const res = checkRateLimit("labs:1.2.3.4", 5, windowMs, t0 + i * 1000);
      expect(res.allowed).toBe(true);
    }

    const blocked = checkRateLimit("labs:1.2.3.4", 5, windowMs, t0 + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Different IP is unaffected
    const otherIp = checkRateLimit("labs:5.6.7.8", 5, windowMs, t0 + 10_000);
    expect(otherIp.allowed).toBe(true);

    // Resets after window expires
    const afterWindow = checkRateLimit(
      "labs:1.2.3.4",
      5,
      windowMs,
      t0 + windowMs + 1
    );
    expect(afterWindow.allowed).toBe(true);
  });

  it("extracts client IP from x-forwarded-for or x-real-ip", () => {
    const h1 = new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" });
    expect(getClientIp(h1)).toBe("203.0.113.10");

    const h2 = new Headers({ "x-real-ip": "198.51.100.7" });
    expect(getClientIp(h2)).toBe("198.51.100.7");

    const h3 = new Headers();
    expect(getClientIp(h3)).toBe("local");
  });
});
