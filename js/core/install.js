import { idAleatoire } from "./security.js";

const CLE_ID = "yk_install_id";
const CLE_ENVOYE = "yk_install_envoye";
const ID_MOTIF = /^[A-Za-z0-9_-]{16,64}$/;
const LANGUE_MOTIF = /^[a-z]{2}$/;
const DELAI_AIDE_MANUELLE_MS = 3500;

let invite = null;
let refuse = false;
let delaiExpire = false;
let enCours = false;
let initialise = false;

function $(id) {
  return document.getElementById(id);
}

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

export function appInstallee() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function estIos() {
  const agent = typeof navigator.userAgent === "string" ? navigator.userAgent : "";
  if (/iPhone|iPad|iPod/i.test(agent)) {
    return true;
  }
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

function plateforme() {
  const agent = typeof navigator.userAgent === "string" ? navigator.userAgent : "";
  if (estIos()) {
    return "ios";
  }
  if (/Android/i.test(agent)) {
    return "android";
  }
  if (/Windows/i.test(agent)) {
    return "windows";
  }
  if (/Macintosh|Mac OS X/i.test(agent)) {
    return "mac";
  }
  if (/Linux|CrOS/i.test(agent)) {
    return "linux";
  }
  return "autre";
}

function langueCourte() {
  const brut = typeof document.documentElement.lang === "string" ? document.documentElement.lang.toLowerCase().slice(0, 2) : "";
  return LANGUE_MOTIF.test(brut) ? brut : "fr";
}

function identifiantAppareil() {
  const stocke = lireStockage(CLE_ID);
  if (typeof stocke === "string" && ID_MOTIF.test(stocke)) {
    return stocke;
  }
  const nouveau = idAleatoire(24);
  ecrireStockage(CLE_ID, nouveau);
  return nouveau;
}

async function enregistrerInstallation() {
  if (enCours || lireStockage(CLE_ENVOYE) === "1") {
    return;
  }
  enCours = true;
  try {
    const identifiant = identifiantAppareil();
    if (!ID_MOTIF.test(identifiant)) {
      return;
    }
    const base = await import("./firebase-init.js");
    await base.setDoc(base.doc(base.db, "installs", identifiant), {
      createdAt: base.serverTimestamp(),
      platform: plateforme(),
      lang: langueCourte()
    });
    ecrireStockage(CLE_ENVOYE, "1");
  } catch (erreur) {
    return;
  } finally {
    enCours = false;
  }
}

function montrer(id, visible) {
  const element = $(id);
  if (element) {
    element.hidden = !visible;
  }
}

function majAffichage() {
  const installee = appInstallee();
  const prompt = !installee && invite !== null;
  const ios = !installee && !prompt && estIos();
  const manuelle = !installee && !prompt && !ios && (refuse || delaiExpire);
  montrer("aide-installe", installee);
  montrer("btn-installer", prompt);
  montrer("aide-ios", ios);
  montrer("aide-manuelle", manuelle);
}

async function lancerInstallation() {
  const bouton = $("btn-installer");
  if (!invite) {
    return;
  }
  const demande = invite;
  invite = null;
  if (bouton) {
    bouton.disabled = true;
  }
  try {
    await demande.prompt();
    const choix = await demande.userChoice;
    if (!choix || choix.outcome !== "accepted") {
      refuse = true;
    }
  } catch (erreur) {
    refuse = true;
  }
  if (bouton) {
    bouton.disabled = false;
  }
  majAffichage();
}

export function enregistrerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }
  const local = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  if (window.location.protocol !== "https:" && !local) {
    return;
  }
  function lancer() {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(function () {
      return;
    });
  }
  if (document.readyState === "complete") {
    lancer();
  } else {
    window.addEventListener("load", lancer, { once: true });
  }
}

export function initInstall() {
  if (initialise) {
    return;
  }
  initialise = true;

  enregistrerServiceWorker();

  window.addEventListener("beforeinstallprompt", function (evenement) {
    evenement.preventDefault();
    invite = evenement;
    refuse = false;
    majAffichage();
  });

  window.addEventListener("appinstalled", function () {
    invite = null;
    majAffichage();
    enregistrerInstallation();
  });

  const bouton = $("btn-installer");
  if (bouton) {
    bouton.addEventListener("click", lancerInstallation);
  }

  try {
    window.matchMedia("(display-mode: standalone)").addEventListener("change", majAffichage);
  } catch (erreur) {
    void erreur;
  }

  window.setTimeout(function () {
    delaiExpire = true;
    majAffichage();
  }, DELAI_AIDE_MANUELLE_MS);

  if (appInstallee()) {
    enregistrerInstallation();
  }

  majAffichage();
}
