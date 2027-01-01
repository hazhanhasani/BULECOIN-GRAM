# TON engineering and verification notes

Reviewed on 2 January 2027, Tehran time. The blockchain is **TON**; its native
coin is **Gram (GRAM)**, formerly called Toncoin. BLUEX is a separate jetton:
one BLUEX equals 1,000,000,000 indivisible units. Native Gram pays network
fees in nanograms. The repository name, the master address and the original
logo path remain unchanged.

## Standards and trust boundaries

| Area | Official reference | Project behavior |
|---|---|---|
| Token model | [TEP-74 jetton interface](https://docs.ton.org/contracts/standard/tokens/jettons/api) | Use the exact master address; wallet contracts hold per-owner balances. |
| Metadata | [TEP-64 token metadata](https://github.com/ton-blockchain/TEPs/blob/master/text/0064-token-data-standard.md) | Match name, symbol, 9 decimals and exact original public image URL. Metadata alone cannot authenticate a token. |
| Wallet discovery | [Master wallet derivation](https://docs.ton.org/contracts/standard/tokens/jettons/find), [TEP-89](https://github.com/ton-blockchain/TEPs/blob/master/text/0089-jetton-wallet-discovery.md) | Verify indexed holder wallet addresses through the master getter, then confirm owner and master in wallet data. No claim that every optional extension has been independently audited. |
| Address format | [TEP-2](https://docs.ton.org/foundations/addresses/formats) | Compare exact known mainnet-friendly or raw representations locally. A raw address does not itself encode a mainnet/testnet distinction. |
| Classification | [TON token overview](https://docs.ton.org/contracts/standard/tokens/overview) | Show TonAPI's classification as separate indexer information; a Tonkeeper request is not an approval. |
| Pricing | [STON.fi V2 pool](https://docs.ston.fi/developer-section/dex/smart-contracts/v2/pool) | Verify actual pool reserves and the identities of the router-owned pTON/BLUEX wallets. Router wallet balances represent more than this individual pool. |
| Payment design | [Jetton payments](https://docs.ton.org/applications/payments/jettons) | No payment is implemented here. A future processor must verify recipient wallet identity, sender notification and transfer outcome, masterchain finality and durable idempotency before crediting any order. |

## Read-only checks

Use Node.js 22.12 or later:

```sh
node --test tests/*.test.mjs
node tools/check.mjs master wallets pool
```

The `wallets` check retrieves master and wallet code BOCs, downloads the
two exact pinned catalog fixtures, requires their published SHA-256 digests,
then demands byte-for-byte agreement. For every current holder it checks
`get_wallet_address(owner)`, `get_wallet_data()`, the reported owner,
master, raw and decoded balance, and the wallet-code serialization. It
compares the sum of all validated balances with issued supply using
`BigInt`. The current bound is 32 holder wallets; above that bound the check
stops explicitly and needs paginated, same-state reconciliation. It will
not report partial data as the complete supply. Getter reads are snapshots
from public providers, not cryptographic state proofs; concurrent transfers,
provider lag or alternative BOC serialization can cause a conservative
failure. Recheck evidence before interpreting a mismatch.

The `pool` check compares STON indexed reserves with raw and decoded
`get_pool_data()`, checks the precise router and wallet addresses, and
validates that the two wallets point to the identified pTON 2.1 and BLUEX
masters. It does not interpret router-wide balances as local reserves.

No API key or seed phrase is needed. A TonAPI developer key can optionally
authenticate server-side reads and improve limits, subject to the provider's
plan. It is not a wallet key, cannot mint BLUEX or approve a registry listing,
and must never be embedded in the static site, committed to Git or printed
in logs. This project does not use or require an authenticated key. The
[official TonAPI authorization policy](https://docs.tonapi.io/tonapi#authorization)
allows unauthenticated callers approximately one request every four seconds.
The CLI and each running browser page serialize TonAPI requests and enforce
at least 4.25 seconds between starts, including retries in the CLI. They
respect Retry-After; a long cooldown stops requests rather than retrying
early. STON.fi is a separate provider. Browser refreshes schedule the next
cycle only after completion. No application can enforce a provider's
per-IP quota across other independent clients.

The exact 100-million supply check is an observed baseline and an intentional
drift guard, not a promise of invariant supply: valid burns can reduce it.
A drift failure requires a new chain observation and review, not an
automatic conclusion that a security exploit occurred.

## Exact official fixture provenance

At inspection, the existing master and returned wallet code matched the
official TON ABI catalog's Tolk Jetton 2.1 fixture bytes at revision
[7dc57067d85c95dc25c09ccaaf108eaba62f6303](https://github.com/ton-blockchain/abis/tree/7dc57067d85c95dc25c09ccaaf108eaba62f6303/data/jettons/jetton_2_1):

| Fixture | Bytes | SHA-256 of BOC file |
| --- | ---: | --- |
| [JettonMinter.boc](https://github.com/ton-blockchain/abis/blob/7dc57067d85c95dc25c09ccaaf108eaba62f6303/data/jettons/jetton_2_1/testdata/JettonMinter.boc) | 1591 | `4846a1ca50e443f1e85cb7f28225f5e656e15bc9bd1e3013daf30117e8c7d7dc` |
| [JettonWallet.boc](https://github.com/ton-blockchain/abis/blob/7dc57067d85c95dc25c09ccaaf108eaba62f6303/data/jettons/jetton_2_1/testdata/JettonWallet.boc) | 708 | `a5d5b08df7c606e4e8c983f607f1c37440a5f2d42c32df6867af3ca7b91ceb18` |

The historical official **Acton v1.1.0** embedded Tolk jetton template
compiled both BOCs exactly: the fresh build, pinned catalog fixtures and
provider-returned deployed code bytes all agree. See the [machine-readable
build evidence](../verification/jetton-v21-source-evidence.json) (SHA-256
`d71de90b9b0d97e0342046dbb0c8c536c5a4032825c0b989ae1e65eca716a2b9`).
The current v1.2.1 template instead produces different cell hashes. Do not
equate latest-template builds with deployed bytes. This repository does not
redeploy or migrate the existing identity; live getters show minting disabled
and current/pending administrators absent.

### Reproduce historical source build

Use the verified official [Acton v1.1.0 release](https://github.com/ton-blockchain/acton/releases/tag/v1.1.0),
Linux x86_64 archive SHA-256
`c2e640eacbb5b6ece1c343cab2ab6d2db74643d0706777aad181ed7e6e1bfc16`,
version `1.1.0 (9cf4d1f 2026-05-22)` (tag commit
`9cf4d1f410267178e943daf32b44353d99ddb6db`). In a clean disposable directory:

```sh
acton --version
acton new --template jetton --name bluex-reference --license MIT bluex-reference
cd bluex-reference
acton build --clear-cache --info
acton test --color never
```

The generated source hashes are in the evidence JSON. The official template
suite passed 48 tests in six files, spanning administrator/governance,
bounce handling, gas, protocol validation, state initialization and
transfer/burn. Compare the generated master and wallet BOCs against the
above SHA-256 hashes and pinned catalog fixtures. This is a local reference
build, with no connection to real wallets and no deployment.

## Reproduce the local fixture simulation

The project [revocation regression patch](../tests/fixtures/jetton-v21-revocation-test.patch)
has SHA-256 `563b54b0ff57912dcb3225f1a9e7f2dc32549893003b0bf428bac597e0945a71`.
Use the official Acton v1.2.1 release binary for Linux x86_64 from
[its release page](https://github.com/ton-blockchain/acton/releases/tag/v1.2.1),
verifying the Linux archive SHA-256
`490d6763dcfe148e9c8346e3d56c398e950552d329a768b7e9168d4dd54afe3f`
against the intended release artifact before execution.

With the project already cloned, run the following in a disposable local clone
of the official catalog:

```sh
PROJECT=/absolute/path/to/BULECOIN-GRAM
git clone https://github.com/ton-blockchain/abis.git
cd abis
git checkout --detach 7dc57067d85c95dc25c09ccaaf108eaba62f6303
git apply "$PROJECT/tests/fixtures/jetton-v21-revocation-test.patch"
acton test --color never data/jettons/jetton_2_1/tests
```

Four original official tests and the added local regression passed with the
verified binary. The added test exercises synthetic minting of 100 million
BLUEX-equivalent units, nomination and revocation, rejection of former
administrator minting, nomination, metadata and code changes, rejection of
the former pending administrator claim, and rejection of a forged burn.
Supply, metadata, wallet code and administrator state are checked afterward.
The test uses synthetic local accounts only and broadcasts no transaction.

This is meaningful regression evidence for the exact official fixture, not an
exhaustive independent smart-contract audit, security certification, or proof
of the production state transitions. Registry approval remains a separate
decision. See [the dated live evidence](../VERIFICATION-EVIDENCE.md).
