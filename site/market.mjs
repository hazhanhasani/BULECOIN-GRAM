export const POOL = "EQAJTo3VcLriSaMj-HdTzeEX6NJoQCyzG59bdvMW0k9956WX";
export const MASTER = "EQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9oTJ";
export const RAW = "0:947208b54f4cd23af44820ce2e723f37188db1a93c6b2e1680970687f2d3b0f6";
export const NATIVE = "EQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAM9c";

// Display only. Both assets use 9 decimals. Never use these floats to build payments.
function reserve(raw) {
  if (typeof raw !== "string" || !/^[1-9][0-9]{0,38}$/.test(raw)) throw Error("Invalid reserve");
  return Number(raw) / 1e9;
}

export function parsePool({pool}) {
  if (!pool || pool.address !== POOL || pool.is_locked !== false || pool.deprecated !== false ||
      !Array.isArray(pool.tags) || !pool.tags.includes("pool:type:constant_product")) {
    throw Error("Inactive or unexpected pool");
  }
  const tokens = [pool.token0_address, pool.token1_address];
  if (!tokens.includes(MASTER) || !tokens.includes(NATIVE)) throw Error("Unexpected pair");
  const raw = [pool.reserve0, pool.reserve1];
  const values = raw.map(reserve);
  if (BigInt(raw[tokens.indexOf(MASTER)]) > 100000000000000000n) throw Error("Pool exceeds supply");
  const field = pool.lp_total_supply_usd;
  const usd = typeof field === 'number' ? field :
    typeof field === 'string' && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(field) ? Number(field) : null;
  return {
    gram: values[tokens.indexOf(NATIVE)],
    bluex: values[tokens.indexOf(MASTER)],
    usd: Number.isFinite(usd) && usd > 0 ? usd : null,
    shallow: pool.tags.includes("pool:liquidity:no") || pool.tags.includes("no_liquidity")
  };
}

export function parseRates({rates}) {
  const price = (rates?.[MASTER] ?? rates?.[RAW])?.prices?.USD;
  if (!Number.isFinite(price) || price < 0) throw Error("Rate not available");
  return price === 0 ? null : price;
}

export function parseJetton(data) {
  const meta = data.metadata;
  if (meta?.address?.toLowerCase() !== RAW || meta.symbol !== "BLUEX" || String(meta.decimals) !== "9" ||
      data.mintable !== false || data.total_supply !== "100000000000000000" ||
      !Number.isSafeInteger(data.holders_count) || data.holders_count < 0) {
    throw Error("Unexpected jetton information");
  }
  return data.holders_count;
}

// TonAPI publishes a separate classification. Never infer Tonkeeper approval
// from this status, nor treat the absence of a known enum as verification.
export function parseJettonDetails(data) {
  const holders = parseJetton(data);
  const known = ["none","whitelist","graylist","blacklist"];
  return { holders, verification: known.includes(data.verification) ? data.verification : null };
}

// Both mainnet encodings refer to the same account. Compare the entire
// string, including the checksum. Never accept a testnet flag or a prefix.
export const NON_BOUNCEABLE = "UQCUcgi1T0zSOvRIIM4ucj83GI2xqTxrLhaAlwaH8tOw9tkM";
export function matchesMaster(input) {
  if (typeof input !== "string") return false;
  const address = input.trim();
  return address === MASTER || address === NON_BOUNCEABLE || address.toLowerCase() === RAW;
}

// TonAPI's documented unauthenticated allowance is one request per four
// seconds. Use a safety margin and a monotonic clock, even after errors.
export const TONAPI_MIN_INTERVAL_MS = 4250;
export function retryAfterMs(value, wallNow=Date.now()) {
  if(typeof value !== "string") return null;
  if(/^\d+$/.test(value)) {
    // Extremely long but valid waits must not fall back to a short retry.
    const ms = Number(value) * 1000;
    return Math.min(Number.MAX_SAFE_INTEGER, ms);
  }
  if(!/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value)) return null;
  const target=Date.parse(value);
  return Number.isFinite(target) ? Math.max(0,target-wallNow) : null;
}

export function createTonApiScheduler({
  now=()=>performance.now(),
  sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),
  maxWaitMs=30000
}={}) {
  if(!Number.isFinite(maxWaitMs) || maxWaitMs < TONAPI_MIN_INTERVAL_MS || maxWaitMs > 30000)
    throw Error("Invalid TonAPI wait bound");
  let nextStart=-Infinity, cooldown=-Infinity, queue=Promise.resolve();
  function schedule(task) {
    const result=queue.then(async()=>{
      // Recheck after each sleep to tolerate an early timer or a new cooldown.
      for(;;) {
        const delay=Math.max(nextStart,cooldown)-now();
        if(delay<=0) break;
        if(delay>maxWaitMs) throw Error("TonAPI cooldown active; retry later");
        await sleep(Math.ceil(delay));
      }
      nextStart=now()+TONAPI_MIN_INTERVAL_MS;
      return task();
    });
    queue=result.catch(()=>{});
    return result;
  }
  function defer(ms) {
    if(!Number.isFinite(ms) || ms < 0) throw Error("Invalid TonAPI cooldown");
    cooldown=Math.max(cooldown,now()+ms);
  }
  return {schedule,defer};
}
