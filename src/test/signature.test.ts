import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  type WebhookRequest,
  WebhookVerificationError,
} from "@antelopejs/interface-payment";

import { AssertGenuine } from "../implementations/payment/signature";

const KEY = "whsec_signature_suite_key";
const AUTH = "SecretToken-AbC";
const BODY = Uint8Array.from(Buffer.from('{"id":"evt_1","type":"test"}'));

function sign(body: Uint8Array, key = KEY): string {
  return createHmac("sha256", key).update(body).digest("hex");
}

function request(
  headers: WebhookRequest["headers"],
  body: Uint8Array = BODY,
): WebhookRequest {
  return { body, headers };
}

describe("[checkout-com] webhook signature verification", () => {
  it("accepts a trimmed signature in either hex case and any header casing", () => {
    const digest = sign(BODY);
    assert.doesNotThrow(() =>
      AssertGenuine(
        request({ "Cko-Signature": `  ${digest.toUpperCase()}  ` }),
        KEY,
        undefined,
      ),
    );
  });

  it("refuses a missing signature with WebhookVerificationError", () => {
    assert.throws(
      () => AssertGenuine(request({}), KEY, undefined),
      WebhookVerificationError,
    );
  });

  it("refuses verification when the signature key is empty", () => {
    assert.throws(
      () =>
        AssertGenuine(
          request({ "cko-signature": sign(BODY, "") }),
          "",
          undefined,
        ),
      WebhookVerificationError,
    );
  });

  it("compares every byte of the HMAC digest, not only the first 16", () => {
    const digest = sign(BODY);
    const tail = digest.endsWith("0") ? "1" : "0";
    const altered = `${digest.slice(0, -1)}${tail}`;
    assert.throws(
      () =>
        AssertGenuine(request({ "cko-signature": altered }), KEY, undefined),
      WebhookVerificationError,
    );
  });

  it("hashes the raw body bytes rather than decoding them as UTF-8", () => {
    const raw = Uint8Array.from([0x80, 0xff, 0xfe, 0x00, 0xc3, 0x28]);
    assert.doesNotThrow(() =>
      AssertGenuine(
        request({ "cko-signature": sign(raw) }, raw),
        KEY,
        undefined,
      ),
    );
  });

  it("hashes only the Uint8Array view, not the surrounding ArrayBuffer", () => {
    const backing = Uint8Array.from([1, 2, 3, ...BODY, 4, 5, 6]);
    const view = backing.subarray(3, 3 + BODY.length);
    assert.doesNotThrow(() =>
      AssertGenuine(
        request({ "cko-signature": sign(view) }, view),
        KEY,
        undefined,
      ),
    );
  });

  it("requires an exact, case-sensitive, untrimmed Authorization match when configured", () => {
    const sig = sign(BODY);
    assert.doesNotThrow(() =>
      AssertGenuine(
        request({ "cko-signature": sig, Authorization: AUTH }),
        KEY,
        AUTH,
      ),
    );
    for (const wrong of [
      undefined,
      `${AUTH}-extra`,
      ` ${AUTH} `,
      AUTH.toLowerCase(),
    ]) {
      const headers: WebhookRequest["headers"] =
        wrong === undefined
          ? { "cko-signature": sig }
          : { "cko-signature": sig, authorization: wrong };
      assert.throws(
        () => AssertGenuine(request(headers), KEY, AUTH),
        WebhookVerificationError,
        `refuses Authorization=${String(wrong)}`,
      );
    }
  });
});
