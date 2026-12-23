import nodemailer from "nodemailer";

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
const DEFAULT_EMAIL_FROM = "FeastNow <no-reply@feastnow.app>";

function otpMessage(otp: string) {
  return {
    subject: "Your FeastNow verification code",
    text: `Your FeastNow verification code is ${otp}. It expires in 10 minutes.`,
    html: `<p>Your FeastNow verification code is <strong>${otp}</strong>.</p><p>It expires in 10 minutes.</p>`,
  };
}

export function createConfiguredOtpEmailSender(env: NodeJS.ProcessEnv): OtpEmailSender | null {
  const smtpLogin = env.BREVO_SMTP_LOGIN?.trim();
  const smtpKey = env.BREVO_SMTP_KEY?.trim();
  const emailFrom = env.EMAIL_FROM?.trim();
  if (smtpLogin || smtpKey) {
    return smtpLogin && smtpKey && emailFrom
      ? createBrevoSmtpOtpEmailSender(smtpLogin, smtpKey, emailFrom)
      : null;
  }

  const apiKey = env.BREVO_API_KEY?.trim();
  return apiKey ? createBrevoOtpEmailSender(apiKey, emailFrom || DEFAULT_EMAIL_FROM) : null;
}

function createBrevoSmtpOtpEmailSender(login: string, key: string, emailFrom: string): OtpEmailSender {
  const sender = parseSender(emailFrom);
  return {
    async send(to, otp) {
      const transport = nodemailer.createTransport({
        host: "smtp-relay.brevo.com",
        port: 587,
        secure: false,
        requireTLS: true,
        auth: { user: login, pass: key },
        connectionTimeout: 8_000,
        greetingTimeout: 8_000,
        socketTimeout: 10_000,
      });

      const delivery = await transport.sendMail({
        from: { name: sender.name, address: sender.email },
        to: [{ address: to, name: "" }],
        ...otpMessage(otp),
      }).catch((error: unknown) => {
        const failure = error as { code?: unknown; responseCode?: unknown } | null;
        const status = typeof failure?.responseCode === "number" ? failure.responseCode : undefined;
        const reason = failure?.code === "EAUTH" ? "authorization_failed" : "provider_rejected";
        throw new OtpEmailDeliveryError(reason, status);
      });

      if (!delivery.accepted.length) {
        throw new OtpEmailDeliveryError("provider_rejected");
      }
    },
  };
}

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
      const { subject, text, html } = otpMessage(otp);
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
          subject,
          textContent: text,
          htmlContent: html,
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
