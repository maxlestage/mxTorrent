// mxTorrent — ce que toutes les pages partagent : langue, installation, pied de page,
// service worker. La langue de départ est posée par langue.js.
import { EN } from "./i18n.js";

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ------------------------------------------------------------------ langue
// Le français est dans le HTML ; l'anglais vient de i18n.js.
const FR = { "ft.offline": "Hors ligne" };
$$("[data-i18n]").forEach((el) => { FR[el.dataset.i18n] ??= el.textContent; });
$$("[data-i18n-placeholder]").forEach((el) => { FR["ph:" + el.dataset.i18nPlaceholder] = el.placeholder; });
$$("[data-i18n-label]").forEach((el) => { FR["label:" + el.dataset.i18nLabel] = el.getAttribute("aria-label"); });
const title = { fr: document.title, en: $("title").dataset.en || document.title };

export let lang = document.documentElement.lang === "en" ? "en" : "fr";
const text = (key) => (lang === "en" ? EN[key] : null) ?? FR[key];

const listeners = [];
/** Appelle `f` tout de suite, puis à chaque changement de langue. */
export function onLang(f) { listeners.push(f); f(); }

function applyLang() {
  document.documentElement.lang = lang;
  document.title = title[lang];
  $$("[data-i18n]").forEach((el) => {
    const v = text(el.dataset.i18n);
    if (v != null) el.textContent = v;
  });
  $$("[data-i18n-placeholder]").forEach((el) => { el.placeholder = text("ph:" + el.dataset.i18nPlaceholder); });
  $$("[data-i18n-label]").forEach((el) => el.setAttribute("aria-label", text("label:" + el.dataset.i18nLabel)));
  $$("[data-lang-label]").forEach((el) => { el.textContent = lang === "en" ? "FR" : "EN"; });
  $$("[data-lang-link]").forEach((a) => {
    if (a.dataset.langLink === lang) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
  // La fiche d'installation suit la langue : c'est la même application (même « id »).
  $("link[rel=manifest]")?.setAttribute("href", lang === "en" ? "manifest.en.webmanifest" : "manifest.webmanifest");
  // Les liens vers le client gardent la langue choisie.
  $$("a[href^='app/'], form.magnet-form, form.footer-magnet").forEach((el) => {
    if (el.tagName === "A") el.setAttribute("href", `app/?lang=${lang}`);
    else {
      let h = el.querySelector("input[name=lang]");
      if (!h) { h = document.createElement("input"); h.type = "hidden"; h.name = "lang"; el.appendChild(h); }
      h.value = lang;
    }
  });
  listeners.forEach((f) => f());
}

function setLang(l) {
  lang = l;
  try { localStorage.setItem("mx-lang", l); } catch {}
  // L'adresse ne doit pas dire une autre langue que la page.
  const url = new URL(location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.set("lang", l);
    history.replaceState(null, "", url);
  }
  applyLang();
}
$$(".lang-toggle").forEach((b) => b.addEventListener("click", () => setLang(lang === "en" ? "fr" : "en")));
$$("[data-lang-link]").forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  setLang(a.dataset.langLink);
}));
applyLang();

// ------------------------------------------------------------------ message passager
export function say(message) {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(say.t);
  say.t = setTimeout(() => toast.classList.remove("show"), 3200);
}

// ------------------------------------------------------------------ installation (PWA)
let deferred = null;
const showInstall = (yes) => $$("[data-install]").forEach((b) => { b.hidden = !yes; });
const showDone = () => { const p = $("#install-done"); if (p) p.hidden = false; };
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferred = e;
  showInstall(true);
});
$$("[data-install]").forEach((b) => b.addEventListener("click", async () => {
  if (!deferred) return;
  deferred.prompt();
  await deferred.userChoice;
  deferred = null;
  showInstall(false);
}));
addEventListener("appinstalled", () => {
  showInstall(false);
  showDone();
  say(lang === "en" ? "mxTorrent is installed 🎉" : "mxTorrent est installé 🎉");
});
if (matchMedia("(display-mode: standalone)").matches) showDone();

// ------------------------------------------------------------------ pied de page
// Avec <base> (pages 404 et hors ligne), « #top » mènerait à l'accueil : on remonte ici.
if ($("base")) $$(".to-top").forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
}));
function netStatus() {
  const el = $("#net-status");
  if (!el) return;
  el.dataset.i18n = navigator.onLine ? "ft.online" : "ft.offline";
  el.textContent = text(el.dataset.i18n);
  $(".pulse").classList.toggle("off", !navigator.onLine);
}
addEventListener("online", netStatus);
addEventListener("offline", netStatus);
netStatus();

// Logo animé du pied de page (canevas 2D : pas besoin d'un contexte WebGL de plus).
(function footerLogo() {
  const c = $("#footer-canvas");
  if (!c) return;
  const g = c.getContext("2d");
  const dpr = Math.min(devicePixelRatio, 2);
  c.width = c.height = 120 * dpr;
  g.scale(dpr, dpr);
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) requestAnimationFrame(draw); }).observe(c);
  function draw(now) {
    const t = reduced ? 0 : now / 1000;
    g.clearRect(0, 0, 120, 120);
    const orbits = [["#8b5cf6", 50, 16, -24, 3.5], ["#22d3ee", 40, 12, 42, 3], ["#ec4899", 30, 9, 100, 2.5]];
    orbits.forEach(([col, rx, ry, deg, w], k) => {
      g.save();
      g.translate(60, 60);
      g.rotate((deg * Math.PI) / 180 + t * 0.15);
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.stroke();
      const a = t * (1 + k * 0.45) + k * 2;
      g.fillStyle = col;
      g.shadowColor = col;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(Math.cos(a) * rx, Math.sin(a) * ry, 5 - k * 0.8, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
    const grd = g.createLinearGradient(48, 48, 72, 72);
    grd.addColorStop(0, "#8b5cf6");
    grd.addColorStop(1, "#22d3ee");
    g.fillStyle = grd;
    g.shadowColor = "#8b5cf6";
    g.shadowBlur = 20;
    g.beginPath();
    g.arc(60, 60, 12 + Math.sin(t * 2) * 1.2, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    if (visible && !reduced) requestAnimationFrame(draw);
  }
})();

// ------------------------------------------------------------------ hors ligne
if ("serviceWorker" in navigator) {
  const register = () => navigator.serviceWorker.register(new URL("../sw.js", import.meta.url), { updateViaCache: "none" }).catch(() => {});
  if (document.readyState === "complete") register();
  else addEventListener("load", register);
}
