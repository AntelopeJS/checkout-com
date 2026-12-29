import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHmac, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import {
  CreateCustomer,
  CreatePayment,
  GetPayment,
  type Payment,
  type PaymentStatus,
} from "@antelopejs/interface-payment";

import { TEST_CARDS } from "./constants";
import { MintToken, type Target } from "./mint";
import { CurrentStandIn, type StandIn } from "./standin";

export const SUITE_TIMEOUT = 60_000;
const WAIT_TIMEOUT = 20_000;
const LIVE_POLL_MS = 100;
const STAND_IN_POLL_MS = 10;

export function key(): string {
  return `checkout-com-suite-${randomUUID()}`;
}

export function reference(): string {
  return `suite-${randomUUID()}`;
}

export function email(): string {
  return `${randomUUID()}@merchant.invalid`;
}

/** The stand-in, or a skip when the suite runs against the sandbox. */
export function RequireStandIn(context: Mocha.Context): StandIn {
  const standIn = CurrentStandIn();
  if (!standIn) context.skip();
  return standIn;
}

export function IsLive(): boolean {
  return process.env.CKO_TEST_MODE === "live";
}

export function SuiteTarget(): Target {
  const target: Target = {
    baseUrl: process.env.CKO_TEST_BASE_URL ?? "",
    secretKey: process.env.CKO_TEST_SECRET_KEY ?? "",
    processingChannelId: process.env.CKO_TEST_PROCESSING_CHANNEL_ID ?? "",
  };
  if (process.env.CKO_TEST_PUBLIC_KEY) {
    target.publicKey = process.env.CKO_TEST_PUBLIC_KEY;
  }
  return target;
}

/** A fresh single-use card token, or a skip when there is no public key. */
export async function CardToken(
  context: Mocha.Context,
  cardNumber: string,
): Promise<string> {
  const target = SuiteTarget();
  if (!target.publicKey) context.skip();
  return MintToken(target, cardNumber);
}

/** Reads Checkout.com directly, bypassing the module, for what it hides. */
export async function ReadRaw<T>(
  path: string,
  isExpected: (body: unknown) => body is T,
): Promise<T> {
  const target = SuiteTarget();
  const response = await fetch(new URL(path, target.baseUrl), {
    headers: { Authorization: `Bearer ${target.secretKey}` },
  });
  assert.ok(response.ok, `${path} answered ${response.status}`);
  const body: unknown = await response.json();
  assert.ok(isExpected(body), `${path} answered an unexpected body`);
  return body;
}

export function Sign(body: string, signatureKey: string): string {
  return createHmac("sha256", signatureKey).update(body).digest("hex");
}

export async function WaitFor<T>(
  read: () => Promise<T>,
  isDone: (value: T) => boolean,
  label: string,
): Promise<T> {
  const interval = IsLive() ? LIVE_POLL_MS : STAND_IN_POLL_MS;
  const deadline = Date.now() + WAIT_TIMEOUT;
  let value = await read();
  while (!isDone(value) && Date.now() < deadline) {
    await delay(interval);
    value = await read();
  }
  assert.ok(isDone(value), `${label}: last seen ${JSON.stringify(value)}`);
  return value;
}

const CHARGE = { value: 2500, currency: "EUR" };
const RETURN_URL = "https://merchant.invalid/return";

type PaymentRequest = Parameters<typeof CreatePayment>[0];

export interface ChargeOptions {
  method?: string;
  authorizeOnly?: boolean;
}

/** An off-session charge on the suite's test method, or a skip without one. */
export async function Charge(
  context: Mocha.Context,
  options: ChargeOptions = {},
): Promise<Payment> {
  const method = options.method ?? process.env.ANTELOPE_PAYMENT_TEST_METHOD;
  if (!method) context.skip();
  const request: PaymentRequest = {
    amount: CHARGE,
    reference: reference(),
    paymentMethod: method,
    offSession: true,
  };
  if (options.authorizeOnly) request.authorizeOnly = true;
  return CreatePayment(request, key());
}

export interface SaveCardOptions {
  provider?: string;
  metadata?: Record<string, string>;
}

/** Creates a customer and saves a fresh approved card against them, passing 3DS. */
export async function SaveCard(
  context: Mocha.Context,
  options: SaveCardOptions = {},
): Promise<{ customer: string; payment: Payment }> {
  const token = await CardToken(context, TEST_CARDS.approved);
  const request: Parameters<typeof CreateCustomer>[0] = { email: email() };
  if (options.metadata) request.metadata = options.metadata;
  const customer = await CreateCustomer(request, key(), options.provider);
  const created = await CreatePayment(
    {
      amount: CHARGE,
      reference: reference(),
      customer: customer.id,
      paymentMethod: token,
      savePaymentMethod: true,
      returnUrl: RETURN_URL,
    },
    key(),
    options.provider,
  );
  const payment = await PassAuthentication(context, created);
  return { customer: customer.id, payment };
}

export function Settled(id: string, status: PaymentStatus): Promise<Payment> {
  return WaitFor(
    () => GetPayment(id),
    (payment) => payment.status === status,
    `payment ${id} reaches ${status}`,
  );
}

const BROWSER_BUDGET_MS = 30_000;
const BROWSER_TIMEOUT_MS = 45_000;

function isPastAuthentication(payment: Payment): boolean {
  return payment.status !== "requires_action" && payment.status !== "pending";
}

async function openInBrowser(context: Mocha.Context, url: string) {
  const browser = process.env.CKO_BROWSER;
  if (!browser) context.skip();
  await promisify(execFile)(
    browser,
    [
      "--headless",
      "--disable-gpu",
      "--no-first-run",
      `--virtual-time-budget=${BROWSER_BUDGET_MS}`,
      "--dump-dom",
      url,
    ],
    { timeout: BROWSER_TIMEOUT_MS },
  );
}

/**
 * Plays the payer through a frictionless 3DS redirect and returns the payment
 * once it is past authentication. The stand-in authenticates on a plain visit;
 * the sandbox runs 3DS in the page's script, so a live run opens the page in
 * the headless Chrome or Chromium that `CKO_BROWSER` names, and skips without
 * one.
 */
export async function PassAuthentication(
  context: Mocha.Context,
  payment: Payment,
): Promise<Payment> {
  if (payment.status !== "requires_action") return payment;
  const url = payment.redirectUrl ?? "";
  if (IsLive()) {
    await openInBrowser(context, url);
  } else {
    const visit = await fetch(url);
    assert.ok(visit.ok, `the redirect answered ${visit.status}`);
  }
  return WaitFor(
    () => GetPayment(payment.id),
    isPastAuthentication,
    `payment ${payment.id} is past 3DS`,
  );
}

/**
 * Whether `cause` was built by `kind` or a subclass of it, matched by class
 * name along the prototype chain so a copy of the interface package loaded
 * twice still matches.
 */
export function IsKind<T extends Error>(
  cause: unknown,
  kind: abstract new (...args: never[]) => T,
): cause is T {
  for (
    let proto: unknown = cause;
    typeof proto === "object" && proto !== null;
    proto = Object.getPrototypeOf(proto)
  ) {
    const own = Object.getOwnPropertyDescriptor(proto, "constructor");
    if (typeof own?.value === "function" && own.value.name === kind.name) {
      return true;
    }
  }
  return false;
}
