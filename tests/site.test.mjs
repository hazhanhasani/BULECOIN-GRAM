import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { POOL, MASTER, RAW, NATIVE } from '../site/market.mjs';

test('refresh succeeds, clears stale quotes on outage, then recovers', async t => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const elements = new Map(Array.from(html.matchAll(/id="(\w+)"/g), ([, id]) => [id, {
    classList: { toggle(_key, value) { this.live = value; } },
    addEventListener(_key, fn) { this.click = fn; }
  }]));
  const el = key => elements.get(key);
  el('contractAddress').textContent = MASTER;
  globalThis.document = {getElementById: el};
  t.after(() => { delete globalThis.document; delete navigator.clipboard; });
  let copied;
  navigator.clipboard = {writeText: async text => { copied = text; }};
  let refresh, offline = false;
  const timer = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (fn, delay) => {
    if (delay === 60000) { refresh = fn; return; }
    if (delay !== 2200) return timer(fn, delay);
  });
  t.mock.method(globalThis, 'fetch', async url => {
    if (offline) return {ok:false,status:503};
    const body = url.includes('/pools/') ? {pool:{
      address:POOL, token0_address:NATIVE, token1_address:MASTER,
      reserve0:'5000000027',reserve1:'6960185222757',lp_total_supply_usd:'7.025146542',
      is_locked:false,deprecated:false,tags:['pool:type:constant_product','pool:liquidity:no']
    }} : url.includes('/jettons/') ? {
      mintable:false,total_supply:'100000000000000000',holders_count:3,
      metadata:{address:RAW,symbol:'BLUEX',decimals:'9'}
    } : {rates:{[MASTER]:{prices:{USD:0}}}};
    return {ok:true,json:async()=>body};
  });
  await import('../site/app.js');
  await setImmediate();
  assert.equal(el('holders').textContent,'3');
  assert.equal(el('usdRate').textContent,'No quote');
  assert.equal(el('poolUsd').textContent,'$7.025');
  assert.equal(el('liveStatus').classList.live,true);
  await el('copyContract').click();
  assert.equal(copied,MASTER);
  offline = true;
  await refresh();
  for (const id of ['holders','poolUsd','priceGram','poolRatio','bluexReserve','gramReserve'])
    assert.equal(el(id).textContent,'—');
  assert.equal(el('liveStatus').classList.live,false);
  assert.equal(el('usdRate').textContent,'Unavailable');
  offline = false;
  await refresh();
  assert.match(el('priceGram').textContent,/^0\.00071837/);
  assert.equal(el('holders').textContent,'3');
});
