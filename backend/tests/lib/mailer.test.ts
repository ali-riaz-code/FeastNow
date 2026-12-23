import { describe, it, expect, vi } from "vitest";
import { createBrevoOtpEmailSender, createConfiguredOtpEmailSender, parseSender } from "../../src/lib/mailer";

const { createTransport } = vi.hoisted(() => ({ createTransport: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport } }));

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";

describe("createBrevoOtpEmailSender", () => {
  it("sends the otp code, expiry, sender and recipient via the Brevo API", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, status: 201, text: async () => "" });
    const sender = createBrevoOtpEmailSender("k", "FeastNow <no-reply@feastnow.app>", fetchFn);

    await sender.send("customer@example.com", "482913");

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(BREVO_SEND_URL);
    expect(init.headers["api-key"]).toBe("k");

    const body = JSON.parse(init.body);
    expect(body.sender).toEqual({ name: "FeastNow", email: "no-reply@feastnow.app" });
    expect(body.to).toEqual([{ email: "customer@example.com" }]);
    expect(body.textContent).toContain("482913");
    expect(body.textContent).toContain("10 minutes");
    expect(body.htmlContent).toContain("<strong>482913</strong>");
  });

  it("throws when Brevo returns a non-ok response (so a failed send is never silent)", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => "unauthorized" });
    const sender = createBrevoOtpEmailSender("k", "from@x.com", fetchFn);

    await expect(sender.send("to@x.com", "123456")).rejects.toMatchObject({ reason: "authorization_failed", status: 401 });
  });
  it("classifies an IP block without including Brevo's raw response", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => '{"code":"unauthorized","message":"An unrecognized IP address made this request."}',
    });
    const sender = createBrevoOtpEmailSender("k", "from@x.com", fetchFn);
    await expect(sender.send("to@x.com", "123456")).rejects.toMatchObject({
      reason: "sender_ip_not_authorized",
      status: 401,
      message: "sender_ip_not_authorized",
    });
  });
});

describe("configured OTP email", () => {
  const smtpEnv = {
    BREVO_API_KEY: "existing-api-key",
    BREVO_SMTP_LOGIN: "test@smtp-brevo.com",
    BREVO_SMTP_KEY: "test-smtp-key",
    EMAIL_FROM: "FeastNow <no-reply@example.com>",
  };

  it("selects authenticated SMTP with required TLS and submits one OTP", async () => {
    const sendMail = vi.fn().mockResolvedValue({ accepted: ["customer@example.com"] });
    createTransport.mockReturnValueOnce({ sendMail });
    const sender = createConfiguredOtpEmailSender(smtpEnv)!;

    await sender.send("customer@example.com", "482913");

    expect(createTransport).toHaveBeenLastCalledWith(expect.objectContaining({
      host: "smtp-relay.brevo.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: "test@smtp-brevo.com", pass: "test-smtp-key" },
    }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: { name: "FeastNow", address: "no-reply@example.com" },
      to: [{ name: "", address: "customer@example.com" }],
      subject: "Your FeastNow verification code",
      text: expect.stringContaining("482913"),
      html: expect.stringContaining("<strong>482913</strong>"),
    }));
  });

  it.each(["BREVO_SMTP_LOGIN", "BREVO_SMTP_KEY", "EMAIL_FROM"])(
    "rejects incomplete SMTP configuration missing %s even with an API key",
    (name) => {
      expect(createConfiguredOtpEmailSender({ ...smtpEnv, [name]: "" })).toBeNull();
    }
  );

  it("still supports existing API-only configuration", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 201 });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const sender = createConfiguredOtpEmailSender({ BREVO_API_KEY: "existing-api-key" })!;
      await sender.send("customer@example.com", "482913");
      expect(fetchMock).toHaveBeenCalledWith(BREVO_SEND_URL, expect.objectContaining({
        headers: expect.objectContaining({ "api-key": "existing-api-key" }),
      }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("reports SMTP authentication failures without provider text or an API retry", async () => {
    const sendMail = vi.fn().mockRejectedValue({
      code: "EAUTH",
      responseCode: 535,
      message: "Sensitive provider response",
    });
    createTransport.mockReturnValueOnce({ sendMail });
    const sender = createConfiguredOtpEmailSender(smtpEnv)!;

    await expect(sender.send("customer@example.com", "482913")).rejects.toMatchObject({
      reason: "authorization_failed",
      status: 535,
      message: "authorization_failed",
    });
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it("fails if SMTP accepts no recipients", async () => {
    createTransport.mockReturnValueOnce({ sendMail: vi.fn().mockResolvedValue({ accepted: [] }) });
    const sender = createConfiguredOtpEmailSender(smtpEnv)!;

    await expect(sender.send("customer@example.com", "482913")).rejects.toMatchObject({
      reason: "provider_rejected",
    });
  });
});

describe("parseSender", () => {
  it("parses a bare email address", () => {
    expect(parseSender("no-reply@feastnow.app")).toEqual({ name: "FeastNow", email: "no-reply@feastnow.app" });
  });

  it("parses a 'Name <email>' sender", () => {
    expect(parseSender("FeastNow <no-reply@feastnow.app>")).toEqual({ name: "FeastNow", email: "no-reply@feastnow.app" });
  });
});
