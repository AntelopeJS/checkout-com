---
name: formal-saved-method-chain
description: Checks the saved-method chain of @antelopejs/checkout-com (RecordSavedMethod, RememberSave, FindSavedMethod, prunedMetadata, oneAtATime, and their callers LoadPayment, CreatePayment, ListPaymentMethods and DetachPaymentMethod) with a fast-check model of Checkout.com, under the request interleavings a fast-check scheduler picks. Use when a change touches a file in the coverage record or this folder, or when a change to saved cards needs proof that records survive concurrent saves, detaches and charges.
---

# Check the saved-method chain

Checkout.com stores a saved card with no link to the payment that saved it. The module keeps that link in the customer's metadata, one pair per card: `antelope_method_<src_…>` maps to `<pay_…> <saved at>`. An off-session charge reads it to send `previous_payment_id`, and `ListPaymentMethods` reads it for `createdAt`. These records share the customer's 20-pair limit with the caller's metadata and the `antelope_idempotency` key. Checkout.com has no conditional write, so concurrent writes can lose a record or leave one behind.

The check runs the module's real `CreateCustomer`, `CreatePayment`, `GetPayment`, `ListPaymentMethods` and `DetachPaymentMethod` against an in-memory Checkout.com. It stubs `globalThis.fetch` for each run and restores it afterwards. Every request, every operation start and every 3DS step of the payer is a task of a `fc.scheduler()`, so fast-check picks the order. Each rule runs as its own property, so each broken rule shrinks to its own counterexample.

## Run the check

From the repository root, with Node 24 and `pnpm install` done:

```sh
node .agents/skills/formal-saved-method-chain/check.mjs
```

No build is needed. `run.mts` registers a module hook that transpiles each file under `src/` with the repository's `tsconfig.json` as it is imported. A run takes about 2 seconds.

The check uses fast-check 4.10.2 from the exact devDependency. Seed `20261110`, 1000 runs per rule. The seed, the run count, the generators and the fast-check version fix every counterexample, so keep all four unchanged when you compare a result with this record.

It prints, in order:

- A `coverage:` line that counts what the 1000 runs reached.
- One `holds` line that names every rule that held and is not a recorded finding.
- One line per rule that differs from holding. `finding <Rule> (<N> states)` names a recorded finding that still breaks at its recorded length. `BROKEN` names a rule that held and now breaks. `CHANGED` names a finding whose counterexample length changed. `HOLDS` names a finding that no longer breaks. A broken rule's line is followed by its seed, its shrink path, the shrunk scenario and the numbered trace.

Exit 0 means the result matches the record in `run.mts`. Exit 1 means a rule changed. Exit 2 means the check could not run. That covers a wrong argument, a source that fails to load, and a request or body the model does not answer, which is reported as `ModelGap`.

`N states` counts as TLC counts a trace: the initial state, then one state per request the model answered or 3DS step the payer took, up to the step that breaks the rule. A rule checked at quiescence counts every step of the run.

## The model

`provider.mts` holds one customer and answers `POST /customers`, `GET` and `PATCH /customers/{id}`, `GET`, `PATCH` and `DELETE /instruments/{id}`, `POST /payments` and `GET /payments/{id}`. It follows what the sandbox showed on 2026-11-10:

- `PATCH /customers/{id}` with `metadata` replaces the whole map. Without `metadata` it keeps the map. There is no ETag, and `If-Match` is ignored.
- `GET /customers/{id}` always lists `instruments` and reflects a deleted instrument at once.
- `GET /instruments/{id}` names the instrument's customer when it has one, and answers 404 once the instrument is deleted.
- A saving payment sent with a customer links its instrument to that customer as soon as Checkout.com takes it, before 3DS. One sent without a customer, as the module now sends it, leaves the instrument unlinked until a `PATCH /instruments/{id}` links it.
- A saving payment that needs 3DS answers `202` with a redirect and no `source`. Reads of it show `source: {"type": "card"}` with no id until the payer passes 3DS.

The model never refuses a write over 20 pairs, so `MetadataLimit` reports what the module would make Checkout.com hold.

`scenario.mts` generates one run. It creates the customer with caller metadata, then starts every operation at once. A card operation starts only after its saving payment reached Checkout.com, because the app learns the card from that answer. The drive loop waits a full event-loop turn before it releases each task, so the loop never stops while a woken operation is about to send a request. A run with no task left and an operation still open is a deadlock.

| Operation | What it calls |
| --- | --- |
| `save cardN` (frictionless or 3DS) | `CreatePayment` with a token, the customer and `savePaymentMethod` |
| `return cardN` | The payer passes 3DS, then the app calls `GetPayment`, which runs `LoadPayment` |
| `read cardN` | `GetPayment` on the saving payment, possibly before 3DS |
| `charge cardN` | `CreatePayment` off-session with the saved card and the customer |
| `detach cardN` | `DetachPaymentMethod` |
| `list` | `ListPaymentMethods` |

## The rules

| Rule | Plain sentence | Checked | Status |
| --- | --- | --- | --- |
| `MetadataLimit` | No customer holds more than 20 pairs, and the module sends no customer write over 20. | every step | holds |
| `CallerKeysKept` | Every caller key given to `CreateCustomer` keeps its value. | every step | holds |
| `ChainMatchesRecord` | An off-session charge sends `previous_payment_id` exactly when the customer read it made held a record for the card, and then sends the recorded payment. | each charge | holds |
| `RecordKept` | Once a card's record is stored, it names the same payment for as long as the customer has the card. | every step | holds |
| `ListMatchesRecord` | `ListPaymentMethods` answers the cards its read saw, each with the record's save time or 0. | each list | holds |
| `ListsOnlyAuthenticated` | `ListPaymentMethods` never answers a card whose saving payment still waits for its payer's 3DS. | each list | holds |
| `ChargesOnlyAuthenticated` | No off-session charge uses a card whose saving payment still waits for its payer's 3DS. | each charge | holds |
| `NoRecordOutlivesInstrument` | No record names a card the customer no longer has. | quiescence | holds |
| `Settles` | Every operation settles once no request is left to answer. | quiescence | holds |

`RecordKept` is the only rule that sees the lost update `oneAtATime` prevents. `ListMatchesRecord` is the only rule over `ListPaymentMethods`. `Settles` turns a wedged write queue into a finding instead of a hung check.

## Judge the result

1. Read the trace. Each numbered line is one step. It shows the operation, the request, the answer, and the customer's pair count, records and cards after the step. A line with `·` is an operation start or what the module wrote to stderr. A line with `!` is a rule breaking.
2. A `ModelGap` (exit 2) means the module sent a request the model does not answer. Extend the model from a sandbox observation before you trust any result.
3. A `BROKEN` rule is a product failure until the trace shows the model at fault. Report the counterexample before you propose a fix, exclude inputs, or move the record.
4. When a fix lands, its PR moves the finding out of `FINDINGS` in `run.mts` and this file, so the rule prints in the `holds` line.

## Bounds and exclusions

Each run has one customer with 0 to 2 or 15 to 19 caller keys, weighted 1 to 3 toward the limit. It has 1 to 4 saving payments, each frictionless or 3DS, and up to 8 further operations. This is randomized testing of real code under generated interleavings, not an exhaustive proof.

Not modeled:

- Two processes. `oneAtATime` serializes record writes for one customer only within a process, and its TSDoc already names the cross-process loss.
- Webhooks, hosted checkout sessions and their `saveFor`, and a payer who fails 3DS.
- Transport errors, timeouts and 5xx answers.
- A refusal of a write over 20 pairs. The stand-in answers 422, but the sandbox's answer is unobserved.
- Caller keys that look like the module's own. PR #40 drops them, and this check generates plain keys only.
- A card that exists before it is linked, such as one minted with `POST /instruments` and then saved as a `src_`. Every save here starts from a token, which Checkout.com links at `POST /payments`, so a detach never reads an unlinked card. The race between such a card's save and its detach is covered by the stand-in test "leaves no record when an unlinked card is saved while its detach is in flight", not by this check, which passes on code without that fix too.

## Coverage record

Last code synchronization is the head of the pull request that makes `DetachPaymentMethod` prune the card's record, on top of the pull request that adds this skill.

| File | Covered functions and role |
| --- | --- |
| `src/implementations/payment/saved-methods.ts` | `RecordSavedMethod`, `RememberSave`, `FindSavedMethod`, `ReadSavedMethod`, `prunedMetadata`, `oneAtATime`, `DeleteSavedMethod`, `pruneRecords` |
| `src/implementations/payment/follow.ts` | `LoadPayment`, which records a card on the first read past 3DS |
| `src/implementations/payment/payments.ts` | `CreatePayment`, `savedMethodOf` and `initiation` for `previous_payment_id`, `GetPayment` |
| `src/implementations/payment/customers.ts` | `CreateCustomer`, `ListPaymentMethods`, `DetachPaymentMethod` (through `DeleteSavedMethod`) |

The `formal-checks` entry in `.github/workflows/ci.yml` runs this check on a pull request that changes one of these four files or this folder, and on every merge queue run. `mapping.ts` (`ToPayment`, `IsAuthorized` and `WriteMetadata`, which decide whether a card is recorded), `http.ts` and `resources.ts` also shape what the chain does, but a pull request that changes only them runs the check in the merge queue alone. After a change to any of these files, compare the model with these assumptions and rerun the check.

## Findings

`FINDINGS` in `run.mts` is empty: every rule holds at seed `20261110`.

## Mutation evidence

Each scratch change below was applied to `src/`, run through the check, and reverted:

| Scratch change | Result |
| --- | --- |
| `RememberSave` calls `RecordSavedMethod` directly, without `oneAtATime` | `BROKEN RecordKept`: two saves read the same metadata, and the second PATCH drops card2's record |
| Remove the 20-pair guard in `RecordSavedMethod` | `BROKEN MetadataLimit`: the module sent PATCH /customers with 21 pairs |
| `prunedMetadata` keeps only `antelope_method_` keys | `BROKEN CallerKeysKept`: caller key caller_00 reads nothing |
| `initiation` never sets `previous_payment_id` | `BROKEN ChainMatchesRecord` |
| `ListPaymentMethods` always answers `createdAt` 0 | `BROKEN ListMatchesRecord` |
