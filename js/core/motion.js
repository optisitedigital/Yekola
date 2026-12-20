import { entierBorne, creerElement } from "./security.js";

const COULEURS_CONFETTIS = Object.freeze(["#ffffff", "#ff0000", "#a80000", "#111111", "#7cf0a8", "#ffffff"]);
const COULEURS_PARTICULES = Object.freeze(["#ffffff", "#ff0000", "#ffffff", "#111111"]);
const CLASSES_TEMPORAIRES = new Set(["secousse", "succes-pop", "tuile-juste", "tuile-faux", "compteur-monte"]);
const MAX_CONFETTIS = 90;
const MAX_PARTICULES = 24;
const MAX_EFFETS_SIMULTANES = 2;
const DELAI_RELACHE_MS = 90;

const requeteReduit = window.matchMedia("(prefers-reduced-motion: reduce)");
const suiviCompteurs = new WeakMap();
const parallaxes = new Set();
const parallaxesVisibles = new Set();

let observateurRevelation = null;
let observateurParallaxe = null;
let enteteElement = null;
let rafProgramme = false;
let initialise = false;

export function reduit() {
  return requeteReduit.matches;
}

function appareilFaible() {
  const coeurs = navigator.hardwareConcurrency;
  const memoire = navigator.deviceMemory;
  return (typeof coeurs === "number" && coeurs <= 2) || (typeof memoire === "number" && memoire <= 1);
}

function economieDonnees() {
  const connexion = navigator.connection;
  return Boolean(connexion && connexion.saveData === true);
}

function aleatoire(min, max) {
  return min + Math.random() * (max - min);
}

function choisir(liste) {
  return liste[Math.floor(Math.random() * liste.length)];
}

export function definirIndex(racine) {
  const base = racine instanceof Element || racine instanceof Document ? racine : document;
  base.querySelectorAll("[data-i]").forEach(function (element) {
    const n = entierBorne(element.getAttribute("data-i"), 0, 99, 0);
    element.style.setProperty("--i", String(n));
  });
  base.querySelectorAll(".stagger, .rebond-champs").forEach(function (parent) {
    Array.from(parent.children).forEach(function (enfant, rang) {
      enfant.style.setProperty("--i", String(Math.min(rang, 20)));
    });
  });
}

export function observerRevelations(racine) {
  const base = racine instanceof Element || racine instanceof Document ? racine : document;
  const elements = base.querySelectorAll(".reveal:not(.est-visible)");
  if (reduit() || !("IntersectionObserver" in window)) {
    elements.forEach(function (element) {
      element.classList.add("est-visible");
    });
    return;
  }
  if (!observateurRevelation) {
    observateurRevelation = new IntersectionObserver(
      function (entrees, observateur) {
        entrees.forEach(function (entree) {
          if (entree.isIntersecting) {
            entree.target.classList.add("est-visible");
            observateur.unobserve(entree.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
  }
  elements.forEach(function (element) {
    observateurRevelation.observe(element);
  });
}

function majEntete() {
  if (!enteteElement) {
    return;
  }
  enteteElement.classList.toggle("est-scrolle", window.scrollY > 8);
  const total = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0;
  enteteElement.style.setProperty("--defil", ratio.toFixed(4));
}

function majParallaxe() {
  if (parallaxesVisibles.size === 0) {
    return;
  }
  const decalage = String(Math.round(Math.min(Math.max(window.scrollY, 0), 1600)));
  parallaxesVisibles.forEach(function (element) {
    element.style.setProperty("--py", decalage);
  });
}

function auDefilement() {
  if (rafProgramme) {
    return;
  }
  rafProgramme = true;
  window.requestAnimationFrame(function () {
    rafProgramme = false;
    majEntete();
    majParallaxe();
  });
}

function initParallaxe(base) {
  if (reduit() || economieDonnees() || !("IntersectionObserver" in window)) {
    return;
  }
  if (!observateurParallaxe) {
    observateurParallaxe = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (entree) {
        if (entree.isIntersecting) {
          parallaxesVisibles.add(entree.target);
        } else {
          parallaxesVisibles.delete(entree.target);
        }
      });
      majParallaxe();
    });
  }
  base.querySelectorAll(".parallaxe").forEach(function (element) {
    if (parallaxes.has(element)) {
      return;
    }
    const brut = Number(element.getAttribute("data-vitesse"));
    const vitesse = Number.isFinite(brut) ? Math.min(Math.max(brut, 0), 0.5) : 0.12;
    element.style.setProperty("--vitesse", String(vitesse));
    parallaxes.add(element);
    observateurParallaxe.observe(element);
  });
}

function initPression() {
  document.addEventListener(
    "pointerdown",
    function (evenement) {
      const cible = evenement.target instanceof Element ? evenement.target.closest(".btn") : null;
      if (cible) {
        cible.classList.add("est-presse");
      }
    },
    { passive: true }
  );
  function relacher() {
    window.setTimeout(function () {
      document.querySelectorAll(".btn.est-presse").forEach(function (element) {
        element.classList.remove("est-presse");
      });
    }, DELAI_RELACHE_MS);
  }
  document.addEventListener("pointerup", relacher, { passive: true });
  document.addEventListener("pointercancel", relacher, { passive: true });
  window.addEventListener("blur", relacher);
}

export function initMotion() {
  if (initialise) {
    return;
  }
  initialise = true;
  enteteElement = document.getElementById("entete");
  definirIndex(document);
  observerRevelations(document);
  initParallaxe(document);
  initPression();
  window.addEventListener("scroll", auDefilement, { passive: true });
  window.addEventListener("resize", auDefilement, { passive: true });
  majEntete();
}

export function terminerLoader(minimumMs) {
  return new Promise(function (resolve) {
    const loader = document.getElementById("loader");
    if (!loader) {
      resolve();
      return;
    }
    const minimum = reduit() ? 0 : entierBorne(minimumMs, 0, 5000, 1800);
    const attente = Math.max(0, minimum - performance.now());
    window.setTimeout(function () {
      loader.classList.add("est-fini");
      loader.setAttribute("aria-hidden", "true");
      window.setTimeout(function () {
        loader.remove();
        resolve();
      }, reduit() ? 0 : 580);
    }, attente);
  });
}

export function rejouer(element, classe) {
  if (!(element instanceof Element) || typeof classe !== "string" || !CLASSES_TEMPORAIRES.has(classe)) {
    return;
  }
  element.classList.remove(classe);
  void element.offsetWidth;
  element.classList.add(classe);
  function fin(evenement) {
    if (evenement.target !== element) {
      return;
    }
    element.classList.remove(classe);
    element.removeEventListener("animationend", fin);
  }
  element.addEventListener("animationend", fin);
}

export function secouer(element) {
  rejouer(element, "secousse");
}

export function confettis(options) {
  if (reduit() || document.querySelectorAll(".confettis").length >= MAX_EFFETS_SIMULTANES) {
    return;
  }
  const opts = options && typeof options === "object" ? options : {};
  const demande = entierBorne(opts.nombre, 10, MAX_CONFETTIS, 50);
  const nombre = appareilFaible() ? Math.ceil(demande / 2) : demande;
  const largeur = Math.max(window.innerWidth, 1);
  const conteneur = creerElement("div", { classe: "confettis", attrs: { "aria-hidden": "true" } });
  const fragment = document.createDocumentFragment();
  let finMax = 0;
  for (let i = 0; i < nombre; i += 1) {
    const piece = creerElement("span", { classe: "confetti-piece" });
    const duree = Math.round(aleatoire(1400, 2600));
    const delai = Math.round(aleatoire(0, 400));
    finMax = Math.max(finMax, duree + delai);
    piece.style.setProperty("--x0", Math.round(aleatoire(0.05, 0.95) * largeur) + "px");
    piece.style.setProperty("--dx", Math.round(aleatoire(-140, 140)) + "px");
    piece.style.setProperty("--rot", Math.round(aleatoire(-540, 540)) + "deg");
    piece.style.setProperty("--taille", Math.round(aleatoire(8, 14)) + "px");
    piece.style.setProperty("--couleur", choisir(COULEURS_CONFETTIS));
    piece.style.setProperty("--duree", duree + "ms");
    piece.style.setProperty("--delai", delai + "ms");
    fragment.appendChild(piece);
  }
  conteneur.appendChild(fragment);
  document.body.appendChild(conteneur);
  window.setTimeout(function () {
    conteneur.remove();
  }, finMax + 250);
}

export function particules(x, y, nombre) {
  if (reduit() || document.querySelectorAll(".particules-groupe").length >= MAX_EFFETS_SIMULTANES * 3) {
    return;
  }
  const px = Number(x);
  const py = Number(y);
  if (!Number.isFinite(px) || !Number.isFinite(py)) {
    return;
  }
  const plafond = appareilFaible() ? 8 : MAX_PARTICULES;
  const total = Math.min(entierBorne(nombre, 4, MAX_PARTICULES, 12), plafond);
  const conteneur = creerElement("div", { classe: "particules-groupe", attrs: { "aria-hidden": "true" } });
  conteneur.style.setProperty("position", "fixed");
  conteneur.style.setProperty("left", Math.round(px) + "px");
  conteneur.style.setProperty("top", Math.round(py) + "px");
  conteneur.style.setProperty("width", "0");
  conteneur.style.setProperty("height", "0");
  conteneur.style.setProperty("z-index", "900");
  conteneur.style.setProperty("pointer-events", "none");
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < total; i += 1) {
    const grain = creerElement("span", { classe: "particule" });
    const angle = (i / total) * Math.PI * 2 + aleatoire(-0.3, 0.3);
    const distance = aleatoire(50, 110);
    const taille = Math.round(aleatoire(6, 10));
    grain.style.setProperty("width", taille + "px");
    grain.style.setProperty("height", taille + "px");
    grain.style.setProperty("margin", "-" + taille / 2 + "px 0 0 -" + taille / 2 + "px");
    grain.style.setProperty("border-radius", "50%");
    grain.style.setProperty("background-color", choisir(COULEURS_PARTICULES));
    grain.style.setProperty("--dx", Math.round(Math.cos(angle) * distance) + "px");
    grain.style.setProperty("--dy", Math.round(Math.sin(angle) * distance) + "px");
    grain.style.setProperty("--duree", Math.round(aleatoire(700, 1100)) + "ms");
    grain.style.setProperty("--delai", Math.round(aleatoire(0, 80)) + "ms");
    fragment.appendChild(grain);
  }
  conteneur.appendChild(fragment);
  document.body.appendChild(conteneur);
  window.setTimeout(function () {
    conteneur.remove();
  }, 1400);
}

export function particulesDepuis(element, nombre) {
  if (!(element instanceof Element)) {
    return;
  }
  const zone = element.getBoundingClientRect();
  particules(zone.left + zone.width / 2, zone.top + zone.height / 2, nombre);
}

export function compter(element, cible, dureeMs) {
  if (!(element instanceof Element)) {
    return;
  }
  const fin = entierBorne(cible, 0, 1000000, 0);
  const debut = entierBorne(Number.parseInt(element.textContent, 10), 0, 1000000, 0);
  const jeton = Symbol("compteur");
  suiviCompteurs.set(element, jeton);
  if (reduit() || debut === fin) {
    element.textContent = String(fin);
    return;
  }
  const duree = entierBorne(dureeMs, 200, 3000, 900);
  const depart = performance.now();
  function pas(maintenant) {
    if (suiviCompteurs.get(element) !== jeton) {
      return;
    }
    const avancement = Math.min((maintenant - depart) / duree, 1);
    const adouci = 1 - Math.pow(1 - avancement, 3);
    element.textContent = String(Math.round(debut + (fin - debut) * adouci));
    if (avancement < 1) {
      window.requestAnimationFrame(pas);
    }
  }
  window.requestAnimationFrame(pas);
}

export function pageEnter(element) {
  if (element instanceof Element) rejouer(element, "vue-entree");
}

export function launchConfetti(conteneur, nombre) {
  confettis({ nombre: entierBorne(nombre, 1, 80, 24) });
}

const ETATS_MASCOTTE = Object.freeze({
  idle: "mascotte-repos",
  happy: "mascotte-content",
  sad: "mascotte-triste",
  encourage: "mascotte-encourage"
});

export function animateMascot(element, etat) {
  if (!(element instanceof Element)) return;
  const classe = Object.prototype.hasOwnProperty.call(ETATS_MASCOTTE, etat) ? ETATS_MASCOTTE[etat] : ETATS_MASCOTTE.idle;
  Object.values(ETATS_MASCOTTE).forEach((c) => element.classList.remove(c));
  rejouer(element, classe);
}
