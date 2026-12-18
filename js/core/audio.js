import { cheminAudio, langueCourante, t } from "./i18n/index.js";

const CLE_MUET = "yk_muet";
const SON_MOTIF = /^[a-z0-9-]{1,30}$/;
const MAX_SONS_SIMULTANES = 3;
const VOLUME_SONS = 0.7;

const TEXTES_REPLI = Object.freeze({
  accueil: ["hero.slogan", "presentation.texte"],
  blocs: [
    "blocs.titre",
    "blocs.lire.titre", "blocs.lire.texte",
    "blocs.ecrire.titre", "blocs.ecrire.texte",
    "blocs.calculer.titre", "blocs.calculer.texte"
  ],
  comment: [
    "comment.titre",
    "comment.e1.titre", "comment.e1.texte",
    "comment.e2.titre", "comment.e2.texte",
    "comment.e3.titre", "comment.e3.texte",
    "comment.e4.titre", "comment.e4.texte"
  ],
  installer: ["installer.titre", "installer.texte"],
  connexion: ["auth.connexion.titre", "auth.pseudo", "auth.mdp"],
  inscription: ["auth.inscription.titre", "auth.pseudo", "auth.age", "auth.mdp", "auth.aide.mdp"]
});

let lecteur = null;
let synthese = null;
let boutonActif = null;
let jeton = 0;
let sonsEnCours = 0;
let initialise = false;

function lireStockage(cle) {
  try {
    return window.localStorage.getItem(cle);
  } catch (erreur) {
    return null;
  }
}

function ecrireStockage(cle, valeur) {
  try {
    window.localStorage.setItem(cle, valeur);
  } catch (erreur) {
    return;
  }
}

export function estMuet() {
  return lireStockage(CLE_MUET) === "1";
}

export function definirMuet(muet) {
  ecrireStockage(CLE_MUET, muet ? "1" : "0");
  document.dispatchEvent(new CustomEvent("yekola:muet", { detail: { muet: Boolean(muet) } }));
}

function marquerBouton(bouton, actif) {
  if (!(bouton instanceof Element)) {
    return;
  }
  bouton.setAttribute("aria-pressed", String(actif));
  bouton.classList.toggle("est-en-lecture", actif);
}

function nettoyer() {
  if (lecteur) {
    lecteur.onended = null;
    lecteur.onerror = null;
    try {
      lecteur.pause();
    } catch (erreur) {
      void erreur;
    }
    lecteur.removeAttribute("src");
    lecteur = null;
  }
  if (synthese && "speechSynthesis" in window) {
    synthese.onend = null;
    synthese.onerror = null;
    try {
      window.speechSynthesis.cancel();
    } catch (erreur) {
      void erreur;
    }
    synthese = null;
  }
  if (boutonActif) {
    marquerBouton(boutonActif, false);
    boutonActif = null;
  }
}

export function arreter() {
  jeton += 1;
  nettoyer();
}

function terminer(monJeton) {
  if (monJeton !== jeton) {
    return;
  }
  nettoyer();
}

function parlerRepli(nom, monJeton, texteLibre) {
  if (monJeton !== jeton) {
    return;
  }
  const cles = Object.prototype.hasOwnProperty.call(TEXTES_REPLI, nom) ? TEXTES_REPLI[nom] : null;
  const libre = typeof texteLibre === "string" ? texteLibre.slice(0, 300) : "";
  if ((!cles && !libre) || langueCourante() !== "fr" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    terminer(monJeton);
    return;
  }
  const texte = libre || cles.map(function (cle) {
    return t(cle);
  }).filter(Boolean).join(". ");
  if (!texte) {
    terminer(monJeton);
    return;
  }
  try {
    const voix = new SpeechSynthesisUtterance(texte);
    voix.lang = "fr-FR";
    voix.rate = 0.9;
    voix.onend = function () {
      terminer(monJeton);
    };
    voix.onerror = function () {
      terminer(monJeton);
    };
    synthese = voix;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(voix);
  } catch (erreur) {
    terminer(monJeton);
  }
}

export function jouer(nom, bouton, texteLibre) {
  const chemin = cheminAudio(nom);
  const libre = typeof texteLibre === "string" && texteLibre.length > 0 ? texteLibre : "";
  if (!chemin && !libre) {
    return false;
  }
  if (bouton && bouton === boutonActif) {
    arreter();
    return false;
  }
  arreter();
  const monJeton = jeton;
  if (bouton instanceof Element) {
    boutonActif = bouton;
    marquerBouton(bouton, true);
  }
  if (!chemin) {
    parlerRepli(nom, monJeton, libre);
    return true;
  }
  const audio = new Audio();
  audio.preload = "auto";
  audio.onended = function () {
    terminer(monJeton);
  };
  audio.onerror = function () {
    parlerRepli(nom, monJeton, libre);
  };
  lecteur = audio;
  audio.src = chemin;
  const promesse = audio.play();
  if (promesse && typeof promesse.catch === "function") {
    promesse.catch(function () {
      parlerRepli(nom, monJeton, libre);
    });
  }
  return true;
}

export function jouerSon(nom) {
  if (estMuet() || typeof nom !== "string" || !SON_MOTIF.test(nom)) {
    return;
  }
  if (sonsEnCours >= MAX_SONS_SIMULTANES) {
    return;
  }
  sonsEnCours += 1;
  let libere = false;
  function liberer() {
    if (!libere) {
      libere = true;
      sonsEnCours = Math.max(0, sonsEnCours - 1);
    }
  }
  try {
    const son = new Audio("assets/sons/" + nom + ".mp3");
    son.volume = VOLUME_SONS;
    son.onended = liberer;
    son.onerror = liberer;
    const promesse = son.play();
    if (promesse && typeof promesse.catch === "function") {
      promesse.catch(liberer);
    }
  } catch (erreur) {
    liberer();
  }
}

export function initAudio() {
  if (initialise) {
    return;
  }
  initialise = true;

  document.addEventListener("click", function (evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest("[data-audio]") : null;
    if (!cible) {
      return;
    }
    jouer(cible.getAttribute("data-audio"), cible);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      arreter();
    }
  });

  window.addEventListener("pagehide", arreter);
  document.addEventListener("yekola:langue", arreter);
}
