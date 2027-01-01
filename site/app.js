import { MASTER, POOL, parsePool, parseJettonDetails, parseRates, matchesMaster, createTonApiScheduler, retryAfterMs } from "./market.mjs?v=be4c1615500db239";

const el = id => document.getElementById(id);
const show = (id, value) => { el(id).textContent = value; };
const format = (number, digits = 7) => new Intl.NumberFormat("en-US", {
  maximumSignificantDigits: digits
}).format(number);

const tonApi = createTonApiScheduler({maxWaitMs:9000});

async function get(url, gate=null) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal, credentials: "omit", redirect: "error" });
    if (!response.ok) {
      if(gate && (response.status===429 || response.status===503))
        gate.defer(retryAfterMs(response.headers?.get("retry-after")) ?? 5000);
      throw Error("HTTP " + response.status);
    }
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

let persian = false;
let snapshot = null;
const tr = (en, fa) => persian ? fa : en;
const labels = Array.from(document.querySelectorAll("[data-fa]"), node => [node, node.textContent]);
const copyText = () => tr("Copy address", "کپی آدرس");

function compare() {
  const value = el("addressInput").value.trim();
  const state = !value ? "empty" : matchesMaster(value) ? "match" : "different";
  el("match").dataset.state = state;
  show("match", {
    empty: tr("Accepts EQ, UQ and raw TON addresses.", "قالب‌های EQ، UQ و آدرس خام TON پذیرفته می‌شوند."),
    match: tr("This address matches the BLUEX master.", "این آدرس با قرارداد اصلی BLUEX یکسان است."),
    different: tr("No match. Check the full master address.", "آدرس مطابقت ندارد. آدرس کامل قرارداد اصلی را بررسی کنید.")
  }[state]);
}

function setLanguage(fa) {
  persian = fa;
  document.documentElement.lang = tr("en", "fa");
  document.documentElement.dir = tr("ltr", "rtl");
  for (const [node, en] of labels) node.textContent = tr(en, node.dataset.fa);
  el("language").lang = tr("fa", "en");
  show("language", tr("فارسی", "English"));
  show("copyLabel", copyText());
  compare();
  if (snapshot) render(snapshot);
}

function renderPool(result, time) {
  const ok = result.status === "fulfilled";
  el("liveStatus").classList.toggle("is-live", ok);
  if (!ok) {
    for (const id of ["priceGram", "poolRatio", "gramReserve", "bluexReserve", "poolUsd"]) show(id, "—");
    show("poolRisk", tr("Pool data unavailable", "داده‌های استخر در دسترس نیست"));
    show("poolTime", tr("STON.fi unavailable", "دسترسی به STON.fi برقرار نیست"));
    return;
  }
  const {gram, bluex, usd, shallow} = result.value;
  show("priceGram", format(gram / bluex));
  show("poolRatio", format(bluex / gram));
  show("gramReserve", format(gram, 9));
  show("bluexReserve", format(bluex, 9));
  const dollars = usd && usd >= 0.01 ? usd.toLocaleString("en-US", {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  }) : null;
  show("poolUsd", usd ? "$" + (dollars ?? format(usd, 4)) : "—");
  show("poolRisk", shallow ?
    tr("STON.fi flags low liquidity", "هشدار نقدینگی پایین در STON.fi") :
    tr("Check liquidity before trading", "پیش از معامله نقدینگی را بررسی کنید"));
  show("poolTime", tr("Fetched ", "دریافت در ") + time + " UTC");
}

// Schedule only after completion. Older slow responses cannot overwrite a newer refresh.
async function refresh() {
  const results = await Promise.allSettled([
    get("https://api.ston.fi/v1/pools/" + POOL).then(parsePool),
    tonApi.schedule(()=>get("https://tonapi.io/v2/jettons/" + MASTER,tonApi)).then(parseJettonDetails),
    tonApi.schedule(()=>get("https://tonapi.io/v2/rates?tokens=" + MASTER + "&currencies=usd,ton",tonApi)).then(parseRates)
  ]);
  snapshot = { results, time: new Date().toISOString().slice(11, 19) };
  render(snapshot);
  setTimeout(refresh, 60000);
}

function render({results: [pool, holders, price], time}) {
  renderPool(pool, time);
  show("holders", holders.status === "fulfilled" ? holders.value.holders.toLocaleString("en-US") : "—");
  const verification = holders.status === "fulfilled" ? holders.value.verification : null;
  const classifications = {
    none: tr("none · no verification classification", "none · بدون طبقه‌بندی تأیید"),
    whitelist: tr("whitelist · TonAPI classification", "whitelist · طبقه‌بندی TonAPI"),
    graylist: tr("graylist · TonAPI classifies as graylisted", "graylist · فهرست خاکستری TonAPI"),
    blacklist: tr("blacklist · TonAPI warning", "blacklist · هشدار TonAPI")
  };
  show("indexVerification", verification === null ? tr("Unavailable", "در دسترس نیست") : classifications[verification]);
  el("indexVerification").dataset.state = verification ?? "unavailable";
  show("usdRate", price.status !== "fulfilled" ? tr("Unavailable", "در دسترس نیست") :
    price.value === null ? tr("No quote", "بدون قیمت") : "$" + format(price.value));
}

let resetCopy;
el("copyContract").addEventListener("click", async () => {
  clearTimeout(resetCopy);
  const code = el("contractAddress");
  if (code.textContent.trim() !== MASTER) {
    show("copyLabel", tr("Address mismatch", "مغایرت آدرس"));
    return;
  }
  try {
    await navigator.clipboard.writeText(MASTER);
    show("copyLabel", tr("Copied", "کپی شد"));
  } catch {
    window.getSelection()?.selectAllChildren(code);
    show("copyLabel", tr("Copy manually", "دستی کپی کنید"));
  }
  resetCopy = setTimeout(() => show("copyLabel", copyText()), 2200);
});

el("addressInput").addEventListener("input", compare);
el("addressInput").disabled = false;
el("language").addEventListener("click", () => {
  setLanguage(!persian);
  try { localStorage.setItem("bluex.language", document.documentElement.lang); } catch { /* Optional preference */ }
});
let language;
try { language = localStorage.getItem("bluex.language"); } catch { /* Private browsing */ }
setLanguage(language === "fa");
el("language").hidden = false;
el("copyContract").hidden = false;
refresh();
