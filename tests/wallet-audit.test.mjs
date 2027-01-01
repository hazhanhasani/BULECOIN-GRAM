import test from 'node:test';
import assert from 'node:assert/strict';
import * as audit from '../tools/wallet-audit.mjs';
import { RAW } from '../site/market.mjs';

const owner = '0:' + '12'.repeat(32);
const wallet = '0:' + '34'.repeat(32);
const wrong = '0:' + '56'.repeat(32);
const code = 'b5ee9c72010101010002000000';
const record = { address: wallet, owner: { address: owner }, balance: '12345678901234567' };
const master = { success: true, exit_code: 0, stack: [{},{},{},{},{ type: 'cell', cell: code }] };
const derived = { success: true, exit_code: 0, stack:[{ type:'cell', cell:'b5ee9c72010101010002000000' }], decoded:{jetton_wallet_address:wallet} };
const walletData = {
  success:true,exit_code:0,
  stack:[{type:'num',num:'0x2bdc545d6b4b87'}, {type:'cell',cell:code}, {type:'cell',cell:code}, {type:'cell',cell:code}],
  decoded:{balance:record.balance,owner,jetton:RAW,jetton_wallet_code:code}
};

test('holder identity requires master derivation and matching wallet data, with exact integer balance', () => {
  const valid = structuredClone(walletData);
  valid.stack[0].num = '0x' + BigInt(record.balance).toString(16);
  assert.equal(audit.verifyHolderWallet(record,master,derived,valid).balance,BigInt(record.balance));
  for (const altered of [
    {...valid, exit_code: 1},
    {...valid, decoded:{...valid.decoded,owner:wrong}},
    {...valid, decoded:{...valid.decoded,jetton:wrong}},
    {...valid, decoded:{...valid.decoded,balance:'0'}},
    {...valid, stack:[{type:'num',num:'0x1'},...valid.stack.slice(1)]},
    {...valid, stack:[...valid.stack.slice(0,3),{type:'cell',cell:code+'01'}]}
  ]) assert.throws(()=>audit.verifyHolderWallet(record,master,derived,altered));
  assert.throws(()=>audit.verifyHolderWallet(record,master,{...derived,decoded:{jetton_wallet_address:wrong}},valid));
  assert.throws(()=>audit.verifyHolderWallet(record,master,{...derived,success:false},valid));
  assert.throws(()=>audit.verifyHolderWallet({...record,address:wrong},master,derived,valid));
});

test('indexed holder pages are bounded, nonduplicated and never claim incomplete supply reconciliation', () => {
  assert.deepEqual(audit.verifyHolderPage({addresses:[record],total:1},1),[record]);
  for (const bad of [{addresses:[record],total:2},{addresses:[record,record],total:2},{addresses:[],total:1},
    {addresses:[{...record,owner:{address:'invalid'}}],total:1},
    {addresses:[{...record,balance:'1e2'}],total:1},{addresses:[{...record,balance:'100000000000000001'}],total:1}]) {
    assert.throws(()=>audit.verifyHolderPage(bad,bad.total));
  }
  assert.throws(()=>audit.verifyHolderPage({addresses:[record],total:1},2));
  assert.throws(()=>audit.verifyHolderPage({addresses:[record],total:1},1,0));
});

test('full supply reconciliation must be exact and count only independently validated wallets', () => {
  assert.equal(audit.reconcileSupply([{balance:3n},{balance:7n}],10n),10n);
  assert.throws(()=>audit.reconcileSupply([{balance:3n}],10n));
  assert.throws(()=>audit.reconcileSupply([{balance:11n}],10n));
  assert.throws(()=>audit.reconcileSupply([{balance:3}],3n));
});

test('official fixture code comparison rejects wrong account, inactive state, changed master and wallet code',()=>{
  const account={address:RAW,status:'active',code};
  const reference={master:Buffer.from(code,'hex'),wallet:Buffer.from(code,'hex')};
  assert.equal(audit.compareCodeFixtures(account,master,reference).masterBytes,Buffer.from(code,'hex').length);
  for(const a of [{...account,address:wrong},{...account,status:'uninit'},{...account,code:code+'01'}])
    assert.throws(()=>audit.compareCodeFixtures(a,master,reference));
  const changed=structuredClone(master);
  changed.stack[4].cell=code+'01';
  assert.throws(()=>audit.compareCodeFixtures(account,changed,reference));
  assert.throws(()=>audit.compareCodeFixtures(account,master,{...reference,master:Buffer.alloc(10)}));
});

test('STON pool must use the exact router-owned pTON and BLUEX wallets, not arbitrary equal reserves',()=>{
  const router = '0:1061b9dbd4418ad166fc9a4def116e2f6c74f2bfb70e71f2653d643ceffebfa9';
  const pton = '0:671963027f7f85659ab55b821671688601cdcf1ee674fc7fbbb1a776a18d34a3';
  const left = '0:11675845e2ff7910bb07ee908f30defdfd47aa28e3a03a3b7cc6b916f4784833';
  const right = '0:109feafe05d22a1c9187284a11a2837639f4bd622669da523f02dbb504b503a1';
  const pool = {success:true,exit_code:0,stack:Array(12).fill({type:'cell',cell:code}),decoded:{
    is_locked:false,router_address:router,token0_wallet_address:left,token1_wallet_address:right,
    reserve0:'5000000027',reserve1:'6960185222757'
  }};
  pool.stack[0]={type:'num',num:'0x0'};
  pool.stack[3]={type:'num',num:'0x'+BigInt(pool.decoded.reserve0).toString(16)};
  pool.stack[4]={type:'num',num:'0x'+BigInt(pool.decoded.reserve1).toString(16)};
  const indexed={pool:{reserve0:pool.decoded.reserve0,reserve1:pool.decoded.reserve1}};
  const entry=(jetton)=>({success:true,exit_code:0,stack:[{type:'num',num:'0x1'},...Array(3).fill({type:'cell',cell:code})],decoded:{owner:router,jetton}});
  assert.doesNotThrow(()=>audit.verifyPoolWallets(indexed,pool,entry(pton),entry(RAW)));
  assert.throws(()=>audit.verifyPoolWallets(indexed,pool,entry(RAW),entry(pton)));
  assert.throws(()=>audit.verifyPoolWallets(indexed,pool,entry(pton),entry(wrong)));
  assert.throws(()=>audit.verifyPoolWallets(indexed,{...pool,decoded:{...pool.decoded,router_address:wrong}},entry(pton),entry(RAW)));
  assert.throws(()=>audit.verifyPoolWallets(indexed,pool,entry(pton),{...entry(RAW),decoded:{owner:wrong,jetton:RAW}}));
  assert.throws(()=>audit.verifyPoolWallets({pool:{...indexed.pool,reserve1:'10'}},pool,entry(pton),entry(RAW)));
});
