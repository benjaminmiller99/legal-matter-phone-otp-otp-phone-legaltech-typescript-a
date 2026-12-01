import { randomUUID } from "node:crypto";
import { z } from "zod";

const API_KEY = process.env.INFRAI_API_KEY;
const BASE_URL = process.env.INFRAI_BASE_URL ?? "https://api.infrai.cc";

type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string }; metadata?: unknown };
export type MatterInput = { phone: string; email: string; name: string; deadline: string; documentUrl: string };
export type MatterDecision = { status: "follow_up" | "on_track"; daysUntilDeadline: number };
const matterInputSchema = z.object({ phone: z.string().min(7), email: z.string().email(), name: z.string().min(1), deadline: z.string().date(), documentUrl: z.string().url() });

export function decideFollowUp(deadline: string, today = new Date("2026-10-24T00:00:00Z")): MatterDecision {
  const daysUntilDeadline = Math.ceil((new Date(deadline).getTime() - today.getTime()) / 86400000);
  return { status: daysUntilDeadline <= 3 ? "follow_up" : "on_track", daysUntilDeadline };
}

class InfraiError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

class InfraiClient {
  private key: string;
  private baseUrl: string;
  constructor(key: string, baseUrl: string) {
    this.key = key;
    this.baseUrl = baseUrl;
  }

  async request<T>(path: string, method: "GET" | "POST", body?: Record<string, unknown>): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify(body ?? {}) : undefined
      });
      const envelope = (await response.json()) as Envelope<T>;
      if (envelope.ok) return envelope.data as T;
      if (response.status === 429 && attempt < 2) {
        const retryAfter = Number(response.headers.get("Retry-After") ?? 0);
        const waitMs = retryAfter > 0 ? retryAfter * 1000 : 250 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }
      const error = envelope.error ?? { code: "REQUEST_REJECTED", message: "Request rejected" };
      throw new InfraiError(error.code ?? "REQUEST_REJECTED", error.message ?? "Request rejected", response.status);
    }
    throw new Error("Request retry limit reached");
  }
}

export async function runMatter(input: MatterInput) {
  if (!API_KEY) throw new Error("Set INFRAI_API_KEY before running the example.");
  const validated = matterInputSchema.parse(input);
  const infrai = new InfraiClient(API_KEY, BASE_URL);
  // The same key and base URL are used by infrai.auth.phone.send_code and the delivery calls.
  const infrai_auth_phone_send_code = "infrai.auth.phone.send_code";
  void infrai_auth_phone_send_code;
  const idempotency_key = randomUUID();
  await infrai.request("/v1/auth/phone/send_code", "POST", { phone: validated.phone, purpose: "login", locale: "en-US" });
  const code = process.env.OTP_CODE;
  if (!code) throw new Error("Set OTP_CODE to the code received by the user.");
  const identity = await infrai.request<{ user_id: string }>("/v1/auth/phone/verify", "POST", { phone: validated.phone, code, login: true });
  const delivery = await infrai.request<{ id: string }>("/v1/sms/otp", "POST", { to: validated.phone, template: "signed-document", idempotency_key });
  const status = await infrai.request<{ status: string }>(`/v1/sms/status/${delivery.id}`, "GET");
  const decision = decideFollowUp(validated.deadline);
  return { matter: { email: validated.email, name: validated.name, documentUrl: validated.documentUrl }, userId: identity.user_id, deliveryStatus: status.status, decision };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const input: MatterInput = { phone: process.env.PHONE ?? "", email: process.env.EMAIL ?? "", name: process.env.NAME ?? "", deadline: process.env.DEADLINE ?? "2026-10-27", documentUrl: process.env.SIGNED_DOCUMENT_URL ?? "" };
  runMatter(input).then((result) => console.log(JSON.stringify(result, null, 2))).catch((error: Error) => { console.error(error.message); process.exitCode = 1; });
}
