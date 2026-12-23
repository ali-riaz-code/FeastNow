type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
  }
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

export interface OtpEmailSender {
  send(to: string, otp: string): Promise<void>;
}

type DeliveryFailure = "not_configured" | "sender_ip_not_authorized" | "authorization_failed" | "provider_rejected";

export class OtpEmailDeliveryError extends Error {
  constructor(readonly reason: DeliveryFailure, readonly status?: number) {
    super(reason);
    this.name = "OtpEmailDeliveryError";
  }
}

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";

/** Parses 'Name <email@x>' or a bare 'email@x' into Brevo's sender shape. */
export function parseSender(emailFrom: string): { name: string; email: string } {
  const match = emailFrom.match(/^\s*(.*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/);
  if (match) return { name: match[1] || "FeastNow", email: match[2] };
  return { name: "FeastNow", email: emailFrom.trim() };
}

export function createBrevoOtpEmailSender(
  apiKey: string,
  emailFrom: string,
  fetchFn: FetchLike = fetch
): OtpEmailSender {
  const sender = parseSender(emailFrom);
  return {
    async send(to, otp) {
      const res = await fetchFn(BREVO_SEND_URL, {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: {
          "api-key": apiKey,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          sender,
          to: [{ email: to }],
          subject: "Your FeastNow verification code",
          textContent: `Your FeastNow verification code is ${otp}. It expires in 10 minutes.`,
          htmlContent: `<p>Your FeastNow verification code is <strong>${otp}</strong>.</p><p>It expires in 10 minutes.</p>`,
        }),
      });
      if (!res.ok) {
        const isAuthorizationError = res.status === 401 || res.status === 403;
        if (isAuthorizationError) {
          const detail = await res.text().catch(() => "");
          const reason = /\bip\b/i.test(detail) ? "sender_ip_not_authorized" : "authorization_failed";
          throw new OtpEmailDeliveryError(reason, res.status);
        }
        throw new OtpEmailDeliveryError("provider_rejected", res.status);
      }
    },
  };
}
