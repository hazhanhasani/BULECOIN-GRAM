import { test } from 'node:test';
import { versionedSite } from '../tools/site-assets.mjs';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { POOL, MASTER, RAW, NATIVE } from '../site/market.mjs';

test('refresh succeeds, clears stale quotes on outage, then recovers', async t => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const elements = new Map(Array.from(html.matchAll(/id="(\w+)"/g), ([, id]) => [id, {
    dataset: {}, value: "",
    classList: { toggle(_key, value) { this.live = value; } },
    addEventListener(key, fn) { this[key] = fn; }
  }]));
  const el = key => elements.get(key);
  el('contractAddress').textContent = MASTER;
  globalThis.document = {getElementById: el, documentElement:{}, querySelectorAll:()=>[]};
  t.after(() => { delete globalThis.document; delete navigator.clipboard; });
  let copied;
  navigator.clipboard = {writeText: async text => { copied = text; }};
  let refresh, offline = false, elapsed = 0;
  const tonStarts = [];
  t.mock.method(performance, 'now', () => elapsed);
  const timer = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (fn, delay) => {
    if (delay === 60000) { refresh = () => { elapsed += delay; return fn(); }; return; }
    if (delay === 2200) return;
    if (delay < 9000) { elapsed += delay; queueMicrotask(fn); return; }
    return timer(fn, delay);
  });
  t.mock.method(globalThis, 'fetch', async url => {
    if (new URL(url).hostname === 'tonapi.io') tonStarts.push(elapsed);
    if (offline) return {ok:false,status:503};
    const body = url.includes('/pools/') ? {pool:{
      address:POOL, token0_address:NATIVE, token1_address:MASTER,
      reserve0:'5000000027',reserve1:'6960185222757',lp_total_supply_usd:'7.025146542',
      is_locked:false,deprecated:false,tags:['pool:type:constant_product','pool:liquidity:no']
    }} : url.includes('/jettons/') ? {
      verification:"none",mintable:false,total_supply:'100000000000000000',holders_count:3,
      metadata:{address:RAW,symbol:'BLUEX',decimals:'9'}
    } : {rates:{[MASTER]:{prices:{USD:0}}}};
    return {ok:true,json:async()=>body};
  });
  await import('../site/app.js');
  await setImmediate();
  assert.equal(el('holders').textContent,'3');
  assert.equal(el('indexVerification').dataset.state,'none');
  assert.equal(el('indexVerification').textContent,'none · no verification classification');
  assert.deepEqual(tonStarts,[0,4250]);
  assert.equal(el('usdRate').textContent,'No quote');
  assert.equal(el('poolUsd').textContent,'$7.03');
  assert.equal(el('liveStatus').classList.live,true);
  await el('copyContract').click();
  assert.equal(copied,MASTER);
  el('addressInput').value = MASTER;
  el('addressInput').input();
  assert.equal(el('match').dataset.state, 'match');
  const timestamp = el('poolTime').textContent.split(' ')[1];
  el('language').click();
  assert.equal(document.documentElement.dir, 'rtl');
  assert.equal(el('usdRate').textContent,'بدون قیمت');
  assert.equal(el('indexVerification').textContent,'none · بدون طبقه‌بندی تأیید');
  assert.equal(el('poolTime').textContent.includes(timestamp),true);
  assert.match(el('match').textContent, /یکسان/);
  el('addressInput').value = POOL;
  el('addressInput').input();
  assert.equal(el('match').dataset.state, 'different');
  el('language').click();
  assert.equal(document.documentElement.dir,'ltr');
  assert.match(el('match').textContent,/No match/);
  copied = '';
  el('contractAddress').textContent = POOL;
  await el('copyContract').click();
  assert.equal(copied,'');
  assert.equal(el('copyLabel').textContent,'Address mismatch');
  offline = true;
  await refresh();
  for (const id of ['holders','poolUsd','priceGram','poolRatio','bluexReserve','gramReserve'])
    assert.equal(el(id).textContent,'—');
  assert.equal(el('liveStatus').classList.live,false);
  assert.equal(el('usdRate').textContent,'Unavailable');
  assert.equal(el('indexVerification').dataset.state,'unavailable');
  offline = false;
  await refresh();
  assert.match(el('priceGram').textContent,/^0\.00071837/);
  assert.equal(el('holders').textContent,'3');
  assert.equal(el('indexVerification').dataset.state,'none');
  assert.equal(tonStarts.length,6);
  assert.ok(tonStarts.slice(1).every((start,i)=>start-tonStarts[i]>=4250));
});

test('market changes invalidate the importing script and HTML, independent of the stylesheet', () => {
  const index = '<link href="./styles.css"><script src="./app.js"></script>';
  const js = 'import "./market.mjs";';
  const build = (market, css) => versionedSite(index, js, market, css);
  const first = build('pool v1', 'css v1');
  const second = build('pool v2', 'css v1');
  const third = build('pool v2', 'css v2');
  assert.notEqual(first['app.js'], second['app.js']);
  assert.notEqual(first['index.html'], second['index.html']);
  assert.equal(second['app.js'], third['app.js']);
  assert.notEqual(second['index.html'], third['index.html']);
  assert.deepEqual(versionedSite(third['index.html'], third['app.js'], 'pool v2', 'css v2'), third);
  assert.throws(() => versionedSite(index, '', 'pool', 'css'));
});
