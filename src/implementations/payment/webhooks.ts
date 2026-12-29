import { IsCkoDelivery, IsCkoEventEnvelope } from "./resources";
import { PaymentError } from "@antelopejs/interface-payment";
import type {
  PaymentEvent,
  PaymentEventType,
  PaymentStatus,
  WebhookRequest,
} from "@antelopejs/interface-payment";

import { LookUp } from "./lookup";
import { Translating } from "./errors";
import { LoadPayment } from "./follow";
import { AssertGenuine } from "./signature";
import type { CkoDelivery, CkoEventEnvelope } from "./cko-types";
import { type Account, GetAccount } from "./accounts";
import {
  AUTOMATIC_CAPTURE,
  CAPTURE_KEY,
  SAVE_FOR_KEY,
  ToDispute,
  ToEpochMillis,
  ToRefund,
} from "./mapping";

const APPROVED = "payment_approved";
const REFUNDED = "payment_refunded";

const EVENT_BY_STATUS = {
  authorized: "payment.authorized",
  canceled: "payment.canceled",
  failed: "payment.failed",
  pending: "payment.pending",
  requires_action: "payment.pending",
  succeeded: "payment.succeeded",
} satisfies Record<PaymentStatus, PaymentEventType>;

type EventBody = Omit<PaymentEvent, "id" | "createdAt">;

type EventBuilder = (
  account: Account,
  envelope: CkoEventEnvelope,
) => Promise<EventBody | undefined>;

/**
 * An approval Checkout.com will capture by itself is not a hold the backend
 * must act on; the capture's own event follows. Only an approval this module
 * did not mark for automatic capture is reported as `payment.authorized`.
 */
function isAutomaticApproval(envelope: CkoEventEnvelope): boolean {
  const { data } = envelope;
  return (
    envelope.type === APPROVED &&
    data.metadata?.[CAPTURE_KEY] === AUTOMATIC_CAPTURE
  );
}

/**
 * A payment event's body carries the action, not the payment: no creation
 * time, and balances only on some types. The payment is therefore read back
 * from the API and reported as it is when the delivery is handled, which may
 * be later than the moment the event describes.
 */
function paymentEvent(type: PaymentEventType): EventBuilder {
  return async (account, envelope) => {
    if (isAutomaticApproval(envelope)) return undefined;
    const { data } = envelope;
    const payment = await LoadPayment(
      account.client,
      data.id,
      data.metadata?.[SAVE_FOR_KEY],
    );
    return { type, payment };
  };
}

/**
 * Actions Checkout.com refused after accepting them, and an authentication
 * that failed. They change nothing or end the payment, so the event says what
 * the payment read back now is: a declined capture or void leaves the hold
 * `authorized`, a failed authentication leaves it `failed`.
 */
const outcomeEvent: EventBuilder = async (account, envelope) => {
  const payment = await LoadPayment(account.client, envelope.data.id);
  return { type: EVENT_BY_STATUS[payment.status], payment };
};

function refundEvent(type: PaymentEventType): EventBuilder {
  return (_account, envelope) => {
    const { data } = envelope;
    const refund = ToRefund(
      { id: data.id, status: "", currency: data.currency },
      {
        id: data.action_id ?? "",
        type: "Refund",
        amount: data.amount ?? 0,
        approved: envelope.type === REFUNDED,
        response_code: data.response_code ?? "",
        response_summary: data.response_summary,
        processed_on: data.processed_on ?? "",
      },
      data.action_id ?? "",
    );
    return Promise.resolve({ type, refund });
  };
}

const disputeEvent: EventBuilder = (_account, envelope) =>
  Promise.resolve({
    type: "dispute.opened",
    dispute: ToDispute(
      envelope.data,
      envelope.created_on ?? envelope.timestamp,
    ),
  });

const EVENT_BUILDERS = {
  [APPROVED]: paymentEvent("payment.authorized"),
  payment_canceled: paymentEvent("payment.canceled"),
  payment_captured: paymentEvent("payment.succeeded"),
  payment_declined: paymentEvent("payment.failed"),
  payment_expired: paymentEvent("payment.canceled"),
  payment_paid: paymentEvent("payment.succeeded"),
  payment_pending: paymentEvent("payment.pending"),
  payment_voided: paymentEvent("payment.canceled"),
  payment_authentication_failed: outcomeEvent,
  payment_capture_declined: outcomeEvent,
  payment_void_declined: outcomeEvent,
  [REFUNDED]: refundEvent("refund.succeeded"),
  payment_refund_declined: refundEvent("refund.failed"),
  dispute_received: disputeEvent,
} satisfies Record<string, EventBuilder>;

function parseDelivery(body: Uint8Array): CkoDelivery {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(body).toString("utf8"));
  } catch {
    throw new PaymentError(
      "The delivery was signed correctly but its body is not JSON",
    );
  }
  if (!IsCkoDelivery(parsed)) {
    throw new PaymentError(
      "The delivery was signed correctly but its body is not an event",
    );
  }
  return parsed;
}

function readEnvelope(delivery: CkoDelivery): CkoEventEnvelope {
  if (!IsCkoEventEnvelope(delivery)) {
    throw new PaymentError(
      `The delivery was signed correctly but its body is not a ${delivery.type} event`,
    );
  }
  return delivery;
}

async function buildEvent(
  account: Account,
  delivery: CkoDelivery,
): Promise<PaymentEvent | undefined> {
  const build = LookUp<EventBuilder>(EVENT_BUILDERS, delivery.type);
  if (!build) return undefined;
  const envelope = readEnvelope(delivery);
  return Translating(envelope.data.id, { entity: "payment" }, async () => {
    const built = await build(account, envelope);
    if (!built) return undefined;
    return {
      ...built,
      id: envelope.id,
      createdAt: ToEpochMillis(envelope.created_on ?? envelope.timestamp),
    };
  });
}

/**
 * Checkout.com signs the raw body, so once the signature checks out the body
 * is authentic and the event type, refund and dispute are read from it. The
 * payment of a payment event is read back from the API, which is equally
 * authenticated.
 */
export async function VerifyWebhook(
  request: WebhookRequest,
  provider?: string,
): Promise<PaymentEvent | undefined> {
  const account = GetAccount(provider);
  AssertGenuine(
    request,
    account.webhookSignatureKey,
    account.webhookAuthorization,
  );
  return buildEvent(account, parseDelivery(request.body));
}
