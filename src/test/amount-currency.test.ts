import assert from "node:assert/strict";
import {
  CapturePayment,
  GetPayment,
  PaymentError,
  RefundPayment,
} from "@antelopejs/interface-payment";

import { Charge, IsKind, SUITE_TIMEOUT, Settled, key } from "./support";

const DOLLARS = { value: 700, currency: "USD" };

function isCurrencyMismatch(cause: unknown): boolean {
  return (
    IsKind(cause, PaymentError) && cause.providerCode === "currency_mismatch"
  );
}

describe("[checkout-com] an amount in another currency than the payment's", function () {
  this.timeout(SUITE_TIMEOUT);

  it("captures nothing", async function () {
    const payment = await Charge(this, { authorizeOnly: true });
    await assert.rejects(
      () => CapturePayment(payment.id, key(), DOLLARS),
      isCurrencyMismatch,
    );
    assert.equal((await GetPayment(payment.id)).status, "authorized");
  });

  it("refunds nothing", async function () {
    const payment = await Settled((await Charge(this)).id, "succeeded");
    await assert.rejects(
      () => RefundPayment({ payment: payment.id, amount: DOLLARS }, key()),
      isCurrencyMismatch,
    );
    assert.equal((await GetPayment(payment.id)).amountRefunded.value, 0);
  });
});
