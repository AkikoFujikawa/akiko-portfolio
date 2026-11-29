// 管理画面の保存処理（Server Action）が、画面へ返す結果の形。
// 失敗をエラーとして投げると画面ごとエラー画面になるため、
// 想定できる失敗は「結果」として返し、フォームの近くに表示する。
export type AdminActionResult =
  | { status: "idle" }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export const initialAdminActionResult: AdminActionResult = { status: "idle" };

// 内部の理由（合言葉のずれ・接続の失敗など）は画面に出さず、この文を出す
export const GENERIC_ADMIN_ERROR_MESSAGE =
  "保存できませんでした。時間をおいてもう一度お試しください。";

export const IMAGE_TOO_LARGE_MESSAGE = "画像サイズは1MB以下にしてください";

// 入力内容の誤り。メッセージは、そのまま画面に出してよい文にする
export class AdminInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminInputError";
  }
}

// Express の管理 API が失敗したとき。ログで原因を追えるよう、状態コードを持つ
export class AdminApiError extends Error {
  readonly status: number;
  // Express が返した { error: "..." } の文（ない場合は空）
  readonly detail: string;

  constructor(status: number, detail: string) {
    const suffix = detail ? `: ${detail}` : "";
    super(`Express管理APIの処理に失敗しました: ${status}${suffix}`);
    this.name = "AdminApiError";
    this.status = status;
    this.detail = detail;
  }
}

// 画面に出すエラーの文を決める
export function toAdminErrorMessage(error: unknown): string {
  if (error instanceof AdminInputError) {
    return error.message;
  }

  if (error instanceof AdminApiError) {
    if (error.status === 413) {
      return IMAGE_TOO_LARGE_MESSAGE;
    }

    // 400（入力の誤り）と 404（見つからない）は、Express の文が利用者向けに書かれている
    if ((error.status === 400 || error.status === 404) && error.detail) {
      return error.detail;
    }
  }

  return GENERIC_ADMIN_ERROR_MESSAGE;
}
