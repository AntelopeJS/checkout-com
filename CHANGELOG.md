# Changelog

## v0.2.0

[compare changes](https://github.com/AntelopeJS/checkout-com/compare/v0.1.3...v0.2.0)

### 🩹 Fixes

- **checkout:** Keep renewed session keys, and correct stale docs ([#108](https://github.com/AntelopeJS/checkout-com/pull/108))
- **payments:** Refuse wrong-currency amounts and report overtaken actions ([#109](https://github.com/AntelopeJS/checkout-com/pull/109))
- Correct webhook configuration checks and move to interface-payment 0.3 ([#111](https://github.com/AntelopeJS/checkout-com/pull/111))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#106](https://github.com/AntelopeJS/checkout-com/pull/106))
- **deps:** Update dependency @antelopejs/core to v1.27.1 ([#107](https://github.com/AntelopeJS/checkout-com/pull/107))

### ✅ Tests

- Drop checks that cannot fail and shorten waits ([#110](https://github.com/AntelopeJS/checkout-com/pull/110))

### ❤️ Contributors

- Antony Rizzitelli

## v0.1.3

[compare changes](https://github.com/AntelopeJS/checkout-com/compare/v0.1.2...v0.1.3)

### 🩹 Fixes

- **payments:** Read the stored card before a payment for a customer ([#105](https://github.com/AntelopeJS/checkout-com/pull/105))

### 🏡 Chore

- **deps:** Update antelopejs packages ([#103](https://github.com/AntelopeJS/checkout-com/pull/103))
- **deps:** Update antelopejs packages ([#104](https://github.com/AntelopeJS/checkout-com/pull/104))

### ❤️ Contributors

- Antony Rizzitelli

## v0.1.2

[compare changes](https://github.com/AntelopeJS/checkout-com/compare/v0.1.1...v0.1.2)

### 📖 Documentation

- Place formal skill TSDoc directly on its declaration ([#70](https://github.com/AntelopeJS/checkout-com/pull/70))
- Describe RULES and name FINDINGS in the moved TSDoc ([#71](https://github.com/AntelopeJS/checkout-com/pull/71))
- Align main TSDoc with SKILL.md output and drop a stale main ([#72](https://github.com/AntelopeJS/checkout-com/pull/72))

### 📦 Build

- Roll out the trunk CI with tooling-configs 0.8.9 ([#65](https://github.com/AntelopeJS/checkout-com/pull/65))
- Adopt tooling-configs 0.10 and its comment rule ([#69](https://github.com/AntelopeJS/checkout-com/pull/69))
- Adopt tooling-configs 0.10.7 and pnpm 10.34.9 with a 24 hour release age ([#73](https://github.com/AntelopeJS/checkout-com/pull/73))
- **ci:** Sync tooling-configs 0.10.12 ([#79](https://github.com/AntelopeJS/checkout-com/pull/79))
- **deps:** Move tooling-configs to 0.10.14 ([#82](https://github.com/AntelopeJS/checkout-com/pull/82))
- **deps:** Move tooling-configs to 0.10.15 ([#83](https://github.com/AntelopeJS/checkout-com/pull/83))
- **deps:** Move core to 1.25 and tooling-configs to 0.10.18 ([#88](https://github.com/AntelopeJS/checkout-com/pull/88))

### 🏡 Chore

- **deps:** Update dependency @antelopejs/core to v1.24.8 ([#74](https://github.com/AntelopeJS/checkout-com/pull/74))
- **deps:** Bump mongodb to 1.8.15 with interface-database 0.4.5 ([#78](https://github.com/AntelopeJS/checkout-com/pull/78))
- **deps:** Update dependency @antelopejs/core to v1.24.9 ([#81](https://github.com/AntelopeJS/checkout-com/pull/81))
- **deps:** Update antelopejs tooling configs ([#80](https://github.com/AntelopeJS/checkout-com/pull/80))
- **deps:** Update dependency @antelopejs/core to v1.24.12 ([#84](https://github.com/AntelopeJS/checkout-com/pull/84))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.16 ([#85](https://github.com/AntelopeJS/checkout-com/pull/85))
- **deps:** Update dependency @types/node to ^22.20.7 ([#87](https://github.com/AntelopeJS/checkout-com/pull/87))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.10.19 ([#86](https://github.com/AntelopeJS/checkout-com/pull/86))
- **deps:** Update antelopejs packages ([#89](https://github.com/AntelopeJS/checkout-com/pull/89))
- **deps:** Update antelopejs packages ([#90](https://github.com/AntelopeJS/checkout-com/pull/90))
- **deps:** Update dependency @antelopejs/payment-subscriptions to v0.0.8 ([#92](https://github.com/AntelopeJS/checkout-com/pull/92))
- **deps:** Update antelopejs tooling configs ([#91](https://github.com/AntelopeJS/checkout-com/pull/91))
- **deps:** Update antelopejs packages ([#93](https://github.com/AntelopeJS/checkout-com/pull/93))
- **deps:** Update dependency @antelopejs/core to v1.25.5 ([#95](https://github.com/AntelopeJS/checkout-com/pull/95))
- **deps:** Update dependency @antelopejs/tooling-configs to ~0.11.0 ([#94](https://github.com/AntelopeJS/checkout-com/pull/94))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.8 ([#96](https://github.com/AntelopeJS/checkout-com/pull/96))
- **deps:** Update antelopejs packages ([#97](https://github.com/AntelopeJS/checkout-com/pull/97))
- **deps:** Update antelopejs packages ([#98](https://github.com/AntelopeJS/checkout-com/pull/98))
- **deps:** Update dependency @types/node to ^22.20.8 ([#99](https://github.com/AntelopeJS/checkout-com/pull/99))
- **deps:** Update pnpm to v10.34.10 ([#100](https://github.com/AntelopeJS/checkout-com/pull/100))
- **deps:** Update dependency @antelopejs/tooling-configs to v0.11.12 ([#102](https://github.com/AntelopeJS/checkout-com/pull/102))

### 🤖 CI

- Re-sync the AntelopeJS pack for the release app ([#67](https://github.com/AntelopeJS/checkout-com/pull/67))
- Stop forwarding the retired RELEASE_GITHUB_TOKEN ([#68](https://github.com/AntelopeJS/checkout-com/pull/68))
- Run the two formal checks through check.mjs ([#101](https://github.com/AntelopeJS/checkout-com/pull/101))

### ❤️ Contributors

- Antony Rizzitelli

## v0.1.1

[compare changes](https://github.com/AntelopeJS/checkout-com/compare/v0.1.0...v0.1.1)

### 📖 Documentation

- **readme:** Adopt the AntelopeJS framework README style ([#59](https://github.com/AntelopeJS/checkout-com/pull/59))

### 📦 Build

- **deps:** Move to tooling-configs 0.7.1 and cap @antelopejs ranges below the next minor ([#61](https://github.com/AntelopeJS/checkout-com/pull/61))
- **deps:** Move to core 1.24.0, mongodb 1.8.4 and interface-database 0.4.1 ([#62](https://github.com/AntelopeJS/checkout-com/pull/62))
- Move to @antelopejs/tooling-configs 0.8 and the three-tier CI ([#63](https://github.com/AntelopeJS/checkout-com/pull/63))

### 🤖 CI

- Run the checks on Windows beside Linux ([#60](https://github.com/AntelopeJS/checkout-com/pull/60))

#### ⚠️ Breaking Changes

- **deps:** Move to tooling-configs 0.7.1 and cap @antelopejs ranges below the next minor ([#61](https://github.com/AntelopeJS/checkout-com/pull/61))

### ❤️ Contributors

- Antony Rizzitelli

## v0.1.0


### 🚀 Enhancements

- Implement interface-payment on Checkout.com ([2f57578](https://github.com/AntelopeJS/checkout-com/commit/2f57578))
- **webhooks:** Report declined captures, voids and failed authentications ([#50](https://github.com/AntelopeJS/checkout-com/pull/50))

### 🔥 Performance

- **refunds:** Read the payment and its actions together in GetRefund ([#55](https://github.com/AntelopeJS/checkout-com/pull/55))

### 🩹 Fixes

- Refuse what the contract refuses, test replayed actions ([7f025bc](https://github.com/AntelopeJS/checkout-com/commit/7f025bc))
- **verify:** List each feature's runtime imports in its covers ([#35](https://github.com/AntelopeJS/checkout-com/pull/35))
- **refunds:** Report an over-refund as InvalidPaymentStateError ([#45](https://github.com/AntelopeJS/checkout-com/pull/45))
- **errors:** Report refused captures and voids as InvalidPaymentStateError ([#54](https://github.com/AntelopeJS/checkout-com/pull/54))
- **saved-methods:** Record a card saved through 3DS ([#40](https://github.com/AntelopeJS/checkout-com/pull/40))
- **saved-methods:** Keep every record when one customer saves cards at once ([#42](https://github.com/AntelopeJS/checkout-com/pull/42))
- **saved-methods:** Prune a detached card's record ([#52](https://github.com/AntelopeJS/checkout-com/pull/52))
- **saved-methods:** Make a card the customer's only once its payer authenticated it ([#57](https://github.com/AntelopeJS/checkout-com/pull/57))

### 💅 Refactors

- Clean the repo with the guardrail pack ([#5](https://github.com/AntelopeJS/checkout-com/pull/5))

### 📖 Documentation

- Document the module, its mapping and its stand-in ([9a39cac](https://github.com/AntelopeJS/checkout-com/commit/9a39cac))
- Capture and cancel refusals, refund not-found, hosted saves from webhooks ([cb2f6a2](https://github.com/AntelopeJS/checkout-com/commit/cb2f6a2))
- **agents:** Simplify repository guidance ([#2](https://github.com/AntelopeJS/checkout-com/pull/2))
- **github:** Send questions and ideas to Discord ([#23](https://github.com/AntelopeJS/checkout-com/pull/23))
- **config:** Say settleTimeoutMs follows captures and voids only ([#36](https://github.com/AntelopeJS/checkout-com/pull/36))
- **agents:** Give the interface-payment range package.json uses ([#56](https://github.com/AntelopeJS/checkout-com/pull/56))

### 📦 Build

- **deps:** Adopt @antelopejs/interface-payment 0.1.0 ([#8](https://github.com/AntelopeJS/checkout-com/pull/8))
- **deps:** Adopt @antelopejs/interface-subscriptions 0.1.0 ([#9](https://github.com/AntelopeJS/checkout-com/pull/9))
- **deps:** Bump @antelopejs/tooling-configs to 0.2.17 ([#15](https://github.com/AntelopeJS/checkout-com/pull/15))
- **deps:** Bump @antelopejs packages to the 2026-11-06 releases ([#32](https://github.com/AntelopeJS/checkout-com/pull/32))
- **deps:** Bump @antelopejs/tooling-configs to 0.3.4 ([#33](https://github.com/AntelopeJS/checkout-com/pull/33))
- Type-check dependency declarations in typecheck, not in build ([#34](https://github.com/AntelopeJS/checkout-com/pull/34))
- **deps:** Bump @antelopejs/tooling-configs to 0.4.0 ([#37](https://github.com/AntelopeJS/checkout-com/pull/37))
- **deps:** Bump @antelopejs/tooling-configs to 0.5.0 ([#38](https://github.com/AntelopeJS/checkout-com/pull/38))
- **deps:** Bump @antelopejs/tooling-configs to 0.5.1 ([#39](https://github.com/AntelopeJS/checkout-com/pull/39))

### 🏡 Chore

- Adopt the guardrail pack from tooling-configs 0.2.0 ([#3](https://github.com/AntelopeJS/checkout-com/pull/3))
- Configure Renovate with the shared preset ([#4](https://github.com/AntelopeJS/checkout-com/pull/4))
- Land the cleanup campaign on main ([#28](https://github.com/AntelopeJS/checkout-com/pull/28))
- **verify:** Remove seeded runs from the verification skill ([#29](https://github.com/AntelopeJS/checkout-com/pull/29))
- **ci:** Remove the weekly mutation caller ([#30](https://github.com/AntelopeJS/checkout-com/pull/30))
- **release:** Prepare the package for its first public release ([#58](https://github.com/AntelopeJS/checkout-com/pull/58))

### ✅ Tests

- **skills:** Add trigger and answer cases for the checkout-com skill ([#47](https://github.com/AntelopeJS/checkout-com/pull/47))
- **live:** Skip refund tests with a stated reason when the sandbox has no balance ([#43](https://github.com/AntelopeJS/checkout-com/pull/43))
- **formal:** Check the webhook acceptance predicate ([#49](https://github.com/AntelopeJS/checkout-com/pull/49))
- **standin:** Refuse a refund on request, not for an amount of 3738 ([#44](https://github.com/AntelopeJS/checkout-com/pull/44))
- **idempotency:** Drive two concurrent payments under one key ([#46](https://github.com/AntelopeJS/checkout-com/pull/46))
- **standin:** Drop amount rules the sandbox does not enforce ([#41](https://github.com/AntelopeJS/checkout-com/pull/41))
- **formal:** Check the saved-method chain under any interleaving ([#51](https://github.com/AntelopeJS/checkout-com/pull/51))
- **verify:** Make the feature map and journeys prove what they claim ([#48](https://github.com/AntelopeJS/checkout-com/pull/48))
- **verify:** Run the journeys against the Checkout.com sandbox when its keys are set ([#53](https://github.com/AntelopeJS/checkout-com/pull/53))

### 🤖 CI

- Call ci-node.yml@v1 ([#31](https://github.com/AntelopeJS/checkout-com/pull/31))

### ❤️ Contributors

- Antony Rizzitelli ([@Upd4ting](http://github.com/Upd4ting))
- Thomasims <thomas@antelopejs.com>

