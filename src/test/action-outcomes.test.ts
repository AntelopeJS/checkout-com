import assert from "node:assert/strict";
import {
  CancelPayment,
  CapturePayment,
  GetPayment,
  InvalidPaymentStateError,
} from "@antelopejs/interface-payment";

import { Charge, RequireStandIn, SUITE_TIMEOUT, key } from "./support";

/** Runs `call` while every action posted to `requested` takes effect as `applied`. */
async function whileApplying<T>(
  requested: string,
  applied: string,
  call: () => Promise<T>,
): Promise<T> {
  const { fetch: realFetch } = globalThis;
  globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : input.toString();
    return realFetch(url.replace(requested, applied), init);
  };
  try {
    return await call();
  } finally {
    globalThis.fetch = realFetch;
  }
}

describe("[checkout-com] an accepted action that another one overtook", function () {
  this.timeout(SUITE_TIMEOUT);

  it("does not report a captured payment as cancelled", async function () {
    RequireStandIn(this);
    const payment = await Charge(this, { authorizeOnly: true });
    await assert.rejects(
      () =>
        whileApplying("/voids", "/captures", () =>
          CancelPayment(payment.id, key()),
        ),
      InvalidPaymentStateError,
    );
    assert.equal((await GetPayment(payment.id)).status, "succeeded");
  });

  it("does not report a voided payment as captured", async function () {
    RequireStandIn(this);
    const payment = await Charge(this, { authorizeOnly: true });
    await assert.rejects(
      () =>
        whileApplying("/captures", "/voids", () =>
          CapturePayment(payment.id, key()),
        ),
      InvalidPaymentStateError,
    );
    assert.equal((await GetPayment(payment.id)).status, "canceled");
  });
});
