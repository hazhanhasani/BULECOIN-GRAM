// Give each changed asset a new public URL while retaining stable source filenames.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";

const path = name => new URL("../site/" + name, import.meta.url);
const read = name => readFileSync(path(name), "utf8");
const revision = text => createHash("sha256").update(text).digest("hex").slice(0, 16);

function link(text, name, content) {
  const re = new RegExp('"\\./' + name.replace(".", "\\.") + '(?:\\?v=[0-9a-f]+)?"', 'g');
  assert.equal((text.match(re) || []).length, 1, "Expected one reference to " + name);
  return text.replace(re, '"./' + name + '?v=' + revision(content) + '"');
}

export function versionedSite(html, app, market, styles) {
  // Compute hashes from the leaves up, so a change in market also invalidates app.
  const js = link(app, "market.mjs", market);
  const index = link(link(html, "app.js", js), "styles.css", styles);
  return { "app.js": js, "index.html": index };
}

export function checkAssets({ write = false } = {}) {
  const expected = versionedSite(read("index.html"), read("app.js"), read("market.mjs"), read("styles.css"));
  for (const [file, text] of Object.entries(expected)) {
    if (text === read(file)) continue;
    if (!write) throw Error("Run node tools/site-assets.mjs to update asset URLs in " + file);
    writeFileSync(path(file), text);
    console.log("Updated site/" + file);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) checkAssets({write: true});
