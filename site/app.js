import { MASTER, POOL, parsePool, parseJetton, parseRates } from "./market.mjs";

const el = id => document.getElementById(id);
const show = (id, value) => { el(id).textContent = value; };
const format = (number, digits = 7) => new Intl.NumberFormat("en-US", {
  maximumSignificantDigits: digits
}).format(number);

async function get(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal, credentials: "omit" });
    if (!response.ok) throw Error("HTTP " + response.status);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function renderPool(result) {
  const ok = result.status === "fulfilled";
  el("liveStatus").classList.toggle("is-live", ok);
  if (!ok) {
    for (const id of ["priceGram", "poolRatio", "gramReserve", "bluexReserve", "poolUsd"]) show(id, "—");
    show("poolRisk", "Pool data unavailable");
    show("poolTime", "STON.fi unavailable");
    return;
  }
  const {gram, bluex, usd, shallow} = result.value;
  show("priceGram", format(gram / bluex));
  show("poolRatio", format(bluex / gram));
  show("gramReserve", format(gram, 9));
  show("bluexReserve", format(bluex, 9));
  show("poolUsd", usd ? "$" + format(usd, 4) : "—");
  show("poolRisk", shallow ? "STON.fi flags low liquidity" : "Check liquidity before trading");
  show("poolTime", "Fetched " + new Date().toISOString().slice(11, 19) + " UTC");
}

// Schedule only after completion. Older slow responses cannot overwrite a newer refresh.
async function refresh() {
  const [pool, holders, price] = await Promise.allSettled([
    get("https://api.ston.fi/v1/pools/" + POOL).then(parsePool),
    get("https://tonapi.io/v2/jettons/" + MASTER).then(parseJetton),
    get("https://tonapi.io/v2/rates?tokens=" + MASTER + "&currencies=usd,ton").then(parseRates)
  ]);
  renderPool(pool);
  show("holders", holders.status === "fulfilled" ? holders.value.toLocaleString("en-US") : "—");
  show("usdRate", price.status !== "fulfilled" ? "Unavailable" :
    price.value === null ? "No quote" : "$" + format(price.value));
  setTimeout(refresh, 60000);
}

el("copyContract").addEventListener("click", async () => {
  const button = el("copyContract");
  const code = el("contractAddress");
  try {
    if (code.textContent.trim() !== MASTER) throw Error("Address mismatch");
    await navigator.clipboard.writeText(MASTER);
    button.textContent = "Copied";
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(code);
    button.textContent = "Copy selection manually";
  }
  setTimeout(() => { button.textContent = "Copy address"; }, 2200);
});

show("year", new Date().getFullYear());
refresh();
