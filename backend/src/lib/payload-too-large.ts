// Express の raw() や json() が、上限を超えたデータを受け取ったときのエラーか判定する。
// そのときのエラーは status が 413、type が "entity.too.large" になる。
export function isPayloadTooLargeError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const { status, type } = error as { status?: unknown; type?: unknown };

  return status === 413 && type === "entity.too.large";
}
