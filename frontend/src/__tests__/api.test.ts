import { describe, expect, it, vi, afterEach } from "vitest";
import {
  ApiError,
  apiFetch,
  decodeJwt,
  isTokenExpired,
  setUnauthorizedHandler,
} from "../lib/api";

function makeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.signature`;
}

describe("api helpers", () => {
  afterEach(() => {
    setUnauthorizedHandler(null);
    vi.restoreAllMocks();
  });

  it("decodeJwt parses valid claims", () => {
    const token = makeJwt({
      sub: "user-1",
      username: "farmer1",
      role: "AGRICULTEUR",
      parcel_ids: ["p1"],
      exp: 9999999999,
    });
    const claims = decodeJwt(token);
    expect(claims?.username).toBe("farmer1");
    expect(claims?.role).toBe("AGRICULTEUR");
    expect(claims?.parcel_ids).toEqual(["p1"]);
  });

  it("isTokenExpired detects expired and valid tokens", () => {
    const expired = makeJwt({ exp: 100 });
    const valid = makeJwt({ exp: 2000 });
    expect(isTokenExpired(expired, 500)).toBe(true);
    expect(isTokenExpired(valid, 500)).toBe(false);
    expect(isTokenExpired("invalid.token")).toBe(true);
  });

  it("apiFetch triggers unauthorized handler on expired token without calling fetch", async () => {
    const onUnauth = vi.fn();
    setUnauthorizedHandler(onUnauth);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const expired = makeJwt({ exp: 1 });

    await expect(apiFetch("http://localhost/test", {}, expired)).rejects.toThrow(ApiError);
    expect(onUnauth).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("apiFetch parses backend JSON errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ error: "ACCES_REFUSE", message: "Accès interdit" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      )
    );

    await expect(apiFetch("http://localhost/secret")).rejects.toMatchObject({
      status: 403,
      code: "ACCES_REFUSE",
      message: "Accès interdit",
    });
  });
});
