// Le site en visiteur : pied de page de chaque page dans les deux langues, liens, retour en
// haut, fiche d'installation, lecture hors ligne et caches des autres sites laissés intacts.
//   node tests/site.cjs http://localhost:8000        (dist/ construit et servi)
const { chromium } = require("playwright");
const BASE = (process.argv[2] || "http://localhost:8000").replace(/\/?$/, "/");
let failed = 0;
const ok = (c, m) => { console.log(`${c ? "ok" : "ÉCHEC"} : ${m}`); if (!c) failed++; };

const TEXTS = {
  fr: ["© 2026 Maxime Nathan Lestage. Tous droits réservés.",
    "mxTorrent est un projet indépendant, sans lien avec BitTorrent, WebTorrent ou qBittorrent. Les noms et marques cités appartiennent à leurs propriétaires.",
    "Conçu et développé par Maxime Nathan Lestage", "Produit", "Ressources", "Du même auteur", "Informations légales", "Installer l'application"],
  en: ["© 2026 Maxime Nathan Lestage. All rights reserved.",
    "mxTorrent is an independent project, not affiliated with BitTorrent, WebTorrent or qBittorrent. The names and trademarks quoted belong to their owners.",
    "Designed and developed by Maxime Nathan Lestage", "Product", "Resources", "By the same author", "Legal", "Install the app"],
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ locale: "fr-FR", reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  for (const lang of ["fr", "en"]) {
    for (const path of ["", "legal.html", "offline.html", "404.html"]) {
      const name = `${path || "accueil"} (${lang})`;
      await page.goto(`${BASE}${path}?lang=${lang}`);
      await page.waitForFunction(() => document.querySelector("[data-lang-link][aria-current]"));
      const f = await page.evaluate(() => {
        const footer = document.querySelector("footer.footer");
        return {
          text: footer.textContent.replace(/\s+/g, " "),
          empty: [...document.querySelectorAll("[data-i18n]")].filter((e) => !e.textContent.trim()).map((e) => e.dataset.i18n),
          links: [...footer.querySelectorAll("a")].map((a) => a.href).filter((h) => h.startsWith(location.origin)),
          manifest: document.querySelector("link[rel=manifest]").href,
          shown: [...document.querySelectorAll(".bi")].filter((e) => e.offsetParent && e.lang !== document.documentElement.lang).length,
        };
      });
      const missing = TEXTS[lang].filter((t) => !f.text.includes(t));
      ok(!missing.length && !f.empty.length && !f.shown, `pied de page ${name} ${[...missing, ...f.empty]}`);
      // Chaque lien du site répond, chaque ancre existe.
      const dead = [];
      for (const href of new Set(f.links)) {
        const res = await ctx.request.get(href.split("#")[0]);
        const id = href.split("#")[1];
        if (res.status() !== 200 && !href.includes("404.html")) dead.push(`${res.status()} ${href}`);
        else if (id && id !== "top" && !(await res.text()).includes(`id="${id}"`)) dead.push(href);
      }
      ok(!dead.length, `liens ${name} ${dead}`);
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await page.click(".to-top");
      await page.waitForFunction(() => scrollY < 2, null, { timeout: 5000 }).catch(() => {});
      ok(await page.evaluate(() => scrollY < 2) && page.url().includes(path), `retour en haut ${name}`);
      const m = await (await ctx.request.get(f.manifest)).json();
      ok(m.lang === lang && m.id === "/mxTorrent/app/" && m.scope === "./", `manifeste ${name}`);
    }
  }
  // Changer de langue depuis le pied de page, sans recharger.
  await page.goto(BASE + "legal.html?lang=en");
  await page.click('[data-lang-link="fr"]');
  ok((await page.textContent("h1")) === "Informations légales" && page.url().includes("lang=fr"), "langue changée depuis le pied de page");
  ok(!errors.length, `aucune erreur de script ${errors}`);
  await ctx.close();

  // Une seule visite, puis plus de réseau : les pages gardent leur style et leurs scripts.
  const once = await browser.newContext({ locale: "fr-FR", viewport: { width: 390, height: 844 } });
  const p = await once.newPage();
  await p.goto(BASE + "robots.txt");
  await p.evaluate(() => Promise.all(["autre-site", "mx-core-ancien", "mx-runtime-ancien", "mx-share"].map((n) => caches.open(n))));
  await p.goto(BASE);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 });
  await p.waitForTimeout(500);
  const keys = await p.evaluate(() => caches.keys());
  ok(keys.includes("autre-site") && keys.includes("mx-share") && !keys.some((k) => k.endsWith("-ancien")), `caches : ${keys}`);
  await once.setOffline(true);
  for (const [path, title] of [["", "mxTorrent —"], ["legal.html", "Informations légales"], ["jamais/vue", "Hors ligne"]]) {
    await p.goto(BASE + path);
    const styled = await p.evaluate(() => getComputedStyle(document.querySelector(".to-top")).borderRadius === "50%");
    const scripted = await p.waitForFunction(() => document.querySelector("[data-lang-link][aria-current]") && document.querySelector("#net-status").textContent === "Hors ligne", null, { timeout: 5000 }).then(() => true, () => false);
    ok((await p.title()).startsWith(title) && styled && scripted, `hors ligne après une seule visite : ${path || "accueil"}`);
  }
  await once.setOffline(false);
  // Un lien magnet ouvert ne reste pas dans le cache.
  await p.goto(BASE + "?magnet=essai");
  await p.waitForTimeout(500);
  const urls = await p.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat());
  ok(!urls.some((u) => u.includes("magnet")), "aucun lien magnet dans le cache");
  await browser.close();
  console.log(failed ? `${failed} échec(s)` : "OK : site complet");
  process.exit(failed ? 1 : 0);
})();
