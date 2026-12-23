// mxTorrent — interactions de l'accueil : animations, 3D, liens magnet. La langue, l'installation
// et le pied de page sont dans commun.js, partagé par toutes les pages.
import { $, $$, lang, onLang, reduced, say } from "./commun.js";

// ------------------------------------------------------------------ titre lettre par lettre
function splitTitles() {
  let delay = 0.15;
  $$(".split").forEach((el) => {
    const text = el.textContent;
    el.setAttribute("aria-label", text);
    el.textContent = "";
    text.split(" ").forEach((word, wi, words) => {
      const w = document.createElement("span");
      w.className = "word";
      w.setAttribute("aria-hidden", "true");
      for (const c of word) {
        const s = document.createElement("span");
        s.className = "ch";
        s.textContent = c;
        s.style.animationDelay = `${delay}s`;
        delay += 0.028;
        w.appendChild(s);
      }
      el.appendChild(w);
      if (wi < words.length - 1) el.appendChild(document.createTextNode(" "));
    });
  });
}
onLang(splitTitles);

// ------------------------------------------------------------------ apparitions au défilement
const revealObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add("in");
      revealObs.unobserve(e.target);
    }
  });
}, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
$$(".reveal").forEach((el) => {
  // Décalage en cascade entre éléments frères.
  const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
  el.style.setProperty("--d", `${Math.min(sibs.indexOf(el), 8) * 0.08}s`);
  revealObs.observe(el);
});

// ------------------------------------------------------------------ compteurs
const countObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    countObs.unobserve(e.target);
    const el = e.target;
    const to = Number(el.dataset.count);
    const suffix = el.dataset.suffix || "";
    const t0 = performance.now();
    const dur = reduced ? 1 : 1600;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const v = Math.round(to * (1 - Math.pow(1 - k, 4)));
      el.textContent = v + suffix;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}, { threshold: 0.6 });
$$("[data-count]").forEach((el) => countObs.observe(el));

// ------------------------------------------------------------------ navigation
const nav = $("#nav");
const progress = $(".read-progress span");
let lastY = scrollY;
function onScroll() {
  const y = scrollY;
  nav.classList.toggle("scrolled", y > 20);
  nav.classList.toggle("hidden", y > lastY && y > 400 && !menu.classList.contains("open"));
  lastY = y;
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
}
addEventListener("scroll", onScroll, { passive: true });

const links = $$(".nav-links a");
const sections = links.map((a) => $(a.getAttribute("href"))).filter(Boolean);
const navObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
    }
  });
}, { rootMargin: "-45% 0px -50% 0px" });
sections.forEach((s) => navObs.observe(s));

// Menu plein écran du téléphone.
const burger = $(".burger");
const menu = $("#menu");
function setMenu(open) {
  burger.setAttribute("aria-expanded", String(open));
  if (open) {
    menu.hidden = false;
    requestAnimationFrame(() => menu.classList.add("open"));
  } else {
    menu.classList.remove("open");
    setTimeout(() => { if (!menu.classList.contains("open")) menu.hidden = true; }, 700);
  }
  document.body.style.overflow = open ? "hidden" : "";
}
burger.addEventListener("click", () => setMenu(burger.getAttribute("aria-expanded") !== "true"));
$$("#menu a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

onScroll();

// ------------------------------------------------------------------ effets de pointeur
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

// Cartes inclinées en 3D, avec un projecteur qui suit le pointeur.
$$(".tilt").forEach((card) => {
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.style.setProperty("--mx", `${x * 100}%`);
    card.style.setProperty("--my", `${y * 100}%`);
    if (fine && !reduced) card.style.transform = `rotateX(${(0.5 - y) * 14}deg) rotateY(${(x - 0.5) * 16}deg) translateZ(10px)`;
  });
  card.addEventListener("pointerleave", () => { card.style.transform = ""; });
});

// Boutons « aimantés ».
if (fine && !reduced) {
  $$(".magnetic").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      b.style.transform = `translate(${x * 0.25}px, ${y * 0.35}px)`;
    });
    b.addEventListener("pointerleave", () => { b.style.transform = ""; });
  });
  const glow = $(".cursor-glow");
  addEventListener("pointermove", (e) => { glow.style.setProperty("--gx", `${e.clientX}px`); glow.style.setProperty("--gy", `${e.clientY}px`); }, { passive: true });
}

// Appareils de l'aperçu : parallaxe au défilement et au pointeur.
const devices = $(".devices");
const laptop = $(".laptop");
const phone = $(".phone");
let mxp = 0, myp = 0;
addEventListener("pointermove", (e) => { mxp = e.clientX / innerWidth - 0.5; myp = e.clientY / innerHeight - 0.5; }, { passive: true });
function animateDevices() {
  const r = devices.getBoundingClientRect();
  if (r.bottom > 0 && r.top < innerHeight) {
    const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight; // -1 à 1
    laptop.style.transform = `rotateX(${10 + k * 12 - myp * 6}deg) rotateY(${-8 + k * 10 + mxp * 10}deg)`;
    phone.style.transform = `rotateY(${-18 + k * 24 + mxp * 16}deg) rotateX(${8 - k * 8}deg) translateZ(80px) translateY(${k * 60}px)`;
  }
  requestAnimationFrame(animateDevices);
}
if (!reduced) requestAnimationFrame(animateDevices);

// ------------------------------------------------------------------ étapes du fonctionnement
const how = $("#fonctionnement");
const steps = $$(".step");
const stepObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => e.target.classList.toggle("active", e.isIntersecting));
}, { rootMargin: matchMedia("(max-width: 640px)").matches ? "-50% 0px -20% 0px" : "-40% 0px -40% 0px" });
steps.forEach((s) => stepObs.observe(s));
function howProgress() {
  const r = how.getBoundingClientRect();
  const total = r.height - innerHeight;
  return Math.max(0, Math.min(1, -r.top / (total || 1)));
}

// ------------------------------------------------------------------ formulaires magnet
function looksLikeTorrent(v) {
  v = v.trim();
  return /^magnet:\?/i.test(v) || /^[0-9a-f]{40}$/i.test(v) || /^[a-z2-7]{32}$/i.test(v) || /^https?:\/\/.+/i.test(v);
}
$$("form.magnet-form, form.footer-magnet").forEach((f) => f.addEventListener("submit", (e) => {
  const input = f.querySelector("input");
  if (!input.value.trim()) {
    e.preventDefault();
    location.href = `app/?lang=${lang}`;
    return;
  }
  if (!looksLikeTorrent(input.value)) {
    e.preventDefault();
    input.animate([{ transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(0)" }], { duration: 300, iterations: 2 });
    say(lang === "en" ? "That doesn't look like a magnet link or an info hash." : "Ce n'est pas un lien magnet ni une empreinte.");
  }
}));

// ------------------------------------------------------------------ 3D
(async () => {
  const S = await import("./scenes.js");
  if (!S.supportsWebGL()) return;
  try {
    const hero = S.heroSwarm($("#hero-canvas"));
    const meterFill = $("#how-meter-fill");
    const meterText = $("#how-meter-text");
    const cube = S.piecesCube($("#how-canvas"), howProgress, (pct) => {
      meterFill.style.transform = `scaleX(${pct / 100})`;
      meterText.textContent = `${pct} %`;
    });
    const box = S.sandbox($("#shield-canvas"));
    const k = S.knot($("#cta-canvas"));
    $(".hero-fallback").style.opacity = "0.5";
    if (reduced) [hero, cube, box, k].forEach((s) => s.renderOnce());
  } catch (e) {
    console.warn("3D indisponible :", e);
  }
})();
