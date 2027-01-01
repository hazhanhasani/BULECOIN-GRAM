import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { MASTER, POOL, parsePool, parseJetton, parseRates, createTonApiScheduler, retryAfterMs } from "../site/market.mjs";

import { checkAssets } from "./site-assets.mjs";
import { MAX_HOLDERS, verifyHolderPage, verifyHolderWallet, reconcileSupply, compareCodeFixtures, POOL_WALLETS, verifyPoolWallets } from "./wallet-audit.mjs";

const project = "hazhanhasani/BULECOIN-GRAM";
const logo = "https://raw.githubusercontent.com/" + project + "/main/bluecoin-logo.png";
const site = "https://hazhanhasani.github.io/BULECOIN-GRAM/";
const read = file => readFileSync(new URL("../" + file, import.meta.url));

export function verifyLocal() {
  checkAssets();
  const identity = read("verification/BLUEX.yaml").toString();
  for (const line of ["address: " + MASTER, "symbol: BLUEX", "name: BlueCoin", "decimals: 9",
    'image: "' + logo + '"', '  - "' + site + '"']) {
    assert.ok(identity.split("\n").includes(line), "Check registry field " + line);
  }
  const bytes = read("bluecoin-logo.png");
  assert.equal(createHash("sha256").update(bytes).digest("hex"),
    "54144bf546ffb198d575bf86dddc12ded80ce6378941c876a24beba3e1019190",
    "Canonical image changed. Check the original master URL and project report.");
  assert.equal(bytes.subarray(0,8).toString("hex"), "89504e470d0a1a0a");
  assert.ok(bytes.equals(read("site/bluecoin-logo.png")), "The website logo differs from the metadata PNG");
  assert.ok(read("site/index.html").toString().includes('id="contractAddress">' + MASTER + '<'));
}

export function verifyContract(jetton, next) {
  for (const result of [jetton, next]) {
    assert.equal(result.success, true);
    assert.equal(result.exit_code, 0);
  }
  const [supply, mint, admin, metadata, wallet] = jetton.stack;
  assert.equal(supply.type, "num");
  assert.equal(BigInt(supply.num), 100000000000000000n, "Unexpected supply. Check burns or other changes");
  assert.equal(mint.type, "num");
  assert.equal(mint.num, "0x0", "Unexpected mintability");
  assert.equal(admin.type, "null", "Unexpected administrator");
  assert.equal(next.stack[0].type, "null", "Unexpected pending administrator");
  assert.equal(jetton.decoded.mintable, false);
  assert.equal(jetton.decoded.admin_address, null);
  assert.equal(jetton.decoded.total_supply, "100000000000000000");
  assert.equal(metadata.type, "cell");
  assert.ok(Buffer.from(metadata.cell, "hex").includes(Buffer.from(logo)), "Check the master image URL");
  assert.equal(wallet.type, "cell");
  assert.ok(wallet.cell.length > 0);
}

// This deployment is a STON.fi V2 constant-product pool. The contract stack
// stores reserves in base units. A concurrent swap can invalidate a snapshot.
export function comparePool(indexed, direct) {
  parsePool(indexed);
  assert.equal(direct.exit_code, 0);
  assert.equal(direct.stack[0].value, "0x0", "Pool locked");
  for (const [position, key] of [[3, "reserve0"], [4, "reserve1"]]) {
    const { type, value } = direct.stack[position];
    assert.equal(type, "num");
    assert.match(value, /^0x[0-9a-f]+$/i);
    assert.equal(BigInt(value), BigInt(indexed.pool[key]), "Reserve changed or index lagged. Recheck both snapshots.");
  }
}

// One shared scheduler covers every TonAPI read and every retry in this process.
export function createRequester({
  now=()=>performance.now(), sleep=wait, wallNow=()=>Date.now(),
  fetchImpl=(url,options)=>fetch(url,options)
}={}) {
  const gate=createTonApiScheduler({now,sleep});
  return async function request(url) {
    const target=new URL(url);
    const isTon=target.protocol==="https:" && target.hostname==="tonapi.io";
    for(let attempt=0;attempt<3;attempt++) {
      let delay;
      const run=async()=>{
        const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),cache:"no-store",redirect:"error"});
        // An HTTP-date/seconds Retry-After controls the entire TonAPI queue,
        // not just this operation. Longer delays stop work rather than retry early.
        if(response.status===429 || response.status>=500) {
          delay=retryAfterMs(response.headers?.get("retry-after"),wallNow()) ??
            (response.status===429 ? 5000 : 2000)*(attempt+1);
          if(isTon) gate.defer(delay);
        }
        return response;
      };
      const response=await (isTon?gate.schedule(run):run());
      if(response.ok) return response;
      if(response.status!==429 && response.status<500) throw Error(url+" returned "+response.status);
      if(!isTon && delay>30000) throw Error("Retry-After exceeds wait bound for "+target.hostname);
      if(attempt<2 && !isTon) await sleep(delay);
    }
    throw Error("Provider unavailable for "+target.hostname);
  };
}
const request=createRequester();

async function json(url) {
  const response = await request(url);
  return response.json();
}

async function checkMaster() {
  const base = "https://tonapi.io/v2/blockchain/accounts/" + MASTER + "/methods/";
  const data = await json(base + "get_jetton_data");
  const next = await json(base + "get_next_admin_address");
  verifyContract(data, next);
  console.log("Contract", {supply: data.decoded.total_supply, mintable: false, admin: null, nextAdmin: null});
  const token = await json("https://tonapi.io/v2/jettons/" + MASTER);
  assert.equal(token.metadata.image, logo);
  assert.equal(token.metadata.name, "BlueCoin");
  const holders = parseJetton(token);
  console.log("TonAPI index", {holders, verification: token.verification});
  const usd = parseRates(await json("https://tonapi.io/v2/rates?tokens=" + MASTER + "&currencies=usd,ton"));
  console.log("Indexed USD price", usd ?? "no quote");
}

// Read pinned bytes from the official TON ABI catalog, not from HEAD.
const abiRevision = "7dc57067d85c95dc25c09ccaaf108eaba62f6303";
const abiFixtureBase = "https://raw.githubusercontent.com/ton-blockchain/abis/" + abiRevision + "/data/jettons/jetton_2_1/testdata/";
const abiFixtures = {
  master: ["JettonMinter.boc", 1591, "4846a1ca50e443f1e85cb7f28225f5e656e15bc9bd1e3013daf30117e8c7d7dc"],
  wallet: ["JettonWallet.boc", 708, "a5d5b08df7c606e4e8c983f607f1c37440a5f2d42c32df6867af3ca7b91ceb18"]
};
async function checkCodeAndWallets() {
  const reference = {};
  for (const [kind,[name,size,hash]] of Object.entries(abiFixtures)) {
    const bytes = Buffer.from(await (await request(abiFixtureBase + name)).arrayBuffer());
    assert.equal(bytes.length,size,"Unexpected official fixture length");
    assert.equal(createHash("sha256").update(bytes).digest("hex"),hash,"Official fixture bytes changed");
    reference[kind] = bytes;
  }
  // The shared rate-limited requester also covers every wallet lookup and retry.
  const readTon = suffix => json("https://tonapi.io/v2/" + suffix);
  const path = "blockchain/accounts/" + MASTER;
  const account = await readTon(path);
  const master = await readTon(path + "/methods/get_jetton_data");
  const next = await readTon(path + "/methods/get_next_admin_address");
  verifyContract(master,next);
  const code = compareCodeFixtures(account,master,reference);
  console.log("Pinned official Tolk Jetton 2.1 fixture BOC bytes match", code);
  const indexed = await readTon("jettons/" + MASTER);
  assert.equal(indexed.metadata.image,logo);
  assert.equal(indexed.metadata.name,"BlueCoin");
  const count = parseJetton(indexed);
  assert.ok(count <= MAX_HOLDERS,"Complete holder audit exceeds the bound: pagination and reconciliation are required");
  const page = await readTon("jettons/" + MASTER + "/holders?limit=" + MAX_HOLDERS + "&offset=0");
  const verified = [];
  for (const holder of verifyHolderPage(page,count)) {
    const derived = await readTon(path + "/methods/get_wallet_address?args=" + encodeURIComponent(holder.owner.address));
    const wallet = await readTon("blockchain/accounts/" + holder.address + "/methods/get_wallet_data");
    verified.push(verifyHolderWallet(holder,master,derived,wallet));
  }
  const total = reconcileSupply(verified,BigInt(master.decoded.total_supply));
  // Recheck the master after the per-wallet queries. This is snapshot comparison,
  // not a same-block proof; a concurrent transfer or burn can require a re-run.
  const finalMaster = await readTon(path + "/methods/get_jetton_data");
  const finalNext = await readTon(path + "/methods/get_next_admin_address");
  verifyContract(finalMaster,finalNext);
  compareCodeFixtures(account,finalMaster,reference);
  assert.equal(finalMaster.decoded.total_supply,total.toString(),"Supply changed during audit");
  console.log("Wallet identities verified; balances reconcile with master supply", {count, totalBaseUnits:total.toString()});
}

async function checkPool() {
  const indexed = await json("https://api.ston.fi/v1/pools/" + POOL);
  const pool = parsePool(indexed);
  const ton = "https://tonapi.io/v2/blockchain/accounts/";
  const direct = await json(ton + POOL + "/methods/get_pool_data");
  const pton = await json(ton + POOL_WALLETS.ptonWallet + "/methods/get_wallet_data");
  const bluex = await json(ton + POOL_WALLETS.bluexWallet + "/methods/get_wallet_data");
  verifyPoolWallets(indexed,direct,pton,bluex);
  console.log("STON.fi exact reserves and router-owned pTON/BLUEX master identities match", pool);
}

async function checkPublic() {
  const publicLogo = await request(logo);
  assert.match(publicLogo.headers.get("content-type") ?? "", /^image\/png/i);
  assert.ok(Buffer.from(await publicLogo.arrayBuffer()).equals(read("bluecoin-logo.png")), "Public PNG differs");
  const version = file => "?v=" + createHash("sha256").update(read("site/" + file)).digest("hex").slice(0, 16);
  const html = await (await request(site + version("index.html"))).text();
  assert.ok(html === read("site/index.html").toString(), "Public HTML differs from this revision");
  assert.ok(html.includes(MASTER) && html.includes(POOL) && html.includes("ton-assets/pull/6529"));
  assert.doesNotMatch(html, /verification under review/i);
  for (const file of ["market.mjs", "app.js", "styles.css", "bluecoin-logo.png"]) {
    const response = await request(site + file + (file.endsWith(".png") ? "" : version(file)));
    if (file.endsWith("js")) assert.match(response.headers.get("content-type") ?? "", /javascript/);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(read("site/" + file)), file + " differs");
  }
  console.log("Public PNG, Pages identity and published assets match.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  verifyLocal();
  console.log("Local identity and logo checked", new Date().toISOString());
  const checks = {master: checkMaster, pool: checkPool, public: checkPublic, wallets: checkCodeAndWallets};
  for (const name of process.argv.slice(2)) {
    assert.ok(Object.hasOwn(checks, name), "Expected master, pool, public or wallets");
    try { await checks[name](); }
    catch (error) { console.error(name, error.message); process.exitCode = 1; }
  }
}
