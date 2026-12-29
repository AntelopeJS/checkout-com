import type { SimCard } from "./state";

/**
 * How the sandbox treats a card, from Checkout.com's test-card pages
 * (developer-resources/testing/test-cards, fetched 2026-10-02).
 */
export interface CardBehaviour {
  responseCode: string;
  responseSummary: string;
  threeDs: "challenge" | "frictionless";
}

const APPROVED = "10000";
const APPROVED_SUMMARY = "Approved";
const INSUFFICIENT_FUNDS = "20051";

const approved = (threeDs: CardBehaviour["threeDs"]): CardBehaviour => ({
  responseCode: APPROVED,
  responseSummary: APPROVED_SUMMARY,
  threeDs,
});

const declined = (responseCode: string, responseSummary: string) => ({
  responseCode,
  responseSummary,
  threeDs: "frictionless" as const,
});

/** "Default cards", "Response code tests" and "3DS test cards". */
const BEHAVIOUR_BY_NUMBER = new Map<string, CardBehaviour>([
  ["4485040371536584", approved("frictionless")],
  ["4010061700000021", approved("challenge")],
  ["4544249167673670", declined(INSUFFICIENT_FUNDS, "Insufficient Funds")],
]);

/** What an authorization on `card` answers. */
export function CardOutcome(card: SimCard): CardBehaviour {
  return BEHAVIOUR_BY_NUMBER.get(card.number) ?? approved("frictionless");
}
