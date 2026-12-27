import assert from "node:assert/strict";
import type { CheckoutSession } from "@antelopejs/interface-payment";

import { SessionOnce } from "../implementations/payment/session-replays";
import { key } from "./support";

const REMEMBERED_SESSIONS = 10_000;
const PAST_LIFETIME_MS = 25 * 60 * 60 * 1000;

describe("[checkout-com] remembered checkout sessions", () => {
  const { now } = Date;

  afterEach(() => {
    Date.now = now;
  });

  it("keeps a key renewed after its page expired ahead of older keys, when full", async () => {
    let created = 0;
    const open = (idempotencyKey: string): Promise<CheckoutSession> =>
      SessionOnce("eviction", idempotencyKey, async () => {
        created += 1;
        return {
          id: `hpp_${created}`,
          redirectUrl: "https://pay.invalid",
          status: "pending",
        };
      });
    const renewedKey = key();
    await open(renewedKey);
    for (let index = 1; index < REMEMBERED_SESSIONS; index += 1) {
      await open(key());
    }

    const later = now() + PAST_LIFETIME_MS;
    Date.now = () => later;
    const renewed = await open(renewedKey);
    await open(key());

    assert.equal((await open(renewedKey)).id, renewed.id);
  });
});
