import { createHmac } from "node:crypto";

function envValue(name: string): string | undefined {
  const raw = process.env[name];
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function envBool(name: string): boolean {
  return envValue(name)?.toLowerCase() === "true";
}

export function fygaroConfig() {
  const approved = envBool("FYGARO_MERCHANT_APPROVED");
  const enabled = envBool("FYGARO_ENABLED");
  const keyId = envValue("FYGARO_KEY_ID");
  const secret = envValue("FYGARO_SECRET_KEY");
  const buttonUrl = envValue("FYGARO_PAYMENT_BUTTON_URL");
  const currency = (envValue("FYGARO_CURRENCY") ?? "JMD").toUpperCase();
  const rawMode = (envValue("FYGARO_MODE") ?? "sandbox").toLowerCase();
  const mode = rawMode === "production" || rawMode === "prod" ? "live" : rawMode;

  if (!approved || !enabled) throw new Error("Fygaro is disabled until the merchant, adult wellness catalog, customer markets, and payment configuration receive written approval.");
  if (!keyId || !secret || !buttonUrl) throw new Error("Fygaro credentials and payment button URL are required.");
  if (!/^https:\/\//i.test(buttonUrl)) throw new Error("FYGARO_PAYMENT_BUTTON_URL must use HTTPS.");
  if (currency !== "JMD") throw new Error("The product catalog is priced in JMD; currency conversion is not configured.");
  if (mode !== "sandbox" && mode !== "live") throw new Error("FYGARO_MODE must be sandbox or live.");
  if (mode === "live" && !approved) throw new Error("Live Fygaro payments require merchant approval.");
  return { keyId, secret, buttonUrl, currency, mode };
}

function base64Url(value: string) {
  return Buffer.from(value).toString("base64url");
}

export function createFygaroCheckoutUrl(input: {
  amount: number;
  currency: string;
  reference: string;
  customerName: string;
  customerEmail: string;
}) {
  const config = fygaroConfig();
  if (input.currency !== config.currency || !Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error("Invalid Fygaro amount or currency.");
  }
  const names = input.customerName.trim().split(/\s+/);
  const payload = {
    amount: input.amount.toFixed(2),
    currency: config.currency,
    custom_reference: input.reference,
    firstname: names[0],
    lastname: names.slice(1).join(" ") || names[0],
    email: input.customerEmail,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 20 * 60,
  };
  const header = { alg: "HS256", typ: "JWT", kid: config.keyId };
  const signingInput = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(payload))}`;
  const signature = createHmac("sha256", config.secret).update(signingInput).digest("base64url");
  const url = new URL(config.buttonUrl);
  url.searchParams.set("jwt", `${signingInput}.${signature}`);
  return url.toString();
}
