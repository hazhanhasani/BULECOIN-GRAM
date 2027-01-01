# Paying providers in existing BLUEX

This is a design and offline cost preview. No mining program, wallet service or distribution contract is active. The jetton master reports minting disabled.

## Direct buyer payment

1. A real buyer orders a specific output, such as a batch of renders. The buyer agrees to a price in existing BLUEX and covers the network transfer fee in GRAM. This requires a buyer who already has the funds or can obtain them. The issuer has no automatic payment obligation.
2. Before work starts, show the provider the exact task, agreed amount, payment timing, thin liquidity and electricity costs. Use opt-in participation, a stop control and resource limits. Only run a preapproved workload on non-sensitive inputs, with no arbitrary customer executables.
3. Validate completed outputs independently and confirm both wallet owners. An accepted job becomes payable once. Combine small jobs for the same buyer and provider so a single payment can cover multiple jobs.
4. The buyer reviews the destination, amount and network fee in their own wallet. Before marking a job paid, verify actual delivery of the correct master, amount and recipient against the chain. Reconcile failed or bounced transfers before any retry. Follow the [official jetton payments guidance](https://docs.ton.org/applications/payments/jettons): validate the master-derived recipient jetton wallet, authenticate the notification source, compare integer base units, require masterchain finality and deduplicate credited transactions in a durable ledger. A symbol or notification alone is insufficient.

This arrangement depends on buyer payment. Before live use, design fraud controls, non-payment protection and dispute resolution. Hosting, verification, operation and any escrow or deployment have costs. If there is no sponsor or funded buyer, keep paid work disabled. A reward transfer creates no exchange volume. Never tie rewards to trades, wallet counts or manufactured volume.

## Local review

Run `node tools/plan-rewards.mjs < /path/to/private-job-export.json` with a trusted, audited single-buyer export. Keep the export outside this repository. Use raw basechain addresses and positive strings in indivisible units (1 BLUEX = 1,000,000,000 units). This example uses placeholders.

```json
{
  "customer": "0:<64 hex digits of buyer>",
  "budget": "3000000000",
  "jobs": [
    {"id":"render-001","provider":"0:<64 hex digits of provider>","amount":"1000000000","consented":true,"accepted":true,"paid":false}
  ]
}
```

The preview checks raw address syntax, whole units, customer budget, flags and duplicates within one batch. It cannot verify identities, job completion, consent, available funds or prior payments from a file. It has no persistent ledger and signs nothing. Production needs authenticated records, a unique job ledger across batches, payment reconciliation and explicit buyer approval.

## Alternative with inventory

A funded distributor can allocate existing BLUEX to claimants. [Ton Console terms](https://docs.tonapi.io/tonconsole/jettons/airdrop) describe deployment costs paid by the deploying wallet and claim costs paid by recipients. Disclose all charges before the user commits. This route needs a sponsor if the issuer will spend nothing. Do not charge a claim fee for a token with no realistic exit without clear, prior disclosure of the risk.
