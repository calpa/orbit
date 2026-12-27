# Architecture: where the escrow contract sits in x402

> **Day-0 historical note (2026-12-19).** Superseded by [architecture.md](architecture.md) as the
> system description; kept for the decision trail behind the escrow choice.

Day-0 note, 2026-12-19. It decides where a Soroban contract sits in an x402 v2
payment on Stellar: the task escrow chosen for OrbitGuard, and, as a side case, an
agent policy vault. Nothing is integrated yet. The decision rests on the recorded
run in `spike/x402/`, the x402 v2 specification (x402-foundation/x402 at `6025422`)
and the published packages `@x402/*` 2.34.0.

## Decision

A stock x402 payment on Stellar is a payer-signed `transfer` on the token,
submitted by a facilitator that pays the fee. Stock facilitators settle nothing
else, so the standard `exact` payment cannot call the escrow. At most the escrow
can be the `from` of the transfer (option B), which covers release only.

The recommendation keeps the x402 wire protocol and changes the payment method
behind it:

- publish a Stellar binding of x402 v2's `auth-capture` scheme in which the
  client's authorization is a signed invocation of the escrow's `fund`;
- run our own facilitator that verifies and submits it with sponsored fees, the
  way the reference facilitator does for `transfer`;
- let the escrow contract be the only place that decides whether money moves.

Stock `exact` payments keep working next to it.

## 1. What the standard flow is (measured)

From `spike/x402/evidence/hosted-facilitator/`, 2026-12-19.

| Step | What happens | Who signs | Who pays |
| --- | --- | --- | --- |
| 402 | `GET /protected` without payment. The `PAYMENT-REQUIRED` header lists `scheme: exact`, `network: stellar:testnet`, `amount: 100000` (0.01 USDC), `asset` (USDC contract), `payTo`, `maxTimeoutSeconds: 300`, `extra.areFeesSponsored: true`. | | |
| Payment | Client sends `PAYMENT-SIGNATURE`: an unsigned transaction with one `invokeHostFunction` operation, `transfer(payer, payTo, 100000)` on the USDC contract, and one authorization entry. The envelope's source is a placeholder and its fee bid (16829 stroops) is discarded. | payer, over the authorization entry (nonce and expiry ledger included) | |
| Verify | Server posts payload and requirements to the facilitator's `/verify`: `isValid: true`. | | |
| Settle | Server posts the same pair to `/settle`. The facilitator rebuilds the transaction with its own account as source, signs and submits it: 11821 stroops, one operation. | facilitator | facilitator |
| 200 | Response carries the content and a `PAYMENT-RESPONSE` header with the transaction hash. | | |
| Replay | The same `PAYMENT-SIGNATURE` again: verify answers `invalid_exact_stellar_payload_simulation_failed`, 402. | | |

Transaction `f8b063f6bf0a8148282723ff7251da96d0390055366da1118e19c4bd38cbe801`
(ledger 6323332) was produced by the x402.org facilitator;
`7314eaf8a2ca5ab3b7b793c0a9a8aa0d85f061a0302a79ce7a1b4d2a52c1d5b4`
(ledger 6323334) by the self-hosted one. Both produced the same two effects.

## 2. The constraint

The Stellar `exact` scheme fixes what a payment can be. A facilitator MUST enforce
(`specs/schemes/exact/scheme_exact_stellar.md` in the x402 repository):

- exactly one `invokeHostFunction` operation (line 115);
- the function is `"transfer"` with three arguments, on the `requirements.asset` contract (line 118);
- the authorized invocation has no sub-invocations (line 129);
- the facilitator's address is the transaction source at settlement (line 174).

The published reference implementation rejects everything else. In `@x402/stellar`
2.34.0, `dist/esm/exact/facilitator/index.mjs`: any sub-invocation under the
authorized call returns `invalid_exact_stellar_payload_has_subinvocations`
(lines 559-563), and a payer that is not counted as signed returns
`invalid_exact_stellar_payload_missing_payer_signature` (lines 567-574). A payer
counts as signed when its credential's signature is not void
(`dist/esm/chunk-DQMAQPVU.mjs:152-158`). The same file carries
`…_wrong_function_name`, `…_wrong_asset`, `…_wrong_amount`,
`…_wrong_recipient`, `…_multiple_transfers`, `…_unsupported_credential_type` and
`…_event_not_transfer`. OpenZeppelin's hosted facilitator is the same:
`relayer-plugin-x402-facilitator` at `310480b`, `src/stellar/verify.ts:225-230`,
requires the invoked contract to be the asset and the function to be `transfer`.

Consequence: a payment payload that calls the escrow is rejected by every stock
facilitator, as the root call (wrong function) or nested under the transfer
(sub-invocation). The escrow can only appear in two places: as the `from` of the
`transfer`, or behind a payment method we define ourselves.

## 3. Options

### A. Escrow outside x402

Use stock `exact` for everything. The escrow's `accept` and `refund` are plain
SEP-41 transfers sent by whoever calls them. x402 serves pay-per-request from an
agent's own balance.

Works today with no new code. It does not put the escrow in x402: a payer cannot
fund a task through a payment, and an escrow-paid agent is paid outside the
protocol. Dead end for the goal, valid fallback for ordinary API payments.

### B. Escrow as a contract-account payer inside stock `exact`

The `from` of the `transfer` is the escrow contract. Soroban asks such a contract
to authorize through `__check_auth`, where the escrow verifies a payer signature
and its own rules.

What makes it feasible:

- The scheme allows it: auth-entry signing "supports both C-accounts and
  G-accounts" (`scheme_exact_stellar.md:219`).
- `__check_auth` may change the contract's own state, so the task state can
  advance when a release is authorized. Stellar's Complex Account example
  (https://developers.stellar.org/docs/build/smart-contracts/example-contracts/complex-account)
  states that `__check_auth` "can only be called by the Soroban environment in
  response to a call to `require_auth`" and that this "makes it safe to write to
  the account contract storage from `__check_auth`", with a running spending
  total as its example.
- The reference facilitator does not exclude such a payer: it counts the payer as
  signed when the credential's signature is not void
  (`chunk-DQMAQPVU.mjs:152-158`, `facilitator/index.mjs:567-574`) and leaves the
  content of that signature to `__check_auth`. The client has to put its
  signature material into the field. Whether a stock facilitator then settles it
  was not tested.
- OpenZeppelin documents the same pattern for its Smart Account: policies
  attached to context rules, including a `spending_limit` policy, and an Agent
  Wallet guide that pays x402 through a facilitator with such an account.

Limits:

- The payment is one `transfer` out of the escrow. `fund` (payer into escrow) has
  no place in the same scheme, so this covers release, not escrow.
- The escrow call cannot be wrapped: any sub-invocation under the transfer is
  rejected (`facilitator/index.mjs:559-563`), so every rule runs inside
  `__check_auth`. That works, but it couples the task state machine to the
  authorization path.
- Stock facilitators check that the simulation emits only the expected transfer
  events. A silent `__check_auth` passes; that is an implementation detail of
  each facilitator, not a rule of the protocol.
- Contract-account payers cost more resource fee. OpenZeppelin's guide: "Smart-account payers need far more resource fee than classic accounts, so check that your facilitator's fee cap allows them."

Not tested in this spike.

### C. Escrow-aware payment method with our own facilitator

The protocol leaves room for it:

- Schemes and their per-network bindings are open sets
  (`specs/x402-specification-v2.md:283`).
- `auth-capture` is the scheme with a lifecycle: `authorize`, `capture`, `void`,
  `refund`, `reclaim`, with a default `escrow` flow of settle, resource, settle
  (`specs/schemes/auth-capture/scheme_auth_capture.md:19-40`). It has an EVM
  binding only (line 92) and states what a network binding must define (line 79).
- Resource servers may delegate to a facilitator "or host the endpoints
  themselves" (`x402-specification-v2.md:305`). This spike ran one.
- For a policy vault instead of an escrow, `assetTransferMethod` "identifies how
  value is authorized or moved for a mechanism" and is mechanism-defined
  (`x402-specification-v2.md:287`); clients must skip methods they do not
  implement (line 291).
- The installed `@x402/*` 2.34.0 packages contain no `auth-capture` code, so the
  binding is ours to write: a client class, a server class and a facilitator
  class against the same `SchemeNetwork*` interfaces the Stellar `exact` classes
  implement.

### Comparison

| | A: outside x402 | B: contract-account payer | C: own payment method |
| --- | --- | --- | --- |
| Stock x402 agents can pay into the escrow | no | partially (release only) | only agents that add our client class |
| Escrow state advances with the payment | no | inside `__check_auth` | yes, in the contract's own functions |
| Own facilitator | no | no | yes |
| New code | none | contract only | contract, three scheme classes, facilitator |
| Stock facilitators usable | yes | unverified (passes the reference checks by code reading) | no |

## 4. Recommended design (option C)

### Payment method

Scheme `auth-capture` on `stellar:testnet` and `stellar:pubnet`, with
`extra.paymentFlow: "escrow"` and `extra.escrow` naming the escrow contract. The
task's delivery and review deadlines appear in `extra`; the review deadline is the
scheme's `captureDeadline`.

### Client authorization format

The same as `exact`: one unsigned transaction with one `invokeHostFunction`
operation, this time `escrow.fund(task_id, worker, amount, delivery_deadline,
review_deadline)`, with the authorization entries the client obtained by
simulating that call and signed. Reusing Soroban authorization entries instead of
a new signed-message format buys four things:

- replay protection through host nonces and a ledger expiry, which this spike saw
  reject a repeated header;
- no signature code in the contract: `fund` calls `payer.require_auth()` and the
  host does the rest;
- any wallet that signs auth entries can be a payer;
- the facilitator path (rebuild with the facilitator as source, simulate, submit,
  poll) is the reference implementation with one check swapped.

### Facilitator

`/verify` keeps the reference checks (one operation, address credentials,
expiration bounded by `maxTimeoutSeconds`, facilitator address absent) and
replaces the invocation check: contract equals `requirements.extra.escrow`,
function is `fund`, arguments match the requirements (worker is `payTo`, amount
is `requirements.amount`, the task id is unused), and the simulation emits one
transfer of `amount` from payer to escrow and the task-created event. `/settle`
submits. `/supported` advertises `auth-capture` for the Stellar networks.

### Lifecycle after the payment

`deliver`, `accept` and `refund` run outside x402 as ordinary transactions. The
scheme allows a binding to "relay only the collect settle … and leave later
lifecycle operations out of band" (`scheme_auth_capture.md:50`), so no
server-consent mechanism is needed in the first version.

```mermaid
sequenceDiagram
  participant P as Payer (x402 client)
  participant S as Resource server (agent endpoint)
  participant F as OrbitGuard facilitator
  participant E as Escrow contract
  P->>S: POST /tasks, no payment
  S-->>P: 402, PAYMENT-REQUIRED (auth-capture, escrow, deadlines)
  P->>P: simulate escrow.fund, sign the authorization entries
  P->>S: POST /tasks with PAYMENT-SIGNATURE
  S->>F: POST /settle (authorize)
  F->>E: fund(task), facilitator pays the fee
  F-->>S: success, transaction
  S->>S: run the task
  S->>E: deliver(task)
  S-->>P: 200, result, PAYMENT-RESPONSE
  P->>E: accept(task): Released
  Note over E: or anyone calls refund(task) after a deadline: Refunded
```

## 5. The task escrow contract (input for the build)

### States

| State | Meaning |
| --- | --- |
| Funded | the payer's amount is in the escrow, waiting for delivery |
| Delivered | the worker delivered before the delivery deadline |
| Released | the payer accepted; the worker has the amount |
| Refunded | a deadline passed; the payer has the amount back |

```mermaid
stateDiagram-v2
  [*] --> Funded: fund
  Funded --> Delivered: deliver (by the delivery deadline)
  Funded --> Refunded: refund (delivery deadline passed)
  Delivered --> Released: accept (by the review deadline)
  Delivered --> Refunded: refund (review deadline passed)
  Released --> [*]
  Refunded --> [*]
```

### Functions and rules

| Function | Caller | Requires | Effect |
| --- | --- | --- | --- |
| `fund(task_id, worker, amount, delivery_deadline, review_deadline)` | payer, through `payer.require_auth()`; relayed by the facilitator or sent directly | `task_id` unused, `amount` above zero, both deadlines in the future, delivery before review | transfers `amount` from payer into the escrow, stores the task, Funded |
| `deliver(task_id, reference)` | worker | Funded, now at or before the delivery deadline | Delivered |
| `accept(task_id)` | payer | Delivered, now at or before the review deadline | transfers `amount` to the worker, Released |
| `refund(task_id)` | anyone | Funded with the delivery deadline passed, or Delivered with the review deadline passed | transfers `amount` back to the payer, Refunded |

Rules, each of which is one unit test:

1. Money leaves the escrow only through `accept` (to the worker) or `refund` (to the payer), always the full `amount`.
2. A task is funded once. `fund` on an existing id fails before any transfer.
3. `accept` pays once: the state must be Delivered.
4. Deadline refunds are permissionless, so nobody can keep a payer's funds by inaction.
5. Time is `env.ledger().timestamp()`.
6. No facilitator, server or admin address has a role in the contract.
7. Every transition emits an event with the task id.

### Open questions

- **Refund after an unreviewed delivery is payer-favourable.** The rule above
  encodes "refund when a deadline passes" for both deadlines. A payer who never
  reviews keeps the work and gets the money back. Alternatives: release to the
  worker when the review deadline passes, or a dispute step. This needs a
  decision before the contract is built.
- **Fees on lifecycle calls.** `deliver`, `accept` and `refund` are plain
  transactions, so the caller pays the fee. On mainnet the worker and the payer
  need XLM, or a sponsor. Relaying `deliver` for an agent is where the scheme's
  "server consent" requirement would apply.
- **Storage rent.** A task entry must stay alive until Released or Refunded. Fund
  it with a long lease at `fund` and add a permissionless `extend(task_id)`, or
  an expired entry strands the funds.
- **Partial amounts, tips, multiple deliverables** are out of the first version.

## 6. Risks

1. **Adoption.** Only clients that ship our client class can pay through the
   escrow. Generic x402 agents skip the option. Advertise stock `exact` next to it.
2. **Operating a facilitator.** It pays fees (0.0011821 XLM for the hosted
   settlement in this spike), needs funded accounts and an RPC, and one account
   carries one in-flight transaction at a time. The reference implementation adds
   channel accounts and fee bumps for throughput.
3. **Security boundary.** The facilitator can censor or delay, never move funds
   on its own, as long as rule 6 holds and every transfer out is authorized by
   the payer or by a deadline.
4. **Cost of an escrow invocation.** `fund` does a transfer plus storage writes,
   so its resource fee is higher than a bare transfer and the facilitator's
   `maxTransactionFeeStroops` must allow it. Unmeasured.
5. **Spec maturity.** `auth-capture` is at v1.1 (2026-08-18) with an EVM binding
   only. The TypeScript packages carry no support for it yet.
6. **Testnet.** The public testnet resets periodically, which wipes accounts and
   contracts, and testnet USDC is scarce: Circle's faucet needs an interactive
   browser and the order book is thin.
7. **Hosted facilitators are not a contract.** x402.org's facilitator answered
   without an API key on the day of the run and is documented as testnet-only;
   OpenZeppelin's returned 401 anonymously.

## 7. Not tested in this spike

A contract-mediated payment payload, contract-account payers (option B), the
resource cost of an escrow call, fee bumps and channel accounts, `auth-capture`
or `upto` in the TypeScript packages, and `stellar:pubnet`.
