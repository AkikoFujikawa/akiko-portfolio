import { describe, expect, it } from "vitest";
import { isPayloadTooLargeError } from "./payload-too-large";

describe("isPayloadTooLargeError", () => {
  it("上限を超えたときのエラー（413・entity.too.large）を見分ける", () => {
    expect(
      isPayloadTooLargeError({ status: 413, type: "entity.too.large" }),
    ).toBe(true);
  });

  it("ほかのエラーは対象にしない", () => {
    expect(
      isPayloadTooLargeError({ status: 400, type: "entity.parse.failed" }),
    ).toBe(false);
    expect(isPayloadTooLargeError({ status: 413 })).toBe(false);
    expect(isPayloadTooLargeError(new Error("失敗"))).toBe(false);
  });

  it("エラーの形でない値は対象にしない", () => {
    expect(isPayloadTooLargeError(null)).toBe(false);
    expect(isPayloadTooLargeError("413")).toBe(false);
    expect(isPayloadTooLargeError(undefined)).toBe(false);
  });
});
