import test from 'node:test';
import assert from 'node:assert/strict';
import * as market from '../site/market.mjs';
import * as cli from '../tools/check.mjs';

function clock() {
  let time=0;
  return {now:()=>time, sleep:async ms=>{time+=ms}, advance:ms=>{time+=ms}};
}

test('TonAPI scheduler spaces all starts by at least 4.25 seconds, serializes and survives rejection',async()=>{
  const c=clock(), starts=[];
  const gate=market.createTonApiScheduler(c);
  const a=gate.schedule(async()=>{starts.push(c.now());c.advance(1000);return 'a'});
  const b=gate.schedule(async()=>{starts.push(c.now());throw Error('offline')});
  const d=gate.schedule(async()=>{starts.push(c.now());return 'd'});
  assert.deepEqual((await Promise.allSettled([a,b,d])).map(x=>x.status),['fulfilled','rejected','fulfilled']);
  assert.deepEqual(starts,[0,4250,8500]);
});

test('Retry-After accepts valid seconds and dates; a long cooldown rejects queued work without requests',async()=>{
  const wall=Date.parse('Fri, 01 Jan 2027 00:00:00 GMT');
  assert.equal(market.retryAfterMs('9',wall),9000);
  assert.equal(market.retryAfterMs('9999999999999999999999',wall),Number.MAX_SAFE_INTEGER);
  assert.equal(market.retryAfterMs('Fri, 01 Jan 2027 00:00:11 GMT',wall),11000);
  assert.equal(market.retryAfterMs('Thu, 31 Dec 2026 23:59:59 GMT',wall),0);
  for(const bad of ['-3','1.5','garbage','Infinity',null,'1e4']) assert.equal(market.retryAfterMs(bad,wall),null);
  const c=clock(),starts=[];
  const gate=market.createTonApiScheduler({...c,maxWaitMs:9000});
  await gate.schedule(async()=>{starts.push(c.now());gate.defer(60000)});
  await assert.rejects(gate.schedule(async()=>starts.push(c.now())),/cooldown/i);
  assert.deepEqual(starts,[0]);
  c.advance(60000);
  await gate.schedule(async()=>starts.push(c.now()));
  assert.deepEqual(starts,[0,60000]);
});

test('CLI retries share one limiter and do not retry before Retry-After, including later lookups',async()=>{
  const c=clock(),starts=[];
  const responses=[{status:429,after:'7'},{status:503,after:null},{status:200},{status:200}];
  const request=cli.createRequester({...c,wallNow:()=>0,fetchImpl:async url=>{
    starts.push([url,c.now()]);
    const {status,after}=responses.shift();
    return {ok:status===200,status,headers:{get:key=>key==='retry-after'?after??null:null}};
  }});
  await request('https://tonapi.io/v2/a');
  await request('https://tonapi.io/v2/b');
  assert.deepEqual(starts.map(x=>x[1]),[0,7000,11250,15500]);
});

test('CLI refuses a long Retry-After and later requests until cooldown, but unrelated hosts remain independent',async()=>{
  const c=clock(),starts=[];
  const request=cli.createRequester({...c,wallNow:()=>0,fetchImpl:async url=>{
    starts.push([url,c.now()]);
    const status=url.includes('tonapi.io')?429:200;
    return {ok:status===200,status,headers:{get:()=>status===429?'120':null}};
  }});
  await assert.rejects(request('https://tonapi.io/v2/a'),/cooldown|Retry-After/i);
  await assert.rejects(request('https://tonapi.io/v2/b'),/cooldown/i);
  await request('https://api.ston.fi/v1/pools/abc');
  assert.deepEqual(starts,[['https://tonapi.io/v2/a',0],['https://api.ston.fi/v1/pools/abc',0]]);
});
