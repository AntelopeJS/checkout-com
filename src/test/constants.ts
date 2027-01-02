export const TEST_WEBHOOK_KEY =
  "cko-suite-signature-key-never-used-by-a-workflow";
export const SECONDARY_WEBHOOK_KEY = "cko-suite-secondary-signature-key";
export const SECONDARY_WEBHOOK_AUTHORIZATION =
  "cko-suite-secondary-authorization";
/** Example keys the package and its docs publish, by the account the suite gives each to. */
export const PUBLISHED_WEBHOOK_KEYS = {
  "default config": "your_webhook_signature_key",
  README: "the workflow webhook action's signature key",
  "workflow example": "<a key you generate>",
  "environment placeholder": "REPLACE_VIA_ENV",
  ellipsis: "…",
};
export const TEST_BILLING_COUNTRY = "FR";

/** Sandbox test cards, from developer-resources/testing/test-cards. */
export const TEST_CARDS = {
  /** Visa, 3DS frictionless "Authentication successful"; approves (10000). */
  approved: "4485040371536584",
  /** Visa response-code test card: 20051 Insufficient funds. */
  insufficientFunds: "4544249167673670",
  /** Visa debit, 3DS challenge "Authentication successful". */
  challenge: "4010061700000021",
} as const;

/**
 * Currencies with how many of Checkout.com's units make one minor unit of the
 * contract, from payments/accept-payments/format-the-amount-value: CLP in
 * hundredths of a peso, JPY whole, KWD in fils, EUR in cents.
 */
export const CURRENCY_SCALES = [
  ["CLP", 100],
  ["JPY", 1],
  ["KWD", 1],
  ["EUR", 1],
] as const;
