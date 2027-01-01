<div align="center">
  <img src="./bluecoin-logo.png" width="92" height="92" alt="BlueCoin logo">
  <h1>BlueCoin · BLUEX</h1>
  <p>A community jetton on <strong>TON mainnet</strong> · native coin: Gram (GRAM)</p>
  <p>
    <a href="https://hazhanhasani.github.io/BULECOIN-GRAM/"><strong>Project site</strong></a> ·
    <a href="https://tonviewer.com/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ">Tonviewer</a> ·
    <a href="https://app.ston.fi/pools/EQAJTo3VcLriSaMj-HdTzeEX6NJoQCyzG59bdvMW0k9956WX">STON.fi pool</a> ·
    <a href="VERIFICATION-EVIDENCE.md">Verification report</a> ·
    <a href="https://github.com/tonkeeper/ton-assets/pull/7205">Tonkeeper request #7205</a>
  </p>
  <p>
    <a href="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/bluex-audit.yml"><img alt="Master checks" src="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/bluex-audit.yml/badge.svg?branch=main"></a>
    <a href="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/ston-pool-audit.yml"><img alt="Pool checks" src="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/ston-pool-audit.yml/badge.svg?branch=main"></a>
    <a href="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/registry.yml"><img alt="Registry checks" src="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/registry.yml/badge.svg?branch=main"></a>
    <a href="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/browser.yml"><img alt="Website tests" src="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/browser.yml/badge.svg?branch=main"></a>
    <a href="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/pages.yml"><img alt="Site deployment" src="https://github.com/hazhanhasani/BULECOIN-GRAM/actions/workflows/pages.yml/badge.svg?branch=main"></a>
  </p>
</div>

## Identify BLUEX

Use the [address checker](https://hazhanhasani.github.io/BULECOIN-GRAM/#contract) in English or Persian. It compares the full EQ, UQ or raw address in your browser. The [market dashboard](https://hazhanhasani.github.io/BULECOIN-GRAM/#market) refreshes reserves and indexed prices 60 seconds after a completed refresh when open.

Compare the **entire jetton master address** before using any token named BlueCoin. The master identifies the asset. A holder’s jetton wallet and the exchange pool have different addresses. BLUEX is not the native Gram (GRAM).

```text
EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ
```

| Property | Recorded value | Check independently |
| --- | --- | --- |
| Network | TON mainnet only | [Explorer](https://tonviewer.com/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ) |
| Name and ticker | BlueCoin · BLUEX | [Metadata](https://tonapi.io/v2/jettons/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ) |
| Precision | 9 decimals · 1 BLUEX = 1,000,000,000 base units | [Identity record](verification/BLUEX.yaml) |
| Observed issued supply (valid burns may reduce it) | 100,000,000 BLUEX | [Master response](https://tonapi.io/v2/blockchain/accounts/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ/methods/get_jetton_data) |
| Minting and control | Minting disabled, no active or pending administrator | [Next administrator](https://tonapi.io/v2/blockchain/accounts/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ/methods/get_next_admin_address) |
| Market | BLUEX / GRAM on STON.fi V2 | [Pool API](https://api.ston.fi/v1/pools/EQAJTo3VcLriSaMj-HdTzeEX6NJoQCyzG59bdvMW0k9956WX) |

## What the data means

**2 January 2027, Tehran time.** Three addresses held BLUEX, including one exchange contract. One address held about 99.993% of the supply. The pool contained about 5 GRAM and 6,960 BLUEX, with approximately $7 of total reported liquidity. Prices can move sharply on small swaps. Check the [holder list](https://tonapi.io/v2/jettons/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ/holders?limit=10&offset=0) and pool before making a decision.

- **Pool ratio** divides the two reserves. The amount a trader receives depends on order size, fees and available liquidity.
- **Indexed USD price** comes separately from [TonAPI](https://tonapi.io/v2/rates?tokens=EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ&currencies=usd,ton). A zero response appears as “No quote”.
- **Registry status** is separate from pricing. On 2 January 2027, TonAPI reported `none`.

## Tonkeeper submission

[Track request #7205](https://github.com/tonkeeper/ton-assets/pull/7205) for the maintainers’ decision. The request adds [one BLUEX identity file](https://github.com/hazhanhasani/ton-assets/blob/15d723f51fc8c5fa7899c2128a0c7979f020cddf/jettons/BLUEX.yaml). Earlier requests [#6222](https://github.com/tonkeeper/ton-assets/pull/6222) and [#6529](https://github.com/tonkeeper/ton-assets/pull/6529) closed without a merge. Our checks cover the proposed data. Only the registry maintainers can approve inclusion.

> [!IMPORTANT]
> The official site reads public data and compares addresses locally. It never needs a seed phrase, wallet connection or activation payment. There is no live mining, rewards claim or redemption service here.

## Repository guide

| Path | Purpose |
| --- | --- |
| [site](site/) | English and Persian website, local comparison and market display |
| [verification/BLUEX.yaml](verification/BLUEX.yaml) | Copy of the metadata submitted in #7205 |
| [VERIFICATION-EVIDENCE.md](VERIFICATION-EVIDENCE.md) | Dated contract, indexer and pool observations with direct sources |
| [docs/TON-STANDARDS.md](docs/TON-STANDARDS.md) | Current TON standards, exact official BOC fixture identity, wallet reconciliation and local simulation |
| [TOKENOMICS.md](TOKENOMICS.md) | Proposed allocations. Actual balances are on chain. |
| [docs/GPU-REWARDS.md](docs/GPU-REWARDS.md) | Design and offline cost preview for paying providers in existing BLUEX |
| [tests](tests/) | Regression tests with deterministic fixtures |

## Run the checks

Use Node.js 22.12 or newer. The local checks do not require a wallet, credentials or a package install.

```sh
node --test tests/*.test.mjs
node tools/check.mjs
```

For external checks, run the following command against the current main branch. It reads the master, pool and public website. It never broadcasts a transaction.

```sh
node tools/check.mjs master wallets pool public
```

The [browser tests](tests/browser.py) exercise eight viewport widths per language, copying, address checks, unavailable data and recovery with local fixtures. To run them with Google Chrome installed, use a Python 3.12 virtual environment and run `python -m pip install playwright==1.62.0` followed by `python tests/browser.py`. The [registry workflow](.github/workflows/registry.yml) compares the project YAML with the submitted commit before running the upstream generator on the pinned base revision.

After changing the stylesheet, market module or browser code, run `node tools/site-assets.mjs` to update the URLs in the site source. The build checks that each revision matches the linked content. The master’s original PNG URL remains unchanged.

To preview the site, run `python3 -m http.server 8080 --directory site` and open [localhost](http://localhost:8080/). Use [GitHub Actions](.github/workflows/pages.yml) as the Pages source. Keep the spelling of `BULECOIN-GRAM`, the `main` branch and [bluecoin-logo.png](https://raw.githubusercontent.com/hazhanhasani/BULECOIN-GRAM/main/bluecoin-logo.png) stable because the master references that exact path.

Project checks verify observed responses. The deployed code matches official pinned Tolk Jetton 2.1 BOC fixtures byte-for-byte; all three current holder wallet identities and exact balances reconciled against the master. The historical official Acton v1.1.0 source build matches both BOCs exactly; 48 template tests and five additional official-plus-project fixture tests passed. The latest template has different bytes. These checks are not a formal security audit. For details and reproduction, see the [TON standards and engineering notes](docs/TON-STANDARDS.md) and [evidence report](VERIFICATION-EVIDENCE.md).
