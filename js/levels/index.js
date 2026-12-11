const NIVEAUX_PAR_BLOC = Object.freeze({ lire: 10, ecrire: 8, calculer: 10 });
const NIVEAUX_DISPONIBLES = Object.freeze({ lire: 3, ecrire: 3, calculer: 3 });
const TYPES_EXERCICES = Object.freeze([
  "qcm", "glisser", "trace", "mot", "memoire",
  "ecoute", "compter", "ballons", "droite", "monnaie"
]);
const CLES_RESSOURCES = Object.freeze(["image", "audio", "son"]);
const CLE_MOTIF = /^[a-z][A-Za-z0-9]{0,24}$/;
const RESSOURCE_MOTIF = /^[a-z0-9_-]{1,40}$/;
const CARACTERES_CONTROLE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const EXERCICES_MIN = 8;
const EXERCICES_MAX = 10;
const PROFONDEUR_MAX = 6;
const TABLEAU_MAX = 40;
const OBJET_CLES_MAX = 24;
const TEXTE_MAX = 240;
const TITRE_MAX = 60;
const NOMBRE_MAX = 100000;
const TAILLE_MAX = 60000;
const DELAI_MS = 8000;

const memoire = new Map();
const enCours = new Map();

function blocValide(bloc) {
  return typeof bloc === "string" && Object.prototype.hasOwnProperty.call(NIVEAUX_PAR_BLOC, bloc);
}

function cleNiveau(niveau) {
  return "n" + String(niveau).padStart(2, "0");
}

export function nombreNiveaux(bloc) {
  return blocValide(bloc) ? NIVEAUX_PAR_BLOC[bloc] : 0;
}

export function niveauDisponible(bloc, niveau) {
  if (!blocValide(bloc) || !Number.isInteger(niveau)) {
    return false;
  }
  return niveau >= 1 && niveau <= NIVEAUX_DISPONIBLES[bloc];
}

function nettoyerTexte(valeur, max) {
  return valeur.normalize("NFC").replace(CARACTERES_CONTROLE, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function assainir(valeur, profondeur, nomCle) {
  if (profondeur > PROFONDEUR_MAX) {
    throw new Error("profondeur");
  }
  if (typeof valeur === "string") {
    if (CLES_RESSOURCES.indexOf(nomCle) !== -1) {
      if (!RESSOURCE_MOTIF.test(valeur)) {
        throw new Error("ressource");
      }
      return valeur;
    }
    return nettoyerTexte(valeur, TEXTE_MAX);
  }
  if (typeof valeur === "number") {
    if (!Number.isFinite(valeur) || Math.abs(valeur) > NOMBRE_MAX) {
      throw new Error("nombre");
    }
    return valeur;
  }
  if (typeof valeur === "boolean") {
    return valeur;
  }
  if (valeur === null) {
    return null;
  }
  if (Array.isArray(valeur)) {
    if (valeur.length > TABLEAU_MAX) {
      throw new Error("tableau");
    }
    return valeur.map(function (element) {
      return assainir(element, profondeur + 1, nomCle);
    });
  }
  if (typeof valeur === "object") {
    const cles = Object.keys(valeur);
    if (cles.length > OBJET_CLES_MAX) {
      throw new Error("objet");
    }
    const sortie = {};
    cles.forEach(function (cle) {
      if (!CLE_MOTIF.test(cle)) {
        throw new Error("cle");
      }
      sortie[cle] = assainir(valeur[cle], profondeur + 1, cle);
    });
    return sortie;
  }
  throw new Error("type");
}

function validerNiveau(brut, bloc, niveau) {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) {
    throw new Error("format");
  }
  if (typeof brut.titre !== "string" || !Array.isArray(brut.exercices)) {
    throw new Error("format");
  }
  const titre = nettoyerTexte(brut.titre, TITRE_MAX);
  if (!titre) {
    throw new Error("titre");
  }
  if (brut.exercices.length < EXERCICES_MIN || brut.exercices.length > EXERCICES_MAX) {
    throw new Error("nombre-exercices");
  }
  const exercices = brut.exercices.map(function (exercice) {
    if (!exercice || typeof exercice !== "object" || Array.isArray(exercice)) {
      throw new Error("exercice");
    }
    if (typeof exercice.type !== "string" || TYPES_EXERCICES.indexOf(exercice.type) === -1) {
      throw new Error("type-exercice");
    }
    return assainir(exercice, 0, "");
  });
  return Object.freeze({
    id: bloc + "-" + cleNiveau(niveau),
    bloc: bloc,
    niveau: niveau,
    titre: titre,
    exercices: Object.freeze(exercices)
  });
}

async function telecharger(bloc, niveau) {
  const adresse = new URL("./" + bloc + "/" + cleNiveau(niveau) + ".json", import.meta.url);
  if (adresse.origin !== window.location.origin) {
    throw new Error("origine");
  }
  const controleur = new AbortController();
  const minuteur = window.setTimeout(function () {
    controleur.abort();
  }, DELAI_MS);
  try {
    const reponse = await fetch(adresse.href, {
      method: "GET",
      credentials: "same-origin",
      redirect: "error",
      signal: controleur.signal,
      headers: { Accept: "application/json" }
    });
    if (!reponse.ok) {
      throw new Error("reponse");
    }
    const type = reponse.headers.get("content-type") || "";
    if (type.toLowerCase().indexOf("json") === -1) {
      throw new Error("contenu");
    }
    const texte = await reponse.text();
    if (texte.length > TAILLE_MAX) {
      throw new Error("taille");
    }
    return validerNiveau(JSON.parse(texte), bloc, niveau);
  } finally {
    window.clearTimeout(minuteur);
  }
}

export async function chargerNiveau(bloc, niveau) {
  if (!blocValide(bloc) || !Number.isInteger(niveau) || niveau < 1 || niveau > NIVEAUX_PAR_BLOC[bloc]) {
    throw new Error("niveau-invalide");
  }
  if (!niveauDisponible(bloc, niveau)) {
    throw new Error("niveau-indisponible");
  }
  const cle = bloc + "-" + niveau;
  if (memoire.has(cle)) {
    return memoire.get(cle);
  }
  if (enCours.has(cle)) {
    return enCours.get(cle);
  }
  const promesse = telecharger(bloc, niveau)
    .then(function (donnees) {
      memoire.set(cle, donnees);
      return donnees;
    })
    .finally(function () {
      enCours.delete(cle);
    });
  enCours.set(cle, promesse);
  return promesse;
}

export function prechargerNiveau(bloc, niveau) {
  if (!niveauDisponible(bloc, niveau) || memoire.has(bloc + "-" + niveau)) {
    return;
  }
  chargerNiveau(bloc, niveau).catch(function () {
    return;
  });
}
