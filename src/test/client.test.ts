import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import {
  IsCkoActionAccepted,
  IsCkoActions,
  IsCkoCustomer,
  IsCkoEventEnvelope,
  IsCkoHostedPayment,
  IsCkoHostedPaymentCreated,
  IsCkoPayment,
} from "../implementations/payment/resources";
import { CkoApiError, CkoClient } from "../implementations/payment/http";

interface Answer {
  status: number;
  body: string;
}

const READ = { method: "GET" as const, path: "/payments/pay_suite" };

function isTcpAddress(
  address: string | AddressInfo | null,
): address is AddressInfo {
  return typeof address === "object" && address !== null;
}

async function rejection(promise: Promise<unknown>): Promise<CkoApiError> {
  const cause = await promise.then(
    () => undefined,
    (error: unknown) => error,
  );
  assert.ok(cause instanceof CkoApiError, "rejects with a CkoApiError");
  return cause;
}

describe("[checkout-com] client, on answers Checkout.com does not document", () => {
  let server: Server;
  let client: CkoClient;
  let next: Answer = { status: 200, body: "{}" };

  before(async () => {
    server = createServer((_request, response) => {
      response.writeHead(next.status);
      response.end(next.body);
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address();
    assert.ok(isTcpAddress(address));
    client = new CkoClient({
      baseUrl: `http://127.0.0.1:${address.port}`,
      secretKey: "sk_sbox_suite",
      timeoutMs: 5_000,
    });
  });

  after(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("reports an error body whose error_codes is not a list as Checkout.com's error status", async () => {
    next = { status: 400, body: '{"error_type":"bad","error_codes":"abc"}' };
    const error = await rejection(client.send(READ, IsCkoPayment));
    assert.equal(error.status, 400);
    assert.equal(error.errorType, "bad");
    assert.deepEqual(error.errorCodes, []);
  });

  for (const [label, answer] of [
    [
      "a successful answer that is not JSON",
      { status: 200, body: "<html>gateway</html>" },
    ],
    [
      "an empty successful answer where a resource is expected",
      { status: 200, body: "" },
    ],
    [
      "a JSON answer that is not the resource asked for",
      { status: 201, body: "[1,2]" },
    ],
  ] as const) {
    it(`refuses ${label}`, async () => {
      next = answer;
      assert.equal(
        (await rejection(client.send(READ, IsCkoPayment))).status,
        answer.status,
      );
    });
  }

  it("accepts minimal documented resources with extra fields and rejects malformed read fields", () => {
    assert.equal(
      IsCkoPayment({
        id: "pay_1",
        status: "Captured",
        source: { id: "src_1" },
        customer: { id: "cus_1" },
        balances: {
          total_captured: 100,
          total_refunded: 0,
          available_to_refund: 100,
        },
        extra: { ignored: true },
      }),
      true,
    );
    assert.equal(IsCkoPayment({ id: "pay_1", status: 123 }), false);
    assert.equal(
      IsCkoActions([
        {
          id: "act_1",
          type: "Authorization",
          amount: 100,
          response_code: "10000",
          processed_on: "2026-01-01T00:00:00Z",
        },
      ]),
      true,
    );
    assert.equal(IsCkoActionAccepted({ action_id: "act_1" }), true);
    assert.equal(IsCkoCustomer({ id: "cus_1" }), true);
    assert.equal(
      IsCkoHostedPaymentCreated({
        id: "hpp_1",
        _links: { redirect: { href: "https://pay.invalid/hpp_1" } },
      }),
      true,
    );
    assert.equal(
      IsCkoHostedPayment({
        id: "hpp_1",
        status: "Payment Pending",
        _links: { redirect: { href: "https://pay.invalid/hpp_1" } },
      }),
      true,
    );
    assert.equal(
      IsCkoEventEnvelope({
        id: "evt_1",
        type: "dispute_received",
        data: {
          id: "dsp_1",
          payment_id: "pay_1",
          amount: 100,
          currency: "EUR",
        },
      }),
      true,
    );
  });
});
