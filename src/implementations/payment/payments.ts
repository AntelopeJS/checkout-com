import { IsCkoActionAccepted, IsCkoPayment } from "./resources";
import type {
  Amount,
  Payment,
  PaymentRequest,
  PaymentStatus,
} from "@antelopejs/interface-payment";
import {
  CustomerNotFoundError,
  InvalidPaymentStateError,
  PaymentError,
} from "@antelopejs/interface-payment";

import { AssertCustomerId, AssertInstrumentId, AssertPaymentId } from "./ids";
import type { CkoClient, CkoResponse } from "./http";
import { type Account, GetAccount } from "./accounts";
import { TranslateError, Translating } from "./errors";
import { FollowPayment, LoadPayment, ReadPayment } from "./follow";
import {
  FindSavedMethod,
  HasOtherOwner,
  ReadCustomer,
  RememberSave,
  type SavedMethod,
} from "./saved-methods";
import { LookUp } from "./lookup";
import type {
  CkoActionAccepted,
  CkoInitiation,
  CkoPayment,
  CkoPaymentRequest,
  CkoPaymentSource,
} from "./cko-types";
import {
  AssertCurrency,
  AUTOMATIC_CAPTURE,
  CAPTURE_KEY,
  InternalMetadataOf,
  SAVE_FOR_KEY,
  ToPayment,
  ToPaymentStatus,
  WriteMetadata,
} from "./mapping";

const PAYMENT_ENTITY = { entity: "payment" as const };
const METHOD_ENTITY = { entity: "payment method" as const };
const ACTION_ENTITY = { entity: "payment" as const, forbiddenIsState: true };
const ALREADY_DONE = 200;
const MANDATE_CHALLENGE = "challenge_requested_mandate";

type SourceBuilder = (id: string, isSaving: boolean) => CkoPaymentSource;

/**
 * A payment method reaches Checkout.com either as a single-use token from
 * Frames or Flow (`tok_…`) or as a stored instrument (`src_…`).
 */
const SOURCE_BY_PREFIX = {
  src: (id) => ({ type: "id", id }),
  tok: (token, isSaving) => ({
    type: "token",
    token,
    store_for_future_use: isSaving,
  }),
} satisfies Record<string, SourceBuilder>;

function sourceOf(request: PaymentRequest): CkoPaymentSource {
  const method = request.paymentMethod;
  if (!method) {
    throw new PaymentError(
      "Checkout.com needs a paymentMethod to create a payment: a token from Frames or Flow (tok_…) or a saved instrument (src_…)",
    );
  }
  const build = LookUp<SourceBuilder>(SOURCE_BY_PREFIX, method.split("_")[0]);
  if (!build) {
    throw new CustomerNotFoundError(method, "payment method");
  }
  return build(method, Boolean(request.savePaymentMethod));
}

function assertConsistent(request: PaymentRequest): void {
  if (request.savePaymentMethod && request.offSession) {
    throw new PaymentError(
      "savePaymentMethod cannot be combined with offSession: a mandate can only be taken from a payer who is present",
    );
  }
  if (request.offSession && !request.paymentMethod) {
    throw new PaymentError(
      "An off-session payment needs a saved paymentMethod to charge",
    );
  }
  if (request.savePaymentMethod && !request.customer) {
    throw new PaymentError("savePaymentMethod requires a customer");
  }
}

/**
 * The record of the stored card a request charges for its customer. The card
 * must be one the customer has, or, for a payment that saves it, one nobody
 * has yet. A saving payment is sent without its customer, so the customer is
 * read here even for a token: the payer is never charged for a save that
 * cannot be recorded. A request that names no customer is not checked, since
 * the contract lets it charge a stored card.
 */
async function savedMethodOf(
  { client }: Account,
  request: PaymentRequest,
  source: CkoPaymentSource,
): Promise<SavedMethod | undefined> {
  const { customer, savePaymentMethod } = request;
  const isStored = source.type === "id";
  if (!customer || !(isStored || savePaymentMethod)) return undefined;
  AssertCustomerId(customer);
  if (!isStored) {
    await ReadCustomer(client, customer);
    return undefined;
  }
  AssertInstrumentId(source.id);
  const { isListed, saved } = await FindSavedMethod(
    client,
    customer,
    source.id,
  );
  if (isListed) return saved;
  const isRefused =
    !savePaymentMethod ||
    (await Translating(source.id, METHOD_ENTITY, () =>
      HasOtherOwner(client, source.id, customer),
    ));
  if (isRefused) throw new CustomerNotFoundError(source.id, "payment method");
  return undefined;
}

/**
 * How the payer's presence is declared to the card schemes. An off-session
 * charge is a merchant-initiated transaction chained to the payment that
 * stored the card; a payment that stores the card is the customer-initiated
 * start of that series, authenticated with 3DS asking for the mandate.
 */
function initiation(
  account: Account,
  request: PaymentRequest,
  saved: SavedMethod | undefined,
): CkoInitiation {
  if (request.offSession) {
    const initiation: CkoInitiation = {
      merchant_initiated: true,
      payment_type: account.merchantInitiatedType,
    };
    if (saved) {
      initiation.previous_payment_id = saved.initialPayment;
    }
    return initiation;
  }
  if (request.savePaymentMethod) {
    return {
      merchant_initiated: false,
      payment_type: account.merchantInitiatedType,
      "3ds": { enabled: true, challenge_indicator: MANDATE_CHALLENGE },
    };
  }
  return {};
}

async function buildRequest(
  account: Account,
  request: PaymentRequest,
): Promise<CkoPaymentRequest> {
  const source = sourceOf(request);
  const saved = await savedMethodOf(account, request, source);
  const sent: CkoPaymentRequest = {
    source,
    amount: request.amount.value,
    currency: request.amount.currency.toUpperCase(),
    reference: request.reference,
    capture: !request.authorizeOnly,
    processing_channel_id: account.processingChannelId,
    metadata: WriteMetadata(request.metadata, InternalMetadataOf(request)),
  };
  if (request.description) {
    sent.description = request.description;
  }
  if (request.customer && !request.savePaymentMethod) {
    sent.customer = { id: request.customer };
  }
  if (request.returnUrl) {
    sent.success_url = request.returnUrl;
    sent.failure_url = request.returnUrl;
  }
  return { ...sent, ...initiation(account, request, saved) };
}

export async function CreatePayment(
  request: PaymentRequest,
  idempotencyKey: string,
  provider?: string,
): Promise<Payment> {
  assertConsistent(request);
  const account = GetAccount(provider);
  try {
    const sent = await buildRequest(account, request);
    const { body } = await account.client.send(
      {
        method: "POST",
        path: "/payments",
        body: sent,
        idempotencyKey,
      },
      IsCkoPayment,
    );
    const payment = ToPayment(
      { ...body, metadata: body.metadata ?? sent.metadata },
      { requested: request.amount },
    );
    await RememberSave(account.client, sent.metadata?.[SAVE_FOR_KEY], body);
    return payment;
  } catch (error) {
    throw TranslateError(
      error,
      request.customer ?? request.paymentMethod ?? "",
      {
        entity: "customer",
        customer: request.customer,
        method: request.paymentMethod,
      },
    );
  }
}

export async function GetPayment(
  id: string,
  provider?: string,
): Promise<Payment> {
  AssertPaymentId(id);
  const { client } = GetAccount(provider);
  return Translating(id, PAYMENT_ENTITY, () => LoadPayment(client, id));
}

function assertNotAlreadyDone(
  response: CkoResponse<CkoActionAccepted>,
  action: string,
): void {
  if (response.status === ALREADY_DONE) {
    throw new InvalidPaymentStateError(
      `The payment is already ${action}`,
      undefined,
      `already_${action}`,
    );
  }
}

function hasLeftAuthorization(payment: CkoPayment): boolean {
  const status = ToPaymentStatus(payment);
  return status !== "authorized" && status !== "pending";
}

/**
 * Checkout.com can accept a capture or a void and then decline it because the
 * other one was applied first. The payment then ends in the other one's status.
 */
function assertNotOvertaken(
  payment: Payment,
  overtaken: PaymentStatus,
  action: string,
): Payment {
  if (payment.status !== overtaken) return payment;
  throw new InvalidPaymentStateError(
    `Checkout.com accepted the ${action} but did not apply it: the payment is ${payment.status}`,
    payment.status,
  );
}

/**
 * A payment this module asked Checkout.com to capture automatically reads
 * `pending` until it is captured, and the contract allows a capture only of an
 * `authorized` one. Refusing on the creation marker rather than on the current
 * status keeps a replayed capture of an `authorizeOnly` payment answerable.
 */
async function assertCapturable(
  client: CkoClient,
  id: string,
  amount: Amount | undefined,
): Promise<void> {
  const payment = await ReadPayment(client, id);
  AssertCurrency(payment, amount);
  if (payment.metadata?.[CAPTURE_KEY] !== AUTOMATIC_CAPTURE) return;
  throw new InvalidPaymentStateError(
    "Checkout.com captures this payment by itself; it was not created with authorizeOnly",
    ToPaymentStatus(payment),
    "automatic_capture",
  );
}

export async function CapturePayment(
  id: string,
  idempotencyKey: string,
  amount?: Amount,
  provider?: string,
): Promise<Payment> {
  AssertPaymentId(id);
  const { client, settleTimeoutMs } = GetAccount(provider);
  return Translating(id, ACTION_ENTITY, async () => {
    await assertCapturable(client, id, amount);
    const accepted = await client.send(
      {
        method: "POST",
        path: `/payments/${id}/captures`,
        body: amount ? { amount: amount.value } : {},
        idempotencyKey,
      },
      IsCkoActionAccepted,
    );
    assertNotAlreadyDone(accepted, "captured");
    const payment = await FollowPayment(
      client,
      id,
      hasLeftAuthorization,
      settleTimeoutMs,
    );
    return assertNotOvertaken(payment, "canceled", "capture");
  });
}

export async function CancelPayment(
  id: string,
  idempotencyKey: string,
  provider?: string,
): Promise<Payment> {
  AssertPaymentId(id);
  const { client, settleTimeoutMs } = GetAccount(provider);
  return Translating(id, ACTION_ENTITY, async () => {
    const accepted = await client.send(
      {
        method: "POST",
        path: `/payments/${id}/voids`,
        body: {},
        idempotencyKey,
      },
      IsCkoActionAccepted,
    );
    assertNotAlreadyDone(accepted, "voided");
    const payment = await FollowPayment(
      client,
      id,
      hasLeftAuthorization,
      settleTimeoutMs,
    );
    return assertNotOvertaken(payment, "succeeded", "void");
  });
}
