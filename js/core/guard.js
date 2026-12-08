import { observerSession, garantirProfil, deconnecter, utilisateurCourant } from "./auth.js";

const PAGE_ACCUEIL = "index.html";
const PAGE_CONNEXION = "index.html#connexion";
const CLASSE_ATTENTE = "garde-attente";
const DELAI_MAX_MS = 10000;

let redirection = false;

function aller(adresse) {
  if (redirection) {
    return;
  }
  redirection = true;
  window.location.replace(adresse);
}

function reveler() {
  document.documentElement.classList.remove(CLASSE_ATTENTE);
}

export async function estAdmin(utilisateur) {
  if (!utilisateur || typeof utilisateur.getIdTokenResult !== "function") {
    return false;
  }
  try {
    const resultat = await utilisateur.getIdTokenResult(true);
    return Boolean(resultat && resultat.claims && resultat.claims.admin === true);
  } catch (erreur) {
    return false;
  }
}

export function exigerConnexion() {
  return new Promise(function (resolve) {
    let resolu = false;
    const minuterie = window.setTimeout(function () {
      if (!resolu) {
        aller(PAGE_CONNEXION);
      }
    }, DELAI_MAX_MS);

    observerSession(function (utilisateur) {
      if (!utilisateur) {
        aller(resolu ? PAGE_ACCUEIL : PAGE_CONNEXION);
        return;
      }
      if (resolu) {
        return;
      }
      resolu = true;
      window.clearTimeout(minuterie);
      reveler();
      garantirProfil(utilisateur);
      resolve(utilisateur);
    });

    window.addEventListener("pageshow", function (evenement) {
      if (evenement.persisted && !utilisateurCourant()) {
        aller(PAGE_CONNEXION);
      }
    });
  });
}

export function exigerAdmin() {
  return new Promise(function (resolve) {
    let resolu = false;
    observerSession(async function (utilisateur) {
      if (resolu) {
        return;
      }
      if (!utilisateur) {
        resolu = true;
        reveler();
        resolve({ etat: "anonyme", utilisateur: null });
        return;
      }
      const admin = await estAdmin(utilisateur);
      if (!admin) {
        aller(PAGE_ACCUEIL);
        return;
      }
      resolu = true;
      reveler();
      resolve({ etat: "admin", utilisateur: utilisateur });
    });
  });
}

export async function sortir() {
  const resultat = await deconnecter();
  if (resultat.ok) {
    aller(PAGE_ACCUEIL);
    return true;
  }
  return false;
}
