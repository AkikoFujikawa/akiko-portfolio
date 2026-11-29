import { describe, expect, it } from "vitest";
import {
  AdminApiError,
  AdminInputError,
  GENERIC_ADMIN_ERROR_MESSAGE,
  IMAGE_TOO_LARGE_MESSAGE,
  toAdminErrorMessage,
} from "./admin-action-result";

describe("toAdminErrorMessage", () => {
  it("入力の誤りは、その文をそのまま出す", () => {
    expect(toAdminErrorMessage(new AdminInputError("スキル名は必須です"))).toBe(
      "スキル名は必須です",
    );
  });

  it("Express の 400・404 は、Express の文を出す", () => {
    expect(
      toAdminErrorMessage(new AdminApiError(400, "表示順が正しくありません")),
    ).toBe("表示順が正しくありません");
    expect(
      toAdminErrorMessage(new AdminApiError(404, "スキルが見つかりません")),
    ).toBe("スキルが見つかりません");
  });

  it("画像が大きすぎる 413 は、画像サイズの文を出す", () => {
    expect(toAdminErrorMessage(new AdminApiError(413, ""))).toBe(
      IMAGE_TOO_LARGE_MESSAGE,
    );
  });

  it("合言葉のずれやサーバーのエラーは、内部の理由を出さない", () => {
    expect(
      toAdminErrorMessage(
        new AdminApiError(401, "内部APIの認証に失敗しました"),
      ),
    ).toBe(GENERIC_ADMIN_ERROR_MESSAGE);
    expect(toAdminErrorMessage(new AdminApiError(500, "DBエラー"))).toBe(
      GENERIC_ADMIN_ERROR_MESSAGE,
    );
  });

  it("400 でも Express の文がなければ、決まった文を出す", () => {
    expect(toAdminErrorMessage(new AdminApiError(400, ""))).toBe(
      GENERIC_ADMIN_ERROR_MESSAGE,
    );
  });

  it("想定していないエラーは、決まった文を出す", () => {
    expect(toAdminErrorMessage(new Error("fetch failed"))).toBe(
      GENERIC_ADMIN_ERROR_MESSAGE,
    );
    expect(toAdminErrorMessage("文字列")).toBe(GENERIC_ADMIN_ERROR_MESSAGE);
  });
});

describe("AdminApiError", () => {
  it("ログで原因を追えるよう、状態コードと Express の文をメッセージに含める", () => {
    expect(new AdminApiError(401, "認証失敗").message).toBe(
      "Express管理APIの処理に失敗しました: 401: 認証失敗",
    );
    expect(new AdminApiError(500, "").message).toBe(
      "Express管理APIの処理に失敗しました: 500",
    );
  });
});
