import { describe, expect, it } from "vitest";
import {
  buildBackendFailureLog,
  pickDiagnosticHeaders,
} from "./backend-failure-log";

describe("pickDiagnosticHeaders", () => {
  it("調査に使うヘッダーだけを取り出し、set-cookie は残さない", () => {
    const headers = new Headers({
      "cf-ray": "abc123-NRT",
      "cf-mitigated": "challenge",
      server: "cloudflare",
      "set-cookie": "__cf_bm=secret-value",
      "x-other": "value",
    });

    expect(pickDiagnosticHeaders(headers)).toEqual({
      "cf-ray": "abc123-NRT",
      "cf-mitigated": "challenge",
      server: "cloudflare",
    });
  });

  it("該当するヘッダーがなければ、空のオブジェクトを返す", () => {
    expect(pickDiagnosticHeaders(new Headers())).toEqual({});
  });
});

describe("buildBackendFailureLog", () => {
  it("時刻・場所・状態・地域・ヘッダーをまとめる", () => {
    const response = new Response(null, {
      status: 429,
      headers: { "cf-ray": "abc123-NRT" },
    });

    expect(
      buildBackendFailureLog(
        "/api/works/9/image",
        response,
        new Date("2026-12-31T13:00:00.000Z"),
        "iad1",
      ),
    ).toEqual({
      timestamp: "2026-12-31T13:00:00.000Z",
      endpoint: "/api/works/9/image",
      status: 429,
      vercelRegion: "iad1",
      headers: { "cf-ray": "abc123-NRT" },
    });
  });
});
