import {
  auth,
  authReady,
  db,
  TECH_EMAIL_DOMAIN,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from "./firebase-init.js";
import {
  validerPseudo,
  validerMotDePasse,
  validerAge,
  pseudoVersEmail,
  creerLimiteur
} from "./security.js";

const limiteurConnexion = creerLimiteur("connexion", { max: 5, baseMs: 30000, plafondMs: 300000 });
const limiteurInscription = creerLimiteur("inscription", { max: 3, baseMs: 60000, plafondMs: 600000 });

let operationEnCours = false;

const CODES_FIREBASE = Object.freeze({
  "auth/email-already-in-use": "auth.erreur.pseudo-pris",
  "auth/invalid-credential": "auth.erreur.identifiants",
  "auth/invalid-login-credentials": "auth.erreur.identifiants",
  "auth/user-not-found": "auth.erreur.identifiants",
  "auth/wrong-password": "auth.erreur.identifiants",
  "auth/invalid-email": "auth.erreur.identifiants",
  "auth/user-disabled": "auth.erreur.desactive",
  "auth/too-many-requests": "auth.erreur.trop-de-tentatives",
  "auth/network-request-failed": "auth.erreur.reseau",
  "auth/weak-password": "auth.erreur.mdp-faible",
  "auth/operation-not-allowed": "auth.erreur.service",
  "auth/app-not-authorized": "auth.erreur.service",
  "auth/firebase-app-check-token-is-invalid": "auth.erreur.service",
  "auth/internal-error": "auth.erreur.service",
  "auth/popup-blocked": "auth.erreur.popup",
  "auth/popup-closed-by-user": "auth.erreur.annule",
  "auth/cancelled-popup-request": "auth.erreur.annule",
  "auth/account-exists-with-different-credential": "auth.erreur.identifiants"
});

const CODES_VALIDATION = Object.freeze({
  "pseudo.court": "auth.erreur.pseudo-court",
  "pseudo.long": "auth.erreur.pseudo-long",
  "pseudo.caracteres": "auth.erreur.pseudo-caracteres",
  "mdp.court": "auth.erreur.mdp-court",
  "mdp.long": "auth.erreur.mdp-long",
  "mdp.caracteres": "auth.erreur.mdp-caracteres",
  "mdp.faible": "auth.erreur.mdp-faible",
  "age.invalide": "auth.erreur.age"
});

function codeValidation(code) {
  return Object.prototype.hasOwnProperty.call(CODES_VALIDATION, code)
    ? CODES_VALIDATION[code]
    : "auth.erreur.inconnue";
}

function codeFirebase(erreur) {
  const code = erreur && typeof erreur.code === "string" ? erreur.code : "";
  return Object.prototype.hasOwnProperty.call(CODES_FIREBASE, code)
    ? CODES_FIREBASE[code]
    : "auth.erreur.inconnue";
}

function echecAttente(verification) {
  return {
    ok: false,
    code: "auth.erreur.attente",
    attenteSecondes: verification.attenteSecondes
  };
}

async function ecrireProfilInitial(utilisateur, pseudo, age) {
  const donnees = {
    pseudo: pseudo,
    createdAt: serverTimestamp(),
    lastSeen: serverTimestamp(),
    progression: {},
    xp: 0,
    badges: []
  };
  if (age !== null) {
    donnees.age = age;
  }
  await setDoc(doc(db, "users", utilisateur.uid), donnees);
}

function pseudoDepuisNom(nom) {
  const brut = typeof nom === "string" ? nom : "";
  const propre = brut.replace(/[^A-Za-zÀ-ÿ0-9 _.\-]/g, "").replace(/\s+/g, " ").trim().slice(0, 20).trim();
  const essai = validerPseudo(propre);
  if (essai.ok) {
    return essai;
  }
  const tirage = new Uint32Array(1);
  window.crypto.getRandomValues(tirage);
  return validerPseudo("Joueur" + String(1000 + (tirage[0] % 9000)));
}

export async function garantirProfil(utilisateur) {
  if (!utilisateur || typeof utilisateur.uid !== "string") {
    return false;
  }
  try {
    const reference = doc(db, "users", utilisateur.uid);
    const instantane = await getDoc(reference);
    if (instantane.exists()) {
      await updateDoc(reference, { lastSeen: serverTimestamp() });
      return true;
    }
    const verification = pseudoDepuisNom(utilisateur.displayName);
    await ecrireProfilInitial(utilisateur, verification.valeur, null);
    return true;
  } catch (erreur) {
    return false;
  }
}

export async function inscrire(entree) {
  if (operationEnCours) {
    return { ok: false, code: "auth.erreur.occupe" };
  }
  const donnees = entree && typeof entree === "object" ? entree : {};

  const attente = limiteurInscription.verifier();
  if (!attente.autorise) {
    return echecAttente(attente);
  }

  const pseudo = validerPseudo(donnees.pseudo);
  if (!pseudo.ok) {
    return { ok: false, code: codeValidation(pseudo.code), champ: "pseudo" };
  }
  const motdepasse = validerMotDePasse(donnees.motdepasse, pseudo.valeur, { strict: true });
  if (!motdepasse.ok) {
    return { ok: false, code: codeValidation(motdepasse.code), champ: "motdepasse" };
  }
  const age = validerAge(donnees.age);
  if (!age.ok) {
    return { ok: false, code: codeValidation(age.code), champ: "age" };
  }
  const email = pseudoVersEmail(pseudo.valeur, TECH_EMAIL_DOMAIN);
  if (!email) {
    return { ok: false, code: "auth.erreur.pseudo-caracteres", champ: "pseudo" };
  }

  operationEnCours = true;
  try {
    await authReady;
    const credential = await createUserWithEmailAndPassword(auth, email, donnees.motdepasse);
    const utilisateur = credential.user;
    try {
      await updateProfile(utilisateur, { displayName: pseudo.valeur });
    } catch (erreur) {
      void erreur;
    }
    let profilCree = true;
    try {
      await ecrireProfilInitial(utilisateur, pseudo.valeur, age.valeur);
    } catch (erreur) {
      profilCree = false;
    }
    limiteurInscription.reussite();
    return { ok: true, code: "", profilCree: profilCree };
  } catch (erreur) {
    const code = codeFirebase(erreur);
    if (code !== "auth.erreur.pseudo-pris" && code !== "auth.erreur.reseau") {
      limiteurInscription.echec();
    }
    return { ok: false, code: code, champ: code === "auth.erreur.pseudo-pris" ? "pseudo" : "" };
  } finally {
    operationEnCours = false;
  }
}

export async function connecter(entree) {
  if (operationEnCours) {
    return { ok: false, code: "auth.erreur.occupe" };
  }
  const donnees = entree && typeof entree === "object" ? entree : {};

  const attente = limiteurConnexion.verifier();
  if (!attente.autorise) {
    return echecAttente(attente);
  }

  const pseudo = validerPseudo(donnees.pseudo);
  const motdepasse = validerMotDePasse(donnees.motdepasse, "", { strict: false });
  const email = pseudo.ok ? pseudoVersEmail(pseudo.valeur, TECH_EMAIL_DOMAIN) : null;
  if (!pseudo.ok || !motdepasse.ok || !email) {
    limiteurConnexion.echec();
    return { ok: false, code: "auth.erreur.identifiants" };
  }

  operationEnCours = true;
  try {
    await authReady;
    const credential = await signInWithEmailAndPassword(auth, email, donnees.motdepasse);
    limiteurConnexion.reussite();
    await garantirProfil(credential.user);
    return { ok: true, code: "" };
  } catch (erreur) {
    const code = codeFirebase(erreur);
    if (code !== "auth.erreur.reseau" && code !== "auth.erreur.service") {
      limiteurConnexion.echec();
    }
    return { ok: false, code: code };
  } finally {
    operationEnCours = false;
  }
}

export async function connecterGoogle() {
  if (operationEnCours) {
    return { ok: false, code: "auth.erreur.occupe" };
  }
  operationEnCours = true;
  try {
    await authReady;
    const fournisseur = new GoogleAuthProvider();
    fournisseur.setCustomParameters({ prompt: "select_account" });
    const credential = await signInWithPopup(auth, fournisseur);
    const profil = await garantirProfil(credential.user);
    if (!profil) {
      return { ok: false, code: "auth.erreur.service" };
    }
    return { ok: true, code: "" };
  } catch (erreur) {
    return { ok: false, code: codeFirebase(erreur) };
  } finally {
    operationEnCours = false;
  }
}

export async function deconnecter() {
  try {
    await authReady;
    await signOut(auth);
    return { ok: true, code: "" };
  } catch (erreur) {
    return { ok: false, code: "auth.erreur.inconnue" };
  }
}

export function utilisateurCourant() {
  return auth.currentUser;
}

export function observerSession(rappel) {
  if (typeof rappel !== "function") {
    return function () {};
  }
  let annule = false;
  let arreter = function () {};
  authReady.then(function () {
    if (annule) {
      return;
    }
    arreter = onAuthStateChanged(auth, function (utilisateur) {
      rappel(utilisateur);
    });
  }).catch(function () {
    if (!annule) {
      rappel(null);
    }
  });
  return function () {
    annule = true;
    arreter();
  };
}

export function attendreSession() {
  return new Promise(function (resolve) {
    const arreter = observerSession(function (utilisateur) {
      arreter();
      resolve(utilisateur);
    });
  });
}
