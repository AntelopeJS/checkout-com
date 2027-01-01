import assert from "node:assert/strict";
import {
  CapturePayment,
  CreateCheckoutSession,
  CreateCustomer,
  CreatePayment,
  GetPayment,
  GetRefund,
  PaymentError,
  RefundPayment,
} from "@antelopejs/interface-payment";

import { CURRENCY_SCALES, TEST_CARDS } from "./constants";
import type { JsonValue } from "./standin/wire";
import {
  CardToken,
  Charge,
  IsKind,
  RequireStandIn,
  SUITE_TIMEOUT,
  Settled,
  WaitFor,
  email,
  key,
  reference,
} from "./support";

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

describe("[checkout-com] amounts in Checkout.com's format for the currency", function () {
  this.timeout(SUITE_TIMEOUT);

  function lastSentAmount(
    context: Mocha.Context,
    path: string,
  ): JsonValue | undefined {
    const call = RequireStandIn(context)
      .calls.filter((each) => each.method === "POST" && each.path === path)
      .pop();
    assert.ok(call, `${path} must have been called`);
    return call.body.amount;
  }

  for (const [currency, scale] of CURRENCY_SCALES) {
    const amount = { value: 5000, currency };
    const sent = amount.value * scale;

    it(`sends ${currency} 5000 as ${sent} on a page, a payment, its capture and its refund, and reads it back as 5000`, async function () {
      RequireStandIn(this);
      await CreateCheckoutSession(
        {
          amount,
          reference: reference(),
          successUrl: "https://merchant.invalid/success",
          cancelUrl: "https://merchant.invalid/cancel",
        },
        key(),
      );
      assert.equal(lastSentAmount(this, "/hosted-payments"), sent);

      const customer = await CreateCustomer({ email: email() }, key());
      const challenged = await CreatePayment(
        {
          amount,
          reference: reference(),
          customer: customer.id,
          paymentMethod: await CardToken(this, TEST_CARDS.approved),
          savePaymentMethod: true,
          returnUrl: "https://merchant.invalid/return",
        },
        key(),
      );
      assert.equal(challenged.status, "requires_action");
      assert.deepEqual(challenged.amount, amount);

      const created = await CreatePayment(
        {
          amount,
          reference: reference(),
          paymentMethod: process.env.ANTELOPE_PAYMENT_TEST_METHOD,
          offSession: true,
          authorizeOnly: true,
        },
        key(),
      );
      assert.equal(lastSentAmount(this, "/payments"), sent);
      assert.deepEqual(created.amount, amount);

      await CapturePayment(created.id, key(), amount);
      assert.equal(
        lastSentAmount(this, `/payments/${created.id}/captures`),
        sent,
      );
      const captured = await Settled(created.id, "succeeded");
      assert.deepEqual(captured.amount, amount);
      assert.deepEqual(captured.amountCaptured, amount);

      const refund = await RefundPayment(
        { payment: created.id, amount },
        key(),
      );
      assert.equal(
        lastSentAmount(this, `/payments/${created.id}/refunds`),
        sent,
      );
      assert.deepEqual(refund.amount, amount);
      const settled = await WaitFor(
        () => GetRefund(refund.id),
        ({ status }) => status === "succeeded",
        `refund ${refund.id} succeeds`,
      );
      assert.deepEqual(settled.amount, amount);
      assert.deepEqual((await GetPayment(created.id)).amountRefunded, amount);
    });
  }
});
