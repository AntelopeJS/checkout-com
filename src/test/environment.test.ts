import assert from "node:assert/strict";

import { ResolveEnvironment } from "./environment";
import { DefaultBaseUrl } from "../config";

const SANDBOX_KEY = `sk_sbox_${"a".repeat(26)}`;
const PRODUCTION_KEY = `sk_${"a".repeat(26)}`;
const CHANNEL = `pc_${"b".repeat(26)}`;

describe("[checkout-com] choosing between the sandbox and the stand-in", () => {
  it("runs live when a sandbox key and a processing channel are both set", () => {
    assert.deepEqual(
      ResolveEnvironment({
        CKO_SECRET_KEY: SANDBOX_KEY,
        CKO_PROCESSING_CHANNEL_ID: CHANNEL,
      }),
      { mode: "live", secretKey: SANDBOX_KEY, processingChannelId: CHANNEL },
    );
  });

  it("refuses half a configuration rather than quietly testing the stand-in", () => {
    assert.throws(
      () => ResolveEnvironment({ CKO_SECRET_KEY: SANDBOX_KEY }),
      /both CKO_SECRET_KEY and CKO_PROCESSING_CHANNEL_ID/,
    );
    assert.throws(
      () => ResolveEnvironment({ CKO_PROCESSING_CHANNEL_ID: CHANNEL }),
      /both CKO_SECRET_KEY and CKO_PROCESSING_CHANNEL_ID/,
    );
  });

  it("refuses a production key", () => {
    assert.throws(
      () =>
        ResolveEnvironment({
          CKO_SECRET_KEY: PRODUCTION_KEY,
          CKO_PROCESSING_CHANNEL_ID: CHANNEL,
        }),
      /not a sandbox key/,
    );
  });
});

describe("[checkout-com] where an account sends its calls", () => {
  it("defaults to the shared host of the key's environment", () => {
    assert.equal(
      DefaultBaseUrl(SANDBOX_KEY),
      "https://api.sandbox.checkout.com",
    );
    assert.equal(DefaultBaseUrl(PRODUCTION_KEY), "https://api.checkout.com");
  });
});
