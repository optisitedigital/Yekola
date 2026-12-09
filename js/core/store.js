import { db, doc, getDoc, updateDoc, serverTimestamp } from "./firebase-init.js";
import { entierBorne, validerPseudo } from "./security.js";

export const BLOCS_NIVEAUX = Object.freeze({ lire: 10, ecrire: 8, calculer: 10 });
export const BADGES = Object.freeze([
  "premier-pas", "etoile-or", "serie-3", "serie-7", "lecteur", "ecrivain",
  "calculateur", "boss", "xp-100", "xp-500", "xp-1000"
]);

const UID_MOTIF = /^[A-Za-z0-9]{10,128}$/;
const NIVEAU_MOTIF = /^n(0[1-9]|10)$/;
const BADGE_MOTIF = /^[a-z0-9-]{1,30}$/;
const AVATAR_MOTIF = /^[a-z0-9-]{1,20}$/;
const JOUR_MOTIF = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const CHAMPS_AVATAR = Object.freeze(["couleur", "accessoire", "forme"]);
const NIVEAUX_BOSS = Object.freeze([5, 10]);
const CLE_LOCALE = "yk_store_";
const XP_MAX = 1000000;
const XP_PAR_NIVEAU_MAX = 200;
const PAS_XP_MAX = 500;
const BADGES_MAX = 60;
const SERIE_MAX = 10000;
const DELAI_RESEAU_MS = 8000;
const DELAI_SYNC_MS = 2500;
const DELAI_SYNC_PLAFOND_MS = 300000;

let uid = null;
let etat = etatVide();
let version = 0;
let pret = false;
let enSynchro = false;
let echecs = 0;
let minuterie = null;
let ecouteursPoses = false;

function etatVide() {
  return {
    pseudo: "",
    age: null,
    xp: 0,
    badges: [],
    avatar: {},
    streak: 0,
    lastPlayDay: "",
    progression: { lire: {}, ecrire: {}, calculer: {} },
    sale: false
  };
}

export function cleNiveau(niveau) {
  return "n" + String(niveau).padStart(2, "0");
}

function blocValide(bloc) {
  return typeof bloc === "string" && Object.prototype.hasOwnProperty.call(BLOCS_NIVEAUX, bloc);
}

function jourValide(texte) {
  if (typeof texte !== "string" || !JOUR_MOTIF.test(texte)) {
    return false;
  }
  const morceaux = texte.split("-").map(Number);
  const date = new Date(Date.UTC(morceaux[0], morceaux[1] - 1, morceaux[2]));
  return date.getUTCFullYear() === morceaux[0]
    && date.getUTCMonth() === morceaux[1] - 1
    && date.getUTCDate() === morceaux[2];
}

function jourLocal(date) {
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + mois + "-" + jour;
}

function ecartJours(depart, arrivee) {
  const a = depart.split("-").map(Number);
  const b = arrivee.split("-").map(Number);
  const ms = Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2]);
  return Math.round(ms / 86400000);
}

function nettoyerProgression(source) {
  const sortie = { lire: {}, ecrire: {}, calculer: {} };
  if (!source || typeof source !== "object") {
    return sortie;
  }
  Object.keys(BLOCS_NIVEAUX).forEach(function (bloc) {
    const donnees = source[bloc];
    if (!donnees || typeof donnees !== "object") {
      return;
    }
    Object.keys(donnees).forEach(function (cle) {
      if (!NIVEAU_MOTIF.test(cle)) {
        return;
      }
      if (Number(cle.slice(1)) > BLOCS_NIVEAUX[bloc]) {
        return;
      }
      const etoiles = entierBorne(donnees[cle], 0, 3, 0);
      if (etoiles > 0) {
        sortie[bloc][cle] = etoiles;
      }
    });
  });
  return sortie;
}

function nettoyerBadges(liste) {
  if (!Array.isArray(liste)) {
    return [];
  }
  const vus = new Set();
  liste.forEach(function (badge) {
    if (typeof badge === "string" && BADGE_MOTIF.test(badge) && vus.size < BADGES_MAX) {
      vus.add(badge);
    }
  });
  return Array.from(vus);
}

function nettoyerAvatar(source) {
  const sortie = {};
  if (!source || typeof source !== "object") {
    return sortie;
  }
  CHAMPS_AVATAR.forEach(function (champ) {
    const valeur = source[champ];
    if (typeof valeur === "string" && AVATAR_MOTIF.test(valeur)) {
      sortie[champ] = valeur;
    }
  });
  return sortie;
}

function nettoyerDocument(donnees) {
  const source = donnees && typeof donnees === "object" ? donnees : {};
  const sortie = etatVide();
  const pseudo = validerPseudo(typeof source.pseudo === "string" ? source.pseudo : "");
  sortie.pseudo = pseudo.ok ? pseudo.valeur : "";
  sortie.age = entierBorne(source.age, 3, 99, null);
  sortie.xp = entierBorne(source.xp, 0, XP_MAX, 0);
  sortie.badges = nettoyerBadges(source.badges);
  sortie.avatar = nettoyerAvatar(source.avatar);
  sortie.streak = entierBorne(source.streak, 0, SERIE_MAX, 0);
  sortie.lastPlayDay = jourValide(source.lastPlayDay) ? source.lastPlayDay : "";
  sortie.progression = nettoyerProgression(source.progression);
  return sortie;
}

function avecDelai(promesse, ms) {
  return new Promise(function (resolve, reject) {
    const minuteur = window.setTimeout(function () {
      reject(new Error("delai"));
    }, ms);
    promesse.then(
      function (valeur) {
        window.clearTimeout(minuteur);
        resolve(valeur);
      },
      function (erreur) {
        window.clearTimeout(minuteur);
        reject(erreur);
      }
    );
  });
}

async function lireDistant() {
  const instantane = await getDoc(doc(db, "users", uid));
  if (!instantane.exists()) {
    return null;
  }
  return nettoyerDocument(instantane.data());
}

function lireLocal(identifiant) {
  try {
    const brut = window.localStorage.getItem(CLE_LOCALE + identifiant);
    if (!brut) {
      return null;
    }
    const donnees = JSON.parse(brut);
    if (!donnees || typeof donnees !== "object") {
      return null;
    }
    const propre = nettoyerDocument(donnees);
    propre.sale = donnees.sale === true;
    return propre;
  } catch (erreur) {
    return null;
  }
}

function sauverLocal() {
  if (!uid) {
    return;
  }
  try {
    const copie = {
      xp: etat.xp,
      badges: etat.badges,
      avatar: etat.avatar,
      streak: etat.streak,
      lastPlayDay: etat.lastPlayDay,
      progression: etat.progression,
      sale: etat.sale
    };
    window.localStorage.setItem(CLE_LOCALE + uid, JSON.stringify(copie));
  } catch (erreur) {
    return;
  }
}

function fusionner(locale, distant) {
  const sortie = etatVide();
  sortie.pseudo = distant.pseudo || locale.pseudo;
  sortie.age = distant.age !== null ? distant.age : locale.age;
  sortie.xp = Math.max(locale.xp, distant.xp);
  sortie.badges = nettoyerBadges(distant.badges.concat(locale.badges));
  Object.keys(BLOCS_NIVEAUX).forEach(function (bloc) {
    const cles = new Set(Object.keys(locale.progression[bloc]).concat(Object.keys(distant.progression[bloc])));
    cles.forEach(function (cle) {
      const valeur = Math.max(locale.progression[bloc][cle] || 0, distant.progression[bloc][cle] || 0);
      if (valeur > 0) {
        sortie.progression[bloc][cle] = valeur;
      }
    });
  });
  if (locale.lastPlayDay > distant.lastPlayDay) {
    sortie.lastPlayDay = locale.lastPlayDay;
    sortie.streak = locale.streak;
  } else if (distant.lastPlayDay > locale.lastPlayDay) {
    sortie.lastPlayDay = distant.lastPlayDay;
    sortie.streak = distant.streak;
  } else {
    sortie.lastPlayDay = locale.lastPlayDay;
    sortie.streak = Math.max(locale.streak, distant.streak);
  }
  const avatarLocal = Object.keys(locale.avatar).length > 0;
  const avatarDistant = Object.keys(distant.avatar).length > 0;
  if (locale.sale && avatarLocal) {
    sortie.avatar = locale.avatar;
  } else if (avatarDistant) {
    sortie.avatar = distant.avatar;
  } else {
    sortie.avatar = locale.avatar;
  }
  sortie.sale = locale.sale;
  return sortie;
}

function construireMiseAJour(courant, distant, xpPlafonne) {
  const maj = {};
  let change = false;
  Object.keys(BLOCS_NIVEAUX).forEach(function (bloc) {
    Object.keys(courant.progression[bloc]).forEach(function (cle) {
      const valeur = courant.progression[bloc][cle];
      if (valeur > (distant.progression[bloc][cle] || 0)) {
        maj["progression." + bloc + "." + cle] = valeur;
        change = true;
      }
    });
  });
  if (xpPlafonne > distant.xp) {
    maj.xp = xpPlafonne;
    change = true;
  }
  if (courant.badges.some(function (badge) { return distant.badges.indexOf(badge) === -1; })) {
    maj.badges = nettoyerBadges(distant.badges.concat(courant.badges));
    change = true;
  }
  if (courant.lastPlayDay && (courant.lastPlayDay !== distant.lastPlayDay || courant.streak !== distant.streak)) {
    maj.lastPlayDay = courant.lastPlayDay;
    maj.streak = courant.streak;
    change = true;
  }
  if (Object.keys(courant.avatar).length > 0 && JSON.stringify(courant.avatar) !== JSON.stringify(distant.avatar)) {
    maj.avatar = courant.avatar;
    change = true;
  }
  if (change) {
    maj.lastSeen = serverTimestamp();
  }
  return { maj: maj, change: change };
}

function notifier() {
  document.dispatchEvent(new CustomEvent("yekola:store"));
}

function planifier(delaiMs) {
  window.clearTimeout(minuterie);
  minuterie = window.setTimeout(function () {
    synchroniser();
  }, delaiMs);
}

function marquerModifie() {
  version += 1;
  etat.sale = true;
  sauverLocal();
  notifier();
  planifier(DELAI_SYNC_MS);
}

export async function synchroniser() {
  if (!uid || !pret || enSynchro || navigator.onLine === false) {
    return false;
  }
  enSynchro = true;
  const identifiant = uid;
  try {
    for (let tour = 0; tour < 20; tour += 1) {
      const distant = await avecDelai(lireDistant(), DELAI_RESEAU_MS);
      if (identifiant !== uid || !distant) {
        return false;
      }
      etat = fusionner(etat, distant);
      const versionAvant = version;
      const plafond = Math.min(etat.xp, distant.xp + PAS_XP_MAX);
      const resultat = construireMiseAJour(etat, distant, plafond);
      if (!resultat.change) {
        etat.sale = versionAvant !== version;
        sauverLocal();
        echecs = 0;
        return true;
      }
      await avecDelai(updateDoc(doc(db, "users", identifiant), resultat.maj), DELAI_RESEAU_MS);
      if (plafond >= etat.xp) {
        etat.sale = versionAvant !== version;
        sauverLocal();
        echecs = 0;
        return true;
      }
    }
    return false;
  } catch (erreur) {
    echecs = Math.min(echecs + 1, 8);
    return false;
  } finally {
    enSynchro = false;
    if (uid && etat.sale) {
      planifier(Math.min(DELAI_SYNC_MS * Math.pow(2, echecs), DELAI_SYNC_PLAFOND_MS));
    }
  }
}

function poserEcouteurs() {
  if (ecouteursPoses) {
    return;
  }
  ecouteursPoses = true;
  window.addEventListener("online", function () {
    if (etat.sale) {
      synchroniser();
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && etat.sale) {
      synchroniser();
    }
  });
  window.addEventListener("pagehide", function () {
    sauverLocal();
  });
}

export async function initStore(utilisateur) {
  if (!utilisateur || typeof utilisateur.uid !== "string" || !UID_MOTIF.test(utilisateur.uid)) {
    return null;
  }
  if (pret && uid === utilisateur.uid) {
    return obtenir();
  }
  window.clearTimeout(minuterie);
  uid = utilisateur.uid;
  pret = false;
  echecs = 0;
  version = 0;
  etat = lireLocal(uid) || etatVide();
  try {
    const distant = await avecDelai(lireDistant(), DELAI_RESEAU_MS);
    if (distant) {
      etat = fusionner(etat, distant);
      etat.sale = construireMiseAJour(etat, distant, etat.xp).change;
    }
  } catch (erreur) {
    void erreur;
  }
  if (!etat.pseudo) {
    const verification = validerPseudo(typeof utilisateur.displayName === "string" ? utilisateur.displayName : "");
    if (verification.ok) {
      etat.pseudo = verification.valeur;
    }
  }
  pret = true;
  sauverLocal();
  poserEcouteurs();
  notifier();
  if (etat.sale) {
    planifier(DELAI_SYNC_MS);
  }
  return obtenir();
}

export function viderSession() {
  window.clearTimeout(minuterie);
  uid = null;
  pret = false;
  etat = etatVide();
}

export function obtenir() {
  return JSON.parse(JSON.stringify(etat));
}

export function etoilesNiveau(bloc, niveau) {
  if (!blocValide(bloc)) {
    return 0;
  }
  const n = entierBorne(niveau, 1, BLOCS_NIVEAUX[bloc], 0);
  if (n === 0) {
    return 0;
  }
  return etat.progression[bloc][cleNiveau(n)] || 0;
}

export function progressionBloc(bloc) {
  if (!blocValide(bloc)) {
    return [];
  }
  const liste = [];
  for (let n = 1; n <= BLOCS_NIVEAUX[bloc]; n += 1) {
    liste.push(etoilesNiveau(bloc, n));
  }
  return liste;
}

export function niveauDebloque(bloc, niveau) {
  if (!blocValide(bloc)) {
    return false;
  }
  const n = entierBorne(niveau, 1, BLOCS_NIVEAUX[bloc], 0);
  if (n === 0) {
    return false;
  }
  return n === 1 || etoilesNiveau(bloc, n - 1) >= 1;
}

export function serieAffichee() {
  if (!etat.lastPlayDay) {
    return 0;
  }
  const ecart = ecartJours(etat.lastPlayDay, jourLocal(new Date()));
  return ecart === 0 || ecart === 1 ? etat.streak : 0;
}

function majSerie() {
  const aujourdhui = jourLocal(new Date());
  if (etat.lastPlayDay === aujourdhui) {
    return;
  }
  if (!etat.lastPlayDay) {
    etat.streak = 1;
    etat.lastPlayDay = aujourdhui;
    return;
  }
  const ecart = ecartJours(etat.lastPlayDay, aujourdhui);
  if (ecart < 1) {
    return;
  }
  etat.streak = ecart === 1 ? Math.min(etat.streak + 1, SERIE_MAX) : 1;
  etat.lastPlayDay = aujourdhui;
}

function blocTermine(bloc) {
  for (let n = 1; n <= BLOCS_NIVEAUX[bloc]; n += 1) {
    if ((etat.progression[bloc][cleNiveau(n)] || 0) < 1) {
      return false;
    }
  }
  return true;
}

function evaluerBadges() {
  const gagnes = [];
  function donner(identifiant, condition) {
    if (condition && etat.badges.indexOf(identifiant) === -1 && etat.badges.length < BADGES_MAX) {
      etat.badges.push(identifiant);
      gagnes.push(identifiant);
    }
  }
  let niveauxReussis = 0;
  let troisEtoiles = false;
  let boss = false;
  Object.keys(BLOCS_NIVEAUX).forEach(function (bloc) {
    Object.keys(etat.progression[bloc]).forEach(function (cle) {
      const etoiles = etat.progression[bloc][cle];
      const numero = Number(cle.slice(1));
      niveauxReussis += 1;
      if (etoiles === 3) {
        troisEtoiles = true;
      }
      if (NIVEAUX_BOSS.indexOf(numero) !== -1) {
        boss = true;
      }
    });
  });
  donner("premier-pas", niveauxReussis > 0);
  donner("etoile-or", troisEtoiles);
  donner("boss", boss);
  donner("serie-3", etat.streak >= 3);
  donner("serie-7", etat.streak >= 7);
  donner("lecteur", blocTermine("lire"));
  donner("ecrivain", blocTermine("ecrire"));
  donner("calculateur", blocTermine("calculer"));
  donner("xp-100", etat.xp >= 100);
  donner("xp-500", etat.xp >= 500);
  donner("xp-1000", etat.xp >= 1000);
  return gagnes;
}

export function enregistrerNiveau(entree) {
  const donnees = entree && typeof entree === "object" ? entree : {};
  if (!pret || !blocValide(donnees.bloc)) {
    return null;
  }
  const bloc = donnees.bloc;
  const niveau = entierBorne(donnees.niveau, 1, BLOCS_NIVEAUX[bloc], 0);
  if (niveau === 0) {
    return null;
  }
  const etoiles = entierBorne(donnees.etoiles, 0, 3, 0);
  const xpGagne = entierBorne(donnees.xp, 0, XP_PAR_NIVEAU_MAX, 0);
  const cle = cleNiveau(niveau);
  const ancien = etat.progression[bloc][cle] || 0;
  const meilleur = Math.max(ancien, etoiles);
  if (meilleur > 0) {
    etat.progression[bloc][cle] = meilleur;
  }
  etat.xp = Math.min(etat.xp + xpGagne, XP_MAX);
  majSerie();
  const nouveauxBadges = evaluerBadges();
  marquerModifie();
  return {
    bloc: bloc,
    niveau: niveau,
    etoiles: meilleur,
    record: etoiles > ancien,
    suivantDebloque: etoiles >= 1 && niveau < BLOCS_NIVEAUX[bloc],
    xp: etat.xp,
    serie: etat.streak,
    nouveauxBadges: nouveauxBadges
  };
}

export function definirAvatar(entree) {
  if (!pret) {
    return false;
  }
  const propre = nettoyerAvatar(entree);
  if (Object.keys(propre).length === 0) {
    return false;
  }
  etat.avatar = Object.assign({}, etat.avatar, propre);
  marquerModifie();
  return true;
}
