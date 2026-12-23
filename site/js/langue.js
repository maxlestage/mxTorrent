// Langue de la page, choisie avant l'affichage : l'adresse (?lang=en), le dernier choix,
// puis le navigateur. Sans ce script, la page reste en français.
(() => {
  const ok = (l) => l === "fr" || l === "en";
  let lang = new URLSearchParams(location.search).get("lang");
  try {
    if (ok(lang)) localStorage.setItem("mx-lang", lang);
    else lang = localStorage.getItem("mx-lang");
  } catch {}
  if (!ok(lang)) lang = (navigator.language || "fr").toLowerCase().startsWith("fr") ? "fr" : "en";
  document.documentElement.lang = lang;
})();
