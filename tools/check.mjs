import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { MASTER, POOL, parsePool, parseJetton, parseRates } from "../site/market.mjs";

import { checkAssets } from "./site-assets.mjs";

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

async function request(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(15000), cache: "no-store" });
    if (response.ok) return response;
    if (response.status !== 429 && response.status < 500) throw Error(url + " returned " + response.status);
    await wait(2000 * (attempt + 1));
  }
  throw Error("Provider unavailable for " + url);
}

async function json(url) {
  const response = await request(url);
  return response.json();
}

async function checkMaster() {
  const base = "https://tonapi.io/v2/blockchain/accounts/" + MASTER + "/methods/";
  const data = await json(base + "get_jetton_data");
  await wait(1200);
  const next = await json(base + "get_next_admin_address");
  verifyContract(data, next);
  console.log("Contract", {supply: data.decoded.total_supply, mintable: false, admin: null, nextAdmin: null});
  await wait(1200);
  const token = await json("https://tonapi.io/v2/jettons/" + MASTER);
  assert.equal(token.metadata.image, logo);
  assert.equal(token.metadata.name, "BlueCoin");
  const holders = parseJetton(token);
  console.log("TonAPI index", {holders, verification: token.verification});
  await wait(1200);
  const usd = parseRates(await json("https://tonapi.io/v2/rates?tokens=" + MASTER + "&currencies=usd,ton"));
  console.log("Indexed USD price", usd ?? "no quote");
}

async function checkPool() {
  const pool = parsePool(await json("https://api.ston.fi/v1/pools/" + POOL));
  console.log("STON.fi reserves, estimated pool USD and low-liquidity flag", pool);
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
  const checks = {master: checkMaster, pool: checkPool, public: checkPublic};
  for (const name of process.argv.slice(2)) {
    assert.ok(Object.hasOwn(checks, name), "Expected master, pool or public");
    try { await checks[name](); }
    catch (error) { console.error(name, error.message); process.exitCode = 1; }
  }
}
