export type Envelope<T> = {
  ok: boolean;
  data?: T;
  error?: { code?: string; message?: string; hint?: string };
  metadata?: Record<string, unknown>;
};

export class InfraiError extends Error {
  status: number;
  code: string;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "InfraiError";
    this.code = code;
    this.status = status;
  }
}

export class InfraiClient {
  private key: string;
  private baseUrl = "https://api.infrai.cc";

  constructor(key: string) {
    this.key = key;
  }

  async request<T>(method: string, path: string, body?: unknown, query?: Record<string, string>, extraHeaders?: Record<string, string>): Promise<T> {
    const url = new URL(`${this.baseUrl}${path}`);
    for (const [name, value] of Object.entries(query ?? {})) url.searchParams.set(name, value);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json", ...extraHeaders },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const envelope = await response.json() as Envelope<T>;
      if (!envelope.ok) {
        const error = envelope.error ?? {};
        if (response.status === 429 && attempt < 3) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? retryAfter * 1000 : 250 * 2 ** attempt;
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new InfraiError(error.code ?? "REQUEST_REJECTED", error.message ?? error.hint ?? "Request rejected", response.status);
      }
      if (response.status >= 500 && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
        continue;
      }
      return envelope.data as T;
    }
    throw new Error("Request did not complete");
  }

  async isFeatureEnabled(key: string, userId: string): Promise<boolean> {
    return this.request<boolean>("GET", `/v1/flags/is_enabled/${encodeURIComponent(key)}`, undefined, { user_id: userId });
  }

  async featureValue(key: string, userId: string): Promise<unknown> {
    return this.request<unknown>("GET", `/v1/flags/get_value/${encodeURIComponent(key)}`, undefined, { user_id: userId });
  }

  async toggleFeature(key: string): Promise<unknown> {
    return this.request("POST", `/v1/flags/toggle/${encodeURIComponent(key)}`);
  }

  async scheduleRollout(cronExpr: string, taskUrl: string): Promise<{ job_id: string }> {
    return this.request("POST", "/v1/cron/create", { cron_expr: cronExpr, task: taskUrl }, undefined, { "Idempotency-Key": `${cronExpr}:${taskUrl}` });
  }
}
