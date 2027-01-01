# BlueCoin (BLUEX) on TON

**Checked 2 January 2027, Tehran time (1 January UTC).** These observations describe the responses at inspection time. They are project checks, with no independent security audit or endorsement implied. Open the sources for fresh values.

## Contract identity

| Field | Observation |
| --- | --- |
| Master | [EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ](https://tonviewer.com/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ) |
| Raw master | `0:947208b54f4cd23af44820ce2e723f37188db1a93c6b2e1680970687f2d3b0f6` |
| Name, symbol, decimals | BlueCoin, BLUEX, 9 |
| Issued supply | 100,000,000 BLUEX (100000000000000000 indivisible units) |
| Master getters | Exit code 0, mintable false, administrator null, next administrator null |
| [TonAPI record](https://tonapi.io/v2/jettons/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ) | 3 holders, verification `none` |
| [Original PNG](https://raw.githubusercontent.com/hazhanhasani/BULECOIN-GRAM/main/bluecoin-logo.png) | File SHA-256 `54144bf546ffb198d575bf86dddc12ded80ce6378941c876a24beba3e1019190` |

Read [get_jetton_data](https://tonapi.io/v2/blockchain/accounts/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ/methods/get_jetton_data) and [get_next_admin_address](https://tonapi.io/v2/blockchain/accounts/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ/methods/get_next_admin_address) directly. These checks cover published contract behavior. The project supports only the TON mainnet master identified above. Its source code is absent from this repository, so these checks cannot establish correctness of all paths in the deployed program.

### Added exact code and holder verification

A later read-only check on 2 January 2027 (Tehran) matched the active
master BOC (1591 bytes) and wallet BOC returned by the master (708 bytes)
byte-for-byte against the pinned official Tolk Jetton 2.1 ABI catalog.
A secondary TON Center read-only observation reported active account
state at logical time `103276992000014`, successful master getter,
supply `0x16345785d8a0000`, mintability zero and no administrator.
Its master/wallet BOCs were 1595/712 bytes: after validating the CRC32C
trailers and removing only the serialization flag and four-byte trailers,
they matched the same official and compiled bytes. This is a second
provider's corroborating observation, not a cryptographic state proof.

The three indexed owner addresses independently matched their
master-derived jetton wallets and each wallet reported the expected
owner, BLUEX master and exact base-unit balance. The validated balances
sum to 100000000000000000, matching the master’s issued supply. The
STON V2 getter and index also matched exactly, with token0 resolving to
the pTON master and token1 to BLUEX, both owned by the expected router.
Router wallet totals are not pool reserves.

The new local fixture regression covers revocation and rejected former
administrator operations; all five official-plus-project emulator tests
passed. [Standards and engineering notes](docs/TON-STANDARDS.md) record
the exact fixture commit and hashes, commands and test patch.
Independent local source-build reproduction using the official historical Acton v1.1.0 embedded template produced exact matching master and wallet BOC bytes; all 48 original source-template tests passed. The newer v1.2.1 template produces different bytes. The [machine-readable evidence](verification/jetton-v21-source-evidence.json) records the historical source and binary hashes. This is not a certified audit, listing decision or production transaction.

### Index discrepancy

[TON Center v3](https://toncenter.com/api/v3/jetton/masters?address=EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ) showed an administrator and minting enabled at logical time `103273006000007`. [The account itself](https://toncenter.com/api/v2/getAddressInformation?address=EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ) had a later transaction at `103276992000014`. The legacy getTokenData endpoint returned HTTP 409. This is consistent with a stale index entry. The newer master getters and TonAPI both report minting disabled. Recheck before relying on any indexed data.

## Liquidity and concentration

| Source | Observation |
| --- | --- |
| [STON.fi V2 pool](https://api.ston.fi/v1/pools/EQAJTo3VcLriSaMj-HdTzeEX6NJoQCyzG59bdvMW0k9956WX) | 5.000000027 GRAM and 6,960.185222757 BLUEX, approximately $7.03 total. Tag `pool:liquidity:no`. |
| [STON.fi asset](https://api.ston.fi/v1/assets/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ) | Community asset, blacklisted false, tagged `no_liquidity`. |
| [TonAPI rates](https://tonapi.io/v2/rates?tokens=EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ&currencies=usd,ton) | Both USD and TON fields returned 0. No positive indexed quote. |
| [Holder balances](https://tonapi.io/v2/jettons/EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ/holders?limit=10&offset=0) | 99,993,012.190930544 BLUEX at one address, 6,960.212846604 at a DEX address, 27.596222852 at a third address. Sum equals the reported supply. |

The pool is very shallow. Its reserve ratio alone does not establish a realizable price for large orders. Addresses can be contracts and do not establish the number of people using BLUEX. [TonAPI rates documentation](https://docs.tonapi.io/tonapi/rest-api/rates) discusses reserve and holder checks. Its troubleshooting guidance is separate from listing approval.

## Tonkeeper review history

- [Submission 6222](https://github.com/tonkeeper/ton-assets/pull/6222) closed without merge on 16 September 2026. A maintainer noted that the team may decline without providing specific reasons.
- [Submission 6529](https://github.com/tonkeeper/ton-assets/pull/6529) closed without merge on 19 October 2026. No detailed reviewer feedback was present.
- [Submission 7205](https://github.com/tonkeeper/ton-assets/pull/7205) opened on 2 January 2027 in Tehran. It proposes [one YAML file](https://github.com/hazhanhasani/ton-assets/blob/15d723f51fc8c5fa7899c2128a0c7979f020cddf/jettons/BLUEX.yaml). GitHub initially required maintainer approval before running [the registry workflow](https://github.com/tonkeeper/ton-assets/actions/runs/53202997945). See the request for the live decision.
- At initial inspection, the master was absent from [the generated registry](https://github.com/tonkeeper/ton-assets/blob/main/jettons.json). The direct PNG and project site returned 404 during the initial anonymous checks. This finding does not establish why earlier submissions closed.

### Publication and validation results

The repository is now public. On 2 January 2027 (Tehran time), the [site](https://hazhanhasani.github.io/BULECOIN-GRAM/) and the [exact PNG URL in the contract](https://raw.githubusercontent.com/hazhanhasani/BULECOIN-GRAM/main/bluecoin-logo.png) were accessible again. The published PNG bytes matched the project file. The website showed live reserves, an explicit low-liquidity warning, three holder addresses and no positive indexed price.

| Check | Result |
| --- | --- |
| [Master and administrators](https://github.com/hazhanhasani/BULECOIN-GRAM/actions/runs/53202794679) | Direct TON Center and TonAPI getter checks passed. The optional legacy index endpoint still returned 409. |
| [Pool](https://github.com/hazhanhasani/BULECOIN-GRAM/actions/runs/53202794636) | The pool contract reported raw reserves of 5000000027 and 6960185222757, matching the STON.fi API. |
| [Deployment](https://github.com/hazhanhasani/BULECOIN-GRAM/actions/runs/53202794688) | The English and Persian site passed the deployment checks. The public HTML, scripts, stylesheet and logo matched the deployed revision. |
| [Project generator run](https://github.com/hazhanhasani/BULECOIN-GRAM/actions/runs/53202156134) | The upstream generator produced exactly one matching BLUEX entry among 3,500 jettons. |

The local candidate passed the registry's [jetton metadata validation function](https://github.com/tonkeeper/ton-assets/blob/c006fde3e64e30df6c8fe4a3a9f4105d763e908d/generator.py) and a separate address comparison against all 3,499 entries in that revision of the generated list. These results concern file syntax and identity only.

## Maintaining this record

1. Keep the master image URL stable. Its path includes the original spelling `BULECOIN-GRAM`, the `main` branch and lowercase `bluecoin-logo.png`. A renamed repository, branch or file can break that URL.
2. Run `node tools/check.mjs master pool public` after Pages deploys. Confirm the direct PNG and site load without sign-in, and check links to the project's current channels manually.
3. Document genuine usage, current holder concentration and liquidity transparently. Exclude unverifiable integrations, draft features and unavailable links. The [distribution plan](TOKENOMICS.md) is a draft. No miner, claims, guaranteed conversion or redemptions are active through the website.
4. Use the [existing submission](https://github.com/tonkeeper/ton-assets/pull/7205) for requested revisions, following the [registry instructions](https://github.com/tonkeeper/ton-assets#how-to-create-a-pull-request). Keep [the project copy](verification/BLUEX.yaml) and the submission revision in [the compatibility test](.github/workflows/registry.yml) in sync. Leave generated files untouched. Registry review is free and discretionary.

Earlier records are available in [September master checks](AUDIT.md) and [September pool checks](STON-POOL-AUDIT.md).
