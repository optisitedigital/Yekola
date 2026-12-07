import fr from "./fr.js";

export const LANGUES = Object.freeze(["fr", "ln"]);

const LANGUE_DEFAUT = "fr";
const CLE_STOCKAGE = "yk_langue";
const CLE_MOTIF = /^[a-z0-9.-]{1,80}$/;
const NOM_AUDIO_MOTIF = /^[a-z0-9-]{1,40}$/;
const PARAMETRE_MOTIF = /\{([a-z]{1,10})\}/g;

let langue = LANGUE_DEFAUT;
let dictionnaire = fr;

function aCle(objet, cle) {
  return Object.prototype.hasOwnProperty.call(objet, cle);
}

function langueValide(code) {
  return typeof code === "string" && LANGUES.indexOf(code) !== -1;
}

function lireLangueStockee() {
  try {
    const valeur = window.localStorage.getItem(CLE_STOCKAGE);
    return langueValide(valeur) ? valeur : null;
  } catch (erreur) {
    return null;
  }
}

function ecrireLangueStockee(code) {
  try {
    window.localStorage.setItem(CLE_STOCKAGE, code);
  } catch (erreur) {
    return;
  }
}

function langueDuNavigateur() {
  const brut = typeof navigator.language === "string" ? navigator.language.toLowerCase() : "";
  return brut.indexOf("ln") === 0 ? "ln" : LANGUE_DEFAUT;
}

async function chargerDictionnaire(code) {
  if (code === "fr") {
    return fr;
  }
  if (!langueValide(code)) {
    return null;
  }
  try {
    const module = await import("./" + code + ".js");
    const donnees = module && module.default;
    if (donnees && typeof donnees === "object") {
      return donnees;
    }
    return null;
  } catch (erreur) {
    return null;
  }
}

export function t(cle, parametres) {
  if (typeof cle !== "string" || !CLE_MOTIF.test(cle)) {
    return "";
  }
  let texte = "";
  if (aCle(dictionnaire, cle) && typeof dictionnaire[cle] === "string") {
    texte = dictionnaire[cle];
  } else if (aCle(fr, cle) && typeof fr[cle] === "string") {
    texte = fr[cle];
  } else {
    return "";
  }
  if (parametres && typeof parametres === "object") {
    texte = texte.replace(PARAMETRE_MOTIF, function (motif, nom) {
      if (!aCle(parametres, nom)) {
        return motif;
      }
      const valeur = parametres[nom];
      if (typeof valeur === "number" && Number.isFinite(valeur)) {
        return String(Math.trunc(valeur));
      }
      return "";
    });
  }
  return texte;
}

export function appliquer(racine) {
  const base = racine instanceof Element || racine instanceof Document ? racine : document;

  base.querySelectorAll("[data-i18n]").forEach(function (element) {
    const texte = t(element.getAttribute("data-i18n"));
    if (texte) {
      element.textContent = texte;
    }
  });

  base.querySelectorAll("[data-i18n-label]").forEach(function (element) {
    const texte = t(element.getAttribute("data-i18n-label"));
    if (texte) {
      element.setAttribute("aria-label", texte);
    }
  });

  base.querySelectorAll("[data-i18n-placeholder]").forEach(function (element) {
    const texte = t(element.getAttribute("data-i18n-placeholder"));
    if (texte) {
      element.setAttribute("placeholder", texte);
    }
  });

  base.querySelectorAll("[data-i18n-title]").forEach(function (element) {
    const texte = t(element.getAttribute("data-i18n-title"));
    if (texte) {
      element.setAttribute("title", texte);
    }
  });
}

export function langueCourante() {
  return langue;
}

export async function changerLangue(code) {
  if (!langueValide(code)) {
    return false;
  }
  const charge = await chargerDictionnaire(code);
  if (!charge) {
    return false;
  }
  dictionnaire = charge;
  langue = code;
  ecrireLangueStockee(code);
  document.documentElement.lang = code === "ln" ? "ln" : "fr";
  appliquer(document);
  document.dispatchEvent(new CustomEvent("yekola:langue", { detail: { langue: code } }));
  return true;
}

export async function initI18n() {
  const souhaitee = lireLangueStockee() || langueDuNavigateur();
  const charge = await chargerDictionnaire(souhaitee);
  if (charge) {
    dictionnaire = charge;
    langue = souhaitee;
  } else {
    dictionnaire = fr;
    langue = LANGUE_DEFAUT;
  }
  document.documentElement.lang = langue === "ln" ? "ln" : "fr";
  appliquer(document);
  return langue;
}

export function cheminAudio(nom) {
  if (typeof nom !== "string" || !NOM_AUDIO_MOTIF.test(nom)) {
    return null;
  }
  return "assets/audio/" + langue + "/" + nom + ".mp3";
}
