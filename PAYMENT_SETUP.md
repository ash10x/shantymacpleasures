# Payment gateway status and setup

## Current status

Fygaro checkout is implemented but disabled. The store sells adult wellness products from Jamaica, and there is no written approval in the project confirming that Fygaro and its acquiring bank accept this merchant, these products, and all intended customer markets. Do not set the approval and enable flags until Fygaro confirms eligibility in writing and provides the required account configuration.

The existing checkout has no configured shipping or tax calculation. The signed payment amount is the trusted product subtotal less a validated coupon, matching the existing order workflow. Establish and implement any applicable shipping and tax charges before enabling transactions if they are required for the store's destinations.

PayPal is hard-disabled in the server configuration and checkout. PayPal's current policy says certain sexually oriented physical goods are allowed only for U.S. transactions and disallows those goods outside the U.S. Since the merchant operates in Jamaica, enabling PayPal for this catalog would conflict with that restriction. Jamaica's general PayPal receiving support does not change the product rule. A different conclusion requires an explicit written PayPal policy exception applicable to this merchant and catalog.

## Fygaro requirements

Fygaro Links JWT integration requires a Pro plan (or above), an enabled variable amount payment link, an API key ID and secret, and an HTTPS webhook URL. Fygaro's integration documentation specifies HS256 JWTs with `kid`, `amount`, `currency`, `custom_reference`, customer fields, and expiry. This catalog is priced in whole JMD and this implementation rejects any other currency; no silent currency conversion is performed.

Set these deployment secrets only after eligibility is confirmed:

| Variable | Purpose |
| --- | --- |
| `FYGARO_ENABLED` | Must remain `false` until approval and setup are complete. |
| `FYGARO_MERCHANT_APPROVED` | Explicit operator gate; only set to `true` after written Fygaro/acquirer approval for the merchant, products, and customer markets. |
| `FYGARO_KEY_ID` | Key identifier used as the JWT `kid` and checked against the webhook key ID. |
| `FYGARO_SECRET_KEY` | Server-only secret for HS256 payment JWT signing. |
| `FYGARO_PAYMENT_BUTTON_URL` | HTTPS URL of the Fygaro variable amount payment button. |
| `FYGARO_CURRENCY` | Must be `JMD` for the current catalog. |
| `FYGARO_MODE` | `sandbox` or `live`; use a Fygaro sandbox/test link and credentials for test transactions. |
| `FYGARO_WEBHOOK_SECRET` | Shared key used to verify Fygaro hook signatures; may fall back to the API secret if Fygaro configures the same key. |
| `FYGARO_WEBHOOK_KEY_ID` | Optional key ID for the credential selected as the hook signing key; defaults to `FYGARO_KEY_ID`. |
| `ADMIN_EMAIL` | Optional address to receive verified-payment order notifications. |

Before enabling, configure Fygaro's payment button Hook to `https://<host>/api/webhooks/fygaro` and set its Return URL to `https://<host>/checkout/fygaro-return`. Make sure the Hook uses the credential whose ID matches `FYGARO_KEY_ID`. The success page is informational only: it displays Paid only after the signed webhook has been verified and the order was finalized in the database.

After written approval and account verification:

1. Apply the database additions with `npm run db:migrate`.
2. Configure the environment values in the deployment secret store, first using the Fygaro test environment.
3. Confirm the payment button uses a variable amount, enables JMD for this merchant, and has the Hook and Return URLs above.
4. Set both gate flags to `true` only for the approved test account. Run the payment lifecycle against Fygaro's supported test configuration, including invalid signature, mismatched amount/currency, duplicate notification, replayed notification, decline/cancel, and inventory checks.
5. Use production credentials and set `FYGARO_MODE=live` only after all test cases pass and Fygaro confirms live processing eligibility for the catalog and markets.

The `FYGARO_MODE` value does not switch the hosted link by itself: configure the sandbox or live button URL and matching key pair provided by Fygaro. The merchant must confirm whether Fygaro offers a supported sandbox link/configuration and get test credentials from its dashboard/support; no credentials or merchant account access are present in this workspace, so live or sandbox transactions cannot be exercised here. Fygaro's Hook documentation describes successful-payment notifications; no decline/cancellation event is documented there, so those attempts remain pending and never become paid. Customers can retry from checkout using the same idempotency key during their session. Fygaro's documentation says to contact support for refund capabilities; this project does not expose a simulated refund action. Request the supported merchant refund procedure before promising admin-initiated refunds.

Fygaro's terms make the merchant responsible for compliance with local and customer-market laws, and describe payment processing as being performed by third-party partners/acquiring banks. They also reference restrictions for some business/health services. Those public materials do not establish eligibility for this adult wellness catalog or confirm the merchant's Jamaica account, so get written approval from Fygaro and the actual acquiring bank before enabling either sandbox or live checkout.

## PayPal restriction references

- [PayPal policy for sexually oriented goods and services](https://www.paypal.com/us/cshelp/article/what-is-paypal%E2%80%99s-policy-on-transactions-that-involve-sexually-oriented-goods-and-services-help384)
- [PayPal supported countries and features](https://developer.paypal.com/payouts/supported-features)

## Fygaro documentation

- [Fygaro Links API and JWT integration](https://help.fygaro.com/en-us/article/fygaro-links-integration-api-h78p9y/)
- [Fygaro Payment Button Hook and signature validation](https://help.fygaro.com/en-us/article/payment-button-hook-1wkui1k/)
- [Fygaro terms and conditions](https://www.fygaro.com/en/w/terms/)
