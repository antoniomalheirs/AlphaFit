
import { describe, it, expect, vi } from "vitest";
import { assertSameOrigin } from "@/lib/csrf";

function makeReq(headers: Record<string, string>) {
  return new Request("http://localhost/api/x", { method: "POST", headers });
}

describe("assertSameOrigin", () => {
  it("permite quando Origin == Host", () => {
    const req = makeReq({ origin: "http://localhost", host: "localhost" });
    expect(assertSameOrigin(req)).toBeNull();
  });

  it("bloqueia quando Origin diferente (em production)", () => {
    vi.stubEnv("NODE_ENV", "production");

    try {
      const req = makeReq({
        origin: "http://evil.com",
        host: "localhost",
        "x-forwarded-host": "localhost",
        referer: "http://evil.com/x",
      });

      const res = assertSameOrigin(req);
      expect(res).not.toBeNull();
      expect((res as Response).status).toBeGreaterThanOrEqual(400);
    } finally {
      vi.unstubAllEnvs();
    }
  });


});
