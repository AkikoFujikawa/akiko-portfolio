// Express API（Render）の呼び出しに失敗したとき、調査用の情報をログに残す
// Render の手前の Cloudflare に止められたか（Issue #49）を調べるため、
// Render のサポートから頼まれた情報（CF-Ray・時刻・場所・状態・ヘッダー）を残す

// 残すヘッダーは、調査に使うものだけに決めておく
// set-cookie などは、Cloudflare のクッキーが入ることがあるので残さない
export const DIAGNOSTIC_HEADER_NAMES = [
  "cf-ray",
  "cf-mitigated",
  "server",
  "retry-after",
  "content-type",
  "date",
] as const;

export type BackendFailureLog = {
  timestamp: string;
  endpoint: string;
  status: number;
  vercelRegion: string | null;
  headers: Record<string, string>;
};

// 決めたヘッダーのうち、応答に含まれていたものだけを取り出す
export function pickDiagnosticHeaders(
  headers: Headers,
): Record<string, string> {
  const picked: Record<string, string> = {};

  for (const name of DIAGNOSTIC_HEADER_NAMES) {
    const value = headers.get(name);

    if (value !== null) {
      picked[name] = value;
    }
  }

  return picked;
}

// ログに残す内容を組み立てる（テストしやすいよう、時刻と地域は外から渡せる）
// endpoint はパスだけを渡す（サーバーのアドレスは残さない）
export function buildBackendFailureLog(
  endpoint: string,
  response: Response,
  now: Date = new Date(),
  vercelRegion: string | null = process.env.VERCEL_REGION ?? null,
): BackendFailureLog {
  return {
    timestamp: now.toISOString(),
    endpoint,
    status: response.status,
    vercelRegion,
    headers: pickDiagnosticHeaders(response.headers),
  };
}

// Vercel の Logs で探しやすいよう、決まった文のあとに JSON を1行で出す
export function logBackendFailure(endpoint: string, response: Response): void {
  console.error(
    "Express APIの呼び出しに失敗しました",
    JSON.stringify(buildBackendFailureLog(endpoint, response)),
  );
}
