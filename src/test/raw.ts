export interface PaymentDetailsView {
  payment_type?: string;
}

export function isObject(body: unknown): body is object {
  return typeof body === "object" && body !== null;
}

export function isPaymentDetails(body: unknown): body is PaymentDetailsView {
  return (
    isObject(body) &&
    (!("payment_type" in body) || typeof body.payment_type === "string")
  );
}
