const API_ROOTS = {
  sandbox: "https://api-m.sandbox.paypal.com",
  live: "https://api-m.paypal.com",
} as const;

export type PayPalEnvironment = keyof typeof API_ROOTS;

const PAYPAL_MERCHANT_ELIGIBILITY_CONFIRMED = false;

export function paypalConfig() {
  if (!PAYPAL_MERCHANT_ELIGIBILITY_CONFIRMED) {
    throw new Error("PayPal is disabled because its current policy does not permit this Jamaica-based adult wellness catalog without explicit written exception.");
  }
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  const environment = (process.env.PAYPAL_ENVIRONMENT ?? "sandbox").trim() as PayPalEnvironment;
  const currency = (process.env.PAYPAL_CURRENCY ?? "JMD").trim().toUpperCase();
  if (!clientId || !clientSecret) throw new Error("PayPal is not configured.");
  if (!(environment in API_ROOTS)) throw new Error("PAYPAL_ENVIRONMENT must be sandbox or live.");
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("PAYPAL_CURRENCY must be a three-letter currency code.");
  if (currency !== "JMD") throw new Error("The product catalog is priced in JMD. Set PAYPAL_CURRENCY=JMD to prevent charging a mismatched currency.");
  return { clientId, clientSecret, environment, currency, api: API_ROOTS[environment] };
}

export async function paypalRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const config = paypalConfig();
  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const auth = await fetch(`${config.api}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!auth.ok) throw new Error("PayPal authentication failed.");
  const { access_token: accessToken } = await auth.json() as { access_token: string };
  const response = await fetch(`${config.api}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("PayPal API error", response.status, JSON.stringify(body).slice(0, 1000));
    throw new Error("PayPal could not process the request. Please retry or choose another payment method.");
  }
  return body as T;
}

export function paypalAmount(amount: number, currency: string) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("Invalid payment amount.");
  const zeroDecimal = new Set(["JPY", "KRW", "HUF", "TWD"]);
  return amount.toFixed(zeroDecimal.has(currency) ? 0 : 2);
}
