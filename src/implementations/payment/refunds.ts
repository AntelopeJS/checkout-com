import { IsCkoActionAccepted } from "./resources";
import { PaymentNotFoundError } from "@antelopejs/interface-payment";
import type {
  Amount,
  Refund,
  RefundReason,
  RefundRequest,
} from "@antelopejs/interface-payment";

import { AssertNotAlreadyDone, Translating } from "./errors";
import { GetAccount } from "./accounts";
import { ReadActions, ReadPayment } from "./follow";
import { AssertPaymentId, ParseRefundId } from "./ids";
import type { CkoPayment, CkoRefundRequest } from "./cko-types";
import {
  AssertCurrency,
  REFUND_REASON_KEY,
  ToAmount,
  ToCkoValue,
  ToRefund,
  WriteMetadata,
} from "./mapping";

const REFUND_ENTITY = { entity: "payment" as const, forbiddenIsState: true };

function reasonMetadata(
  reason: RefundReason | undefined,
): Record<string, string> {
  return reason ? { [REFUND_REASON_KEY]: reason } : {};
}

function requestedAmount(request: RefundRequest, payment: CkoPayment): Amount {
  return (
    request.amount ??
    ToAmount(payment.balances?.available_to_refund, payment.currency ?? "")
  );
}

/**
 * Checkout.com accepts a refund with a 202 and settles it later, so the result
 * is usually `pending`; the refund's own action is looked for once in case it
 * has already been processed.
 */
export async function RefundPayment(
  request: RefundRequest,
  idempotencyKey: string,
  provider?: string,
): Promise<Refund> {
  AssertPaymentId(request.payment);
  const { client } = GetAccount(provider);
  return Translating(request.payment, REFUND_ENTITY, async () => {
    const payment = await ReadPayment(client, request.payment);
    AssertCurrency(payment, request.amount);
    const sent: CkoRefundRequest = {
      metadata: WriteMetadata(request.metadata, reasonMetadata(request.reason)),
    };
    if (request.amount) {
      sent.amount = ToCkoValue(request.amount);
    }
    const accepted = await client.send(
      {
        method: "POST",
        path: `/payments/${request.payment}/refunds`,
        body: sent,
        idempotencyKey,
      },
      IsCkoActionAccepted,
    );
    AssertNotAlreadyDone(accepted, "refunded");
    const actionId = accepted.body.action_id;
    const actions = await ReadActions(client, request.payment);
    const action = actions.find(({ id }) => id === actionId);
    return ToRefund(
      payment,
      action,
      actionId,
      requestedAmount(request, payment),
    );
  });
}

export async function GetRefund(
  id: string,
  provider?: string,
): Promise<Refund> {
  const { payment: paymentId, action: actionId } = ParseRefundId(id);
  const { client } = GetAccount(provider);
  return Translating(id, { entity: "refund" }, async () => {
    const [payment, actions] = await Promise.all([
      ReadPayment(client, paymentId),
      ReadActions(client, paymentId),
    ]);
    const action = actions.find(
      (each) => each.id === actionId && each.type === "Refund",
    );
    if (!action) throw new PaymentNotFoundError(id, "refund");
    return ToRefund(payment, action, actionId);
  });
}
