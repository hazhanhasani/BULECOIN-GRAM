# BlueCoin (BLUEX)

BlueCoin (BLUEX) is a fixed-supply TON Jetton with a small STON.fi pool. Review [the dated contract, market and distribution evidence](VERIFICATION-EVIDENCE.md) before relying on any figure.

## Mainnet

- Jetton Master: `EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ`
- Symbol: `BLUEX`
- Decimals: `9`
- Supply at the latest check: `100,000,000 BLUEX`
- Minting: disabled according to the master getter
- Ownership/admin: revoked
- STON.fi V2 pool: `EQAJTo3VcLriSaMj-HdTzeEX6NJoQCyzG59bdvMW0k9956WX`

## Verification

[Request #6222](https://github.com/tonkeeper/ton-assets/pull/6222) and [request #6529](https://github.com/tonkeeper/ton-assets/pull/6529) both closed without a merge. TonAPI returned `verification: none` at the January 2027 check. Token recognition, a pool ratio, an indexed price and registry approval are separate signals.

## Website

[Site source](site/) · [GitHub Pages address](https://hazhanhasani.github.io/BULECOIN-GRAM/) · [Deployment workflow](.github/workflows/pages.yml). Configure GitHub Pages to use GitHub Actions. Keep the original repository name and image path because the master references that exact location.

The site separates the reserve ratio from the indexed USD price. Each source can fail independently. Missing data clears the relevant fields.

## Reproduce the checks with Node.js 22 or newer

- `node --test tests/*.test.mjs` runs offline regression tests.
- `node tools/check.mjs master pool public` compares the master, admin, pool, indexed data, public PNG and deployed site. Omit the arguments for local checks only.
- [Historical token snapshot](AUDIT.md) and [historical pool snapshot](STON-POOL-AUDIT.md) preserve dated observations. A passing check cannot grant registry approval.

## Tokenomics

`TOKENOMICS.md` remains a planning document. Detailed allocation and utility should be treated as draft until explicitly finalized and published.

## BNB Smart Chain (BSC) — testnet implementation

A paused, zero-supply wrapped representation (**wBLUEX**) is under development in [`contracts/bsc/`](contracts/bsc/). **No BSC deployment, bridge, collateral proof or redemption has been completed.** The TON Jetton remains the canonical BLUEX token; this implementation cannot be marketed as a live asset.

See [BSC integration and security plan](docs/BSC-LAUNCH.md).

## GPU work payments

[Direct customer payment design and offline preview](docs/GPU-REWARDS.md). No live claims or new issuance.
