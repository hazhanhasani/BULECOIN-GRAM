import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePool, parseRates, parseJetton, MASTER, POOL, NATIVE } from '../site/market.mjs';

const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
const pool = { address: POOL, token0_address: NATIVE, token1_address: MASTER,
  reserve0: '5000000027', reserve1: '6960185222757', deprecated: false, is_locked: false,
  tags: ['pool:type:constant_product','pool:liquidity:no'], lp_total_supply_usd: '7.025146542' };

test('no historical quote in HTML and all three submissions are disclosed', () => {
  assert.ok(html.includes(MASTER) && html.includes(POOL));
  assert.doesNotMatch(html, /under review|0\.000718|1,392|6,960|\$0\.001/i);
  for (const n of [6222, 6529, 7205]) assert.ok(html.includes('ton-assets/pull/' + n));
});
test('pool is identified by its master addresses, independent of order', () => {
  const values = parsePool({pool});
  assert.equal(values.gram, 5.000000027);
  assert.equal(values.bluex, 6960.185222757);
  assert.equal(values.shallow, true);
  assert.equal(values.usd, 7.025146542);
  assert.deepEqual(values, parsePool({ pool: {...pool, token0_address: MASTER,
    token1_address: NATIVE, reserve0: pool.reserve1, reserve1: pool.reserve0} }));
});
test('reject other contracts, nonstandard pairs, inactive pools and invalid balances', () => {
  for (const change of [{address:MASTER}, {token0_address: MASTER}, {token1_address: NATIVE},
    {is_locked:true}, {deprecated:true}, {tags:['pool:type:stable']},
    ...['', '0','-1','1e9','11.5','NaN',null, true, 1000000000].map(reserve0=>({reserve0}))])
    assert.throws(()=>parsePool({pool:{...pool, ...change}}));
  assert.throws(()=>parsePool({}));
});
test('a missing or zero indexed price is unavailable, never a nominal USD quote', () => {
  assert.equal(parseRates({rates: {[MASTER]:{prices:{USD:0}}}}), null);
  assert.equal(parseRates({rates: {[MASTER]:{prices:{USD:0.00001}}}}), 0.00001);
  assert.throws(()=>parseRates({rates: {other:{prices:{USD:1}}}}));
});
test('holder count requires the expected jetton, precision and supply', () => {
  const metadata={address:'0:947208b54f4cd23af44820ce2e723f37188db1a93c6b2e1680970687f2d3b0f6',symbol:'BLUEX',decimals:'9'};
  const data={metadata,mintable:false,total_supply:'100000000000000000',holders_count:3};
  assert.equal(parseJetton(data),3);
  for (const bad of [{mintable:true},{total_supply:'100000000000000001'},{metadata:{...metadata,address:'other'}},
    {metadata:{...metadata,decimals:'8'}},{holders_count:-1}]) assert.throws(()=>parseJetton({...data,...bad}));
});

import {verifyContract, verifyLocal} from '../tools/check.mjs';

test('local identity matches contract address and logo', verifyLocal);
test('success status alone cannot validate a modified contract', () => {
  const jetton={success:true,exit_code:0,stack:[
    {type:'num',num:'0x16345785d8a0000'}, {type:'num',num:'0x0'}, {type:'null'},
    {type:'cell',cell:Buffer.from('https://raw.githubusercontent.com/hazhanhasani/BULECOIN-GRAM/main/bluecoin-logo.png').toString('hex')},
    {type:'cell',cell:'01'}],decoded:{admin_address:null,mintable:false,total_supply:'100000000000000000'}};
  const next={success:true,exit_code:0,stack:[{type:'null'}]};
  verifyContract(jetton,next);
  for (const [i,replacement] of [[0,{type:'num',num:'0x16345785d8a0001'}],[1,{type:'num',num:'-0x1'}],
    [2,{type:'slice'}],[3,{type:'cell',cell:'1234'}]]) {
    const copy=structuredClone(jetton);
    copy.stack[i]=replacement;
    assert.throws(()=>verifyContract(copy,next));
  }
  assert.throws(()=>verifyContract(jetton,{...next,stack:[{type:'slice'}]}));
  assert.throws(()=>verifyContract({...jetton,exit_code:1},next));
});

test('market data rejects malformed and excessive values without inventing a USD amount', () => {
  for (const invalid of [true,'5e4',[],0,'0x40',' 7 ',null, '-1']) {
    assert.equal(parsePool({pool:{...pool,lp_total_supply_usd:invalid}}).usd,null);
  }
  assert.throws(()=>parsePool({pool:{...pool,reserve1:'100000000000000001'}}));
});

import {comparePool} from '../tools/check.mjs';

test('pool getter and index must agree in indivisible units',()=>{
  const direct={exit_code:0,stack:[{value:'0x0'},null,null,
    {type:'num',value:'0x12a05f21b'}, {type:'num',value:'0x6548b5e2665'}]};
  comparePool({pool},direct);
  for (const key of ['reserve0','reserve1']) {
    assert.throws(()=>comparePool({pool:{...pool,[key]:String(BigInt(pool[key])+1n)}},direct));
  }
  assert.throws(()=>comparePool({pool},{...direct,exit_code:1}));
  assert.throws(()=>comparePool({pool},{exit_code:0,stack:[]}));
  const locked=structuredClone(direct);
  locked.stack[0].value='-0x1';
  assert.throws(()=>comparePool({pool},locked));
});

import { matchesMaster, NON_BOUNCEABLE, RAW } from '../site/market.mjs';

test('compare the full mainnet master locally with exact friendly and raw forms', () => {
  for (const value of [MASTER, NON_BOUNCEABLE, RAW, RAW.toUpperCase(), ' ' + MASTER + ' '])
    assert.equal(matchesMaster(value), true);
  for (const value of [MASTER.toLowerCase(), POOL, MASTER.slice(0,-1), MASTER+'x',
    MASTER.replace('EQ','kQ'), NON_BOUNCEABLE.replace('UQ','0Q'), RAW.replace('0:', '-1:'),
    RAW.slice(0,-1)+'7', MASTER.replace('8','\u200b8'), '', null, undefined])
    assert.equal(matchesMaster(value), false);
  for (const friendly of [MASTER, NON_BOUNCEABLE]) {
    const bytes = Buffer.from(friendly,'base64url');
    assert.equal('0:' + bytes.subarray(2,34).toString('hex'), RAW);
  }
});

test('website navigation, translation and identity anchors are unambiguous', () => {
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), m => m[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const [,anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(anchor));
  assert.ok((html.match(/data-fa=/g) || []).length > 40);
  assert.doesNotMatch(html,/<form\b|<iframe\b|http:\/\/|\bBNB\b|\bBSC\b/i);
  assert.doesNotMatch(html, /data-fa="[^"]*">[^<]*<[^/]/);
});

test('the registry record, master address and public links stay consistent', () => {
  const sources = ['README.md', 'VERIFICATION-EVIDENCE.md', 'site/index.html'];
  for (const file of sources) {
    const content = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.ok(content.includes(MASTER), file);
    assert.ok(content.includes(POOL), file);
    assert.ok(content.includes('https://github.com/tonkeeper/ton-assets/pull/7205'), file);
  }
  const record = readFileSync(new URL('../verification/BLUEX.yaml', import.meta.url), 'utf8');
  assert.match(record, /^name: BlueCoin$/m);
  assert.equal(record.split('\n').filter(line => /^address:/.test(line)).length, 1);
  for (const [, url] of record.matchAll(/"([^"]+)"/g)) {
    assert.ok(url.startsWith('https://') && html.includes('"' + url + '"'), url);
  }
});

import * as market from '../site/market.mjs';
test('indexer verification labels are explicit, bounded and never infer approval from unknown data',()=>{
  const data={metadata:{address:RAW,symbol:'BLUEX',decimals:'9'},mintable:false,total_supply:'100000000000000000',holders_count:3};
  for(const verification of ['none','whitelist','graylist','blacklist'])
    assert.deepEqual(market.parseJettonDetails({...data,verification}),{holders:3,verification});
  for(const verification of [undefined,null,true,'verified','WhItElIsT',{}])
    assert.deepEqual(market.parseJettonDetails({...data,verification}),{holders:3,verification:null});
  assert.throws(()=>market.parseJettonDetails({...data,mintable:true,verification:'whitelist'}));
});
