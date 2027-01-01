// Read-only cross-checks of provider responses; not a cryptographic state proof.
// TEP-74 identifies a holder's jetton wallet by the master-derived address,
// then requires get_wallet_data to report the same owner and master.
import { strict as assert } from 'node:assert';
import { RAW } from '../site/market.mjs';

export const MAX_HOLDERS = 32;
const MAX_SUPPLY = 100000000000000000n;
const rawAddress = x => typeof x === 'string' && /^0:[0-9a-f]{64}$/.test(x) && x !== '0:'+'0'.repeat(64);
const balance = x => {
  assert.ok(typeof x === 'string' && /^(?:0|[1-9][0-9]{0,17})$/.test(x), 'Invalid base-unit balance');
  const units = BigInt(x);
  assert.ok(units <= MAX_SUPPLY, 'Balance exceeds issued supply');
  return units;
};
const boc = x => typeof x === 'string' && /^b5ee9c72(?:[0-9a-f]{2}){4,8192}$/.test(x);
function checkResult(result, count) {
  assert.equal(result?.success,true,'Getter failed');
  assert.equal(result.exit_code,0,'Getter exit code');
  assert.equal(result.stack?.length,count,'Unexpected getter stack');
}
function checkIndexed(record) {
  assert.ok(rawAddress(record?.address) && rawAddress(record?.owner?.address),'Invalid holder identity');
  assert.notEqual(record.address,record.owner.address,'Owner cannot be its own jetton wallet');
  assert.notEqual(record.address,RAW,'Master is not a holder wallet');
  assert.ok(balance(record.balance)>0n,'Non-positive indexed holding');
}

export function verifyHolderPage(page, expectedCount, max=MAX_HOLDERS) {
  assert.ok(Number.isSafeInteger(max) && max > 0 && max <= MAX_HOLDERS,'Invalid audit bound');
  assert.ok(Number.isSafeInteger(expectedCount) && expectedCount >= 0 && expectedCount <= max,
    'Complete holder audit exceeds the bound: pagination and reconciliation are required');
  assert.equal(page?.total,expectedCount,'Holder count changed or index lagged');
  assert.ok(Array.isArray(page.addresses),'Invalid holder list');
  assert.equal(page.addresses.length,expectedCount,'Incomplete holder list');
  const wallets = new Set(), owners = new Set();
  for (const record of page.addresses) {
    checkIndexed(record);
    assert.ok(!wallets.has(record.address) && !owners.has(record.owner.address),'Duplicate wallet or owner');
    wallets.add(record.address); owners.add(record.owner.address);
  }
  return page.addresses;
}

export function verifyHolderWallet(record, master, derived, wallet) {
  checkIndexed(record);
  checkResult(master,5);
  checkResult(derived,1);
  checkResult(wallet,4);
  assert.equal(derived.stack[0].type,'cell');
  assert.ok(boc(derived.stack[0].cell),'Invalid derived wallet cell');
  assert.equal(derived.decoded?.jetton_wallet_address,record.address,'Master-derived wallet does not match');
  const [amount,owner,jetton,code] = wallet.stack;
  for (const x of [owner,jetton,code]) {
    assert.equal(x.type,'cell');
    assert.ok(boc(x.cell),'Invalid wallet data cell');
  }
  const masterCode = master.stack[4];
  assert.equal(masterCode.type,'cell');
  assert.ok(boc(masterCode.cell),'Invalid master wallet-code cell');
  // TonAPI serializes both BOCs in the same format, so demand exact agreement.
  // This is a conservative byte comparison, not TON cell hashing or a state proof.
  assert.equal(code.cell,masterCode.cell,'Wallet code differs from master');
  assert.equal(wallet.decoded?.jetton_wallet_code,code.cell,'Decoded wallet code differs');
  assert.equal(wallet.decoded?.owner,record.owner.address,'Unexpected wallet owner');
  assert.equal(wallet.decoded?.jetton,RAW,'Wallet refers to another master');
  const units = balance(record.balance);
  assert.equal(balance(wallet.decoded?.balance),units,'Indexed and decoded balances differ');
  assert.ok(amount.type==='num' && typeof amount.num==='string' && /^0x[0-9a-f]+$/.test(amount.num),
    'Invalid wallet balance stack entry');
  assert.equal(BigInt(amount.num),units,'Indexed and raw stack balances differ');
  return { wallet:record.address, owner:record.owner.address, balance:units };
}

export function reconcileSupply(verified, supply) {
  assert.ok(typeof supply==='bigint' && supply >= 0n && supply <= MAX_SUPPLY,'Invalid supply');
  let sum = 0n;
  for (const entry of verified) {
    assert.ok(typeof entry?.balance==='bigint' && entry.balance>0n,'Unvalidated balance');
    sum += entry.balance;
  }
  assert.equal(sum,supply,'Holder balances do not reconcile; refresh snapshots');
  return sum;
}

export function compareCodeFixtures(account, master, reference) {
  assert.equal(account?.address,RAW,'Unexpected master account');
  assert.equal(account.status,'active','Master account is not active');
  checkResult(master,5);
  assert.ok(boc(account.code) && boc(master.stack[4]?.cell),'Invalid contract code cell');
  assert.equal(master.stack[4].type,'cell');
  assert.ok(Buffer.isBuffer(reference.master) && Buffer.isBuffer(reference.wallet),'Invalid reference bytes');
  const actualMaster = Buffer.from(account.code,'hex');
  const actualWallet = Buffer.from(master.stack[4].cell,'hex');
  assert.ok(actualMaster.equals(reference.master),'Master code differs from pinned official fixture');
  assert.ok(actualWallet.equals(reference.wallet),'Wallet code differs from pinned official fixture');
  return {masterBytes:actualMaster.length,walletBytes:actualWallet.length};
}

// This specific STON.fi V2 deployment uses router-owned jetton wallets.
// The native placeholder in the STON index corresponds to pTON v2.1 here.
// Keep the observed pair explicit; a router/pool migration requires review.
export const POOL_WALLETS = Object.freeze({
  router:"0:1061b9dbd4418ad166fc9a4def116e2f6c74f2bfb70e71f2653d643ceffebfa9",
  ptonMaster:"0:671963027f7f85659ab55b821671688601cdcf1ee674fc7fbbb1a776a18d34a3",
  ptonWallet:"0:11675845e2ff7910bb07ee908f30defdfd47aa28e3a03a3b7cc6b916f4784833",
  bluexWallet:"0:109feafe05d22a1c9187284a11a2837639f4bd622669da523f02dbb504b503a1",
});
export function verifyPoolWallets(indexed, direct, pton, bluex) {
  checkResult(direct,12);
  assert.equal(direct.decoded?.is_locked,false,"Pool is locked");
  assert.equal(direct.stack[0].type,"num");
  assert.equal(direct.stack[0].num,"0x0","Unexpected pool lock value");
  assert.equal(direct.decoded.router_address,POOL_WALLETS.router,"Unexpected router");
  assert.equal(direct.decoded.token0_wallet_address,POOL_WALLETS.ptonWallet,"Unexpected pTON wallet");
  assert.equal(direct.decoded.token1_wallet_address,POOL_WALLETS.bluexWallet,"Unexpected BLUEX wallet");
  for (const [position,key] of [[3,"reserve0"],[4,"reserve1"]]) {
    const raw = direct.stack[position];
    assert.ok(raw.type==="num" && /^0x[0-9a-f]+$/.test(raw.num),"Invalid reserve stack entry");
    assert.ok(typeof direct.decoded[key]==="string" && /^[1-9][0-9]{0,38}$/.test(direct.decoded[key]),"Invalid decoded reserve");
    assert.equal(BigInt(raw.num),BigInt(direct.decoded[key]),"Direct reserve values differ");
    assert.equal(direct.decoded[key],indexed.pool[key],"Pool changed or index lagged");
  }
  for(const [result,expected] of [[pton,POOL_WALLETS.ptonMaster],[bluex,RAW]]) {
    checkResult(result,4);
    assert.equal(result.decoded?.owner,POOL_WALLETS.router,"Wallet does not belong to the pool router");
    assert.equal(result.decoded?.jetton,expected,"Wrong underlying jetton master");
  }
  // Aggregate router balances may cover multiple pools and fees. They must
  // never replace the reserves returned by this pool contract.
}
