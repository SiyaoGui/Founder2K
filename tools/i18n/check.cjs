// Language audit: open every route in every language and report text that is not in that language.
// Usage: node check.cjs <base-url> <out.json> [cookie-header]
const { chromium } = require("playwright");
const fs = require("fs");
const base = process.argv[2] || "http://127.0.0.1:8790";
const outFile = process.argv[3] || "/tmp/lang-audit.json";
const cookie = process.argv[4] || "";
const only = (process.env.LANGS || "da,en,zh").split(",");
const routeFilter = process.env.ROUTES ? new RegExp(process.env.ROUTES) : null;

const hash = (h) => ({ path: "/", hash: h });
let routes = [
  ...["home", "sprints", "sprint?track=ai", "sprint?track=bio", "sprint?track=hardware", "sprint?track=nonai", "how", "callback", "apply", "workspace", "principles", "privacy", "support",
    "hub", "cohorts", "people", "school", "community", "teamspace", "projects", "decisions", "opportunities", "helpdesk", "operations", "nosuchpage"].map(hash),
  ...["women", "women/program", "women/school", "women/mentors", "women/investors", "women/community", "women/resources", "women/contact", "women/login", "women/register",
    "women/complete", "women/account", "women/edit", "women/inbox", "women/members", "women/projects"].map(hash),
  { path: "/factory", hash: "" }, { path: "/signin", hash: "" }, { path: "/signin?join=1", hash: "" }, { path: "/signin/verify?e=someone%40example.com&t=" + "0".repeat(48), hash: "" }, { path: "/signin/verify", hash: "" }, { path: "/venue", hash: "" }, { path: "/no-such-path", hash: "" },
];
if (routeFilter) routes = routes.filter((r) => routeFilter.test(r.path + "#" + r.hash));

const CJK = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/;
const ALLOW_LATIN = new Set(("Founder2K AI Claude LinkedIn MCP API PDF CSV URL STL PLA OpenSCAD Lovable Bolt Kling TikTok Instagram Notion Gmail " +
  "DTU KU CBS ITU EU EIC EUIPO SME UKRI Innovationsfonden Copenhagen Demo Day").split(/\s+/).map((w) => w.toLowerCase()));
const EN_STOP = new Set("the and with your you of are this that from on in an or not will can our we it as how what who about when new more all only after before each every page back save view open join apply sign here there has been was were which these those they their them its into than then also just like get make use need want".split(" "));
const DA_STOP = new Set("og ikke det af på er med som du din dit jeres skal har eller hvis også efter før alle uden ved kan vores jer dig mig".split(" "));

function flag(lang, text) {
  const t = text.trim();
  if (!t) return null;
  if (lang !== "zh" && CJK.test(t)) return "cjk";
  if (lang === "zh") {
    const words = (t.replace(/https?:\/\/\S+|\S+@\S+|\b[\w.-]+\.(com|dk|org|eu|io|ai|net)\b/g, "").match(/[A-Za-z][A-Za-z0-9'-]+/g) || []).filter((w) => !ALLOW_LATIN.has(w.toLowerCase()));
    return words.length ? "latin:" + words.slice(0, 6).join(",") : null;
  }
  const words = (t.toLowerCase().match(/[a-zæøåéü']+/g) || []);
  if (lang === "da") { const hit = words.filter((w) => EN_STOP.has(w)); return hit.length ? "english:" + hit.slice(0, 4).join(",") : null; }
  if (lang === "en") { const hit = words.filter((w) => DA_STOP.has(w) || /[æøå]/.test(w)); return hit.length ? "danish:" + hit.slice(0, 4).join(",") : null; }
  return null;
}

(async () => {
  const browser = await chromium.launch();
  const report = { base, when: new Date().toISOString(), langs: {} };
  await Promise.all(only.map(async (lang) => {
    const ctx = await browser.newContext({ locale: lang === "zh" ? "zh-CN" : lang, viewport: { width: 1280, height: 900 } });
    if (cookie) await ctx.addCookies(cookie.split(";").map((c) => { const [n, ...v] = c.trim().split("="); return { name: n, value: v.join("="), url: base }; }));
    await ctx.addInitScript((l) => { try { localStorage.setItem("f2k_lang", l); } catch {} }, lang);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
    const L = (report.langs[lang] = { routes: {}, missing: {}, errors });
    let i = 0;
    for (const r of routes) {
      const url = `${base}${r.path}${r.path.includes("?") ? "&" : "?"}v=${i++}${r.hash ? "#" + r.hash : ""}`;
      try {
        await page.goto(url, { waitUntil: "load", timeout: 30000 });
        await page.waitForFunction(() => !document.querySelector(".f2k-boot"), null, { timeout: 15000 });
        await page.waitForTimeout(900);
      } catch (e) { L.routes[r.path + "#" + r.hash] = { error: String(e).slice(0, 200) }; continue; }
      const items = await page.evaluate(() => {
        const out = [];
        const skip = (el) => { for (let e = el; e; e = e.parentElement) { if (e.hasAttribute("data-no-tr") || e.getAttribute("translate") === "no") return true; if (["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA"].includes(e.tagName)) return true; } return false; };
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) { const v = (n.nodeValue || "").trim(); if (v && n.parentElement && !skip(n.parentElement)) out.push({ t: v, where: n.parentElement.tagName }); }
        for (const el of document.querySelectorAll("[placeholder],[aria-label],[title],[alt],[data-l],input")) {
          if (skip(el)) continue;
          for (const a of ["placeholder", "aria-label", "title", "alt", "data-l"]) { const v = el.getAttribute(a); if (v) out.push({ t: v, where: "@" + a }); }
          if (el.tagName === "INPUT" && /^(submit|button|reset)$/i.test(el.type) && el.value) out.push({ t: el.value, where: "@value" });
        }
        out.push({ t: document.title, where: "@document.title" });
        const md = document.querySelector('meta[name="description"]'); if (md) out.push({ t: md.content, where: "@meta" });
        out.push({ t: document.documentElement.lang, where: "@html.lang" });
        return out;
      });
      const flagged = [];
      for (const it of items) { if (it.where === "@html.lang") continue; const f = flag(lang, it.t); if (f) { flagged.push({ ...it, f }); if (f === "cjk") L.missing[it.t] = (L.missing[it.t] || 0) + 1; } }
      L.routes[r.path + "#" + r.hash] = { texts: items.length, all: [...new Set(items.filter((x) => x.where !== "@html.lang").map((x) => x.t))], flagged, htmlLang: items.find((x) => x.where === "@html.lang")?.t };
    }
    await ctx.close();
  }));
  await browser.close();
  fs.writeFileSync(outFile, JSON.stringify(report, null, 1));
  for (const [lang, L] of Object.entries(report.langs)) {
    const total = Object.values(L.routes).reduce((a, r) => a + (r.flagged ? r.flagged.length : 0), 0);
    const errs = Object.entries(L.routes).filter(([, r]) => r.error).map(([k]) => k);
    console.log(`${lang}: ${Object.keys(L.routes).length} routes, ${total} flagged, ${Object.keys(L.missing).length} distinct untranslated CJK, page errors ${L.errors.length}${errs.length ? ", load failures: " + errs.join(" ") : ""}`);
  }
})();
