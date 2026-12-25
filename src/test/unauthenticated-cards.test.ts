import assert from "node:assert/strict";
import {
  CreateCustomer,
  CreatePayment,
  CustomerNotFoundError,
  GetPayment,
  ListPaymentMethods,
} from "@antelopejs/interface-payment";

import { isObject } from "./raw";
import { MintInstrument } from "./mint";
import { CurrentStandIn } from "./standin";
import { TEST_CARDS } from "./constants";
import {
  CardToken,
  IsKind,
  PassAuthentication,
  RequireStandIn,
  SUITE_TIMEOUT,
  Settled,
  SuiteTarget,
  email,
  key,
  reference,
} from "./support";

const CHARGE = { value: 2500, currency: "EUR" };
const RETURN_URL = "https://merchant.invalid/return";

describe("[checkout-com] cards the payer never authenticated", function () {
  this.timeout(SUITE_TIMEOUT);

  it("lists no card for a saving payment still waiting for its payer", async function () {
    const customer = await CreateCustomer({ email: email() }, key());
    const saving = await CreatePayment(
      {
        amount: CHARGE,
        reference: reference(),
        paymentMethod: await CardToken(this, TEST_CARDS.approved),
        customer: customer.id,
        savePaymentMethod: true,
        returnUrl: RETURN_URL,
      },
      key(),
    );
    assert.equal(saving.status, "requires_action");
    assert.equal(
      saving.customer,
      customer.id,
      "the payment names its customer",
    );
    const read = await GetPayment(saving.id);
    assert.equal(read.customer, customer.id, "a read names it too");
    assert.deepEqual(
      await ListPaymentMethods(customer.id),
      [],
      "a card the payer has not authenticated is not the customer's",
    );
  });

  it("refuses an off-session charge for a customer of a card that customer does not have", async function () {
    const target = SuiteTarget();
    if (!target.publicKey) this.skip();
    const instrument = await MintInstrument(target, TEST_CARDS.approved);
    const customer = await CreateCustomer({ email: email() }, key());
    await assert.rejects(
      () =>
        CreatePayment(
          {
            amount: CHARGE,
            reference: reference(),
            customer: customer.id,
            paymentMethod: instrument,
            offSession: true,
          },
          key(),
        ),
      CustomerNotFoundError,
    );
  });
});

describe("[checkout-com] the customer of a saving payment", function () {
  this.timeout(SUITE_TIMEOUT);

  it("refuses a saving payment for a customer that does not exist, before any charge", async function () {
    const absent = `cus_${"a".repeat(26)}`;
    const paymentReference = reference();
    const token = await CardToken(this, TEST_CARDS.approved);
    await assert.rejects(
      () =>
        CreatePayment(
          {
            amount: CHARGE,
            reference: paymentReference,
            paymentMethod: token,
            customer: absent,
            savePaymentMethod: true,
            returnUrl: RETURN_URL,
          },
          key(),
        ),
      CustomerNotFoundError,
    );
    const standIn = CurrentStandIn();
    if (!standIn) return;
    assert.equal(
      standIn.calls.filter(
        (call) =>
          call.path === "/payments" && call.body.reference === paymentReference,
      ).length,
      0,
      "no payment was sent",
    );
  });

  it("refuses a saving payment for a customer id that is not one, before any charge", async function () {
    const real = await CreateCustomer({ email: email() }, key());
    for (const disguised of [
      `cus_${"z".repeat(26)}/../${real.id}`,
      `${real.id}?x`,
      `${real.id}#x`,
      real.email ?? "",
    ]) {
      const token = await CardToken(this, TEST_CARDS.approved);
      await assert.rejects(
        () =>
          CreatePayment(
            {
              amount: CHARGE,
              reference: reference(),
              paymentMethod: token,
              customer: disguised,
              savePaymentMethod: true,
              returnUrl: RETURN_URL,
            },
            key(),
          ),
        CustomerNotFoundError,
        disguised,
      );
    }
  });
});

async function newCustomer(): Promise<string> {
  return (await CreateCustomer({ email: email() }, key())).id;
}

function mint(context: Mocha.Context, customer?: string): Promise<string> {
  const target = SuiteTarget();
  if (!target.publicKey) context.skip();
  return MintInstrument(target, TEST_CARDS.approved, customer);
}

function saving(paymentMethod: string, customer: string) {
  return {
    amount: CHARGE,
    reference: reference(),
    paymentMethod,
    customer,
    savePaymentMethod: true,
    returnUrl: RETURN_URL,
  };
}

async function cardsOf(customer: string): Promise<string[]> {
  return (await ListPaymentMethods(customer)).map(({ id }) => id);
}

describe("[checkout-com] a stored card and the customer of the request", function () {
  this.timeout(SUITE_TIMEOUT);

  for (const [kind, options] of [
    ["an on-session", { returnUrl: RETURN_URL }],
    ["a saving", { returnUrl: RETURN_URL, savePaymentMethod: true }],
    ["an off-session", { offSession: true }],
  ] as const) {
    it(`refuses ${kind} payment of a card another customer has, before any charge`, async function () {
      const owner = await newCustomer();
      const instrument = await mint(this, owner);
      const request = {
        amount: CHARGE,
        reference: reference(),
        paymentMethod: instrument,
        customer: await newCustomer(),
        ...options,
      };
      await assert.rejects(
        () => CreatePayment(request, key()),
        (cause: unknown) =>
          IsKind(cause, CustomerNotFoundError) &&
          cause.message === `No such payment method: ${instrument}`,
      );
      assert.deepEqual(await cardsOf(owner), [instrument]);
      const sent = (CurrentStandIn()?.calls ?? []).filter(
        ({ body }) => body.reference === request.reference,
      );
      assert.equal(sent.length, 0, "no payment was sent");
    });
  }

  it("refuses an on-session payment for a customer of a card nobody has", async function () {
    const paymentMethod = await mint(this);
    const customer = await newCustomer();
    await assert.rejects(
      () =>
        CreatePayment(
          {
            amount: CHARGE,
            reference: reference(),
            paymentMethod,
            customer,
            returnUrl: RETURN_URL,
          },
          key(),
        ),
      CustomerNotFoundError,
    );
  });

  it("charges the customer's own card on-session", async function () {
    const customer = await newCustomer();
    const paymentMethod = await mint(this, customer);
    const payment = await CreatePayment(
      {
        amount: CHARGE,
        reference: reference(),
        paymentMethod,
        customer,
        returnUrl: RETURN_URL,
      },
      key(),
    );
    assert.equal(payment.paymentMethod, paymentMethod);
    assert.equal(payment.customer, customer);
    await Settled(payment.id, "succeeded");
  });

  it("charges a stored card for a request that names no customer", async function () {
    const paymentMethod = await mint(this, await newCustomer());
    const payment = await CreatePayment(
      {
        amount: CHARGE,
        reference: reference(),
        paymentMethod,
        offSession: true,
      },
      key(),
    );
    assert.equal(payment.paymentMethod, paymentMethod);
    await Settled(payment.id, "succeeded");
  });

  it("names the card when a saving payment is given one that does not exist", async function () {
    const absent = `src_${"a".repeat(26)}`;
    const customer = await newCustomer();
    await assert.rejects(
      () => CreatePayment(saving(absent, customer), key()),
      (cause: unknown) =>
        IsKind(cause, CustomerNotFoundError) &&
        cause.message === `No such payment method: ${absent}`,
    );
  });
});

describe("[checkout-com] saving a stored card", function () {
  this.timeout(SUITE_TIMEOUT);

  it("saves a card nobody has for the customer, and again once it is theirs", async function () {
    const paymentMethod = await mint(this);
    const customer = await newCustomer();
    for (const attempt of ["first", "second"]) {
      const payment = await CreatePayment(
        saving(paymentMethod, customer),
        key(),
      );
      await PassAuthentication(this, payment);
      assert.deepEqual(await cardsOf(customer), [paymentMethod], attempt);
    }
  });

  it("leaves a card with the first of two customers saving it", async function () {
    const standIn = RequireStandIn(this);
    const paymentMethod = await mint(this);
    const [first, second] = [await newCustomer(), await newCustomer()];
    const payments = [
      await CreatePayment(saving(paymentMethod, first), key()),
      await CreatePayment(saving(paymentMethod, second), key()),
    ];
    for (const payment of payments) await PassAuthentication(this, payment);
    assert.deepEqual(await cardsOf(first), [paymentMethod]);
    assert.deepEqual(await cardsOf(second), []);
    const links = standIn.calls.filter(
      ({ method, path }) =>
        method === "PATCH" && path === `/instruments/${paymentMethod}`,
    );
    assert.deepEqual(
      links.map(({ body }) => body.customer),
      [{ id: first }],
      "the second save asked for no link",
    );
  });

  it("saves no card while its payment waits for the payer, even when the payment names it", async function () {
    RequireStandIn(this);
    const paymentMethod = await mint(this);
    const customer = await newCustomer();
    const { fetch: realFetch } = globalThis;
    globalThis.fetch = async (input, init) => {
      const answer = await realFetch(input, init);
      const url = input instanceof Request ? input.url : input.toString();
      if (!url.includes("/payments")) return answer;
      const body: unknown = await answer.json();
      const named =
        isObject(body) && "status" in body && body.status === "Pending"
          ? { ...body, source: { type: "card", id: paymentMethod } }
          : body;
      return Response.json(named, { status: answer.status });
    };
    try {
      const payment = await CreatePayment(
        saving(paymentMethod, customer),
        key(),
      );
      const read = await GetPayment(payment.id);
      assert.equal(read.status, "requires_action");
      assert.equal(read.paymentMethod, paymentMethod);
      assert.deepEqual(await cardsOf(customer), []);
      await PassAuthentication(this, payment);
      assert.deepEqual(await cardsOf(customer), [paymentMethod]);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
