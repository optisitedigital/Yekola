const FIREBASE_VERSION = "10.14.1"; // version fixée (pas de "latest")
const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

const { initializeApp } = await import(`${CDN}/firebase-app.js`);
const { initializeAppCheck, ReCaptchaV3Provider } = await import(`${CDN}/firebase-app-check.js`);
const authLib = await import(`${CDN}/firebase-auth.js`);
const fsLib = await import(`${CDN}/firebase-firestore.js`);

// --- 1) Configuration Firebase (à remplacer) ---------------------------------
const firebaseConfig = {
  apiKey: "A_REMPLACER",
  authDomain: "A_REMPLACER.firebaseapp.com",
  projectId: "A_REMPLACER",
  storageBucket: "A_REMPLACER.appspot.com",
  messagingSenderId: "A_REMPLACER",
  appId: "A_REMPLACER",
};

// --- 2) Clé publique reCAPTCHA v3 pour App Check (à remplacer) ---------------
// Console Firebase > App Check > Application Web > reCAPTCHA v3 > clé de site.
const RECAPTCHA_SITE_KEY = "A_REMPLACER";

// Domaine technique pour les emails dérivés des pseudos (jamais visible).
export const TECH_EMAIL_DOMAIN = "yekola.app";

// --- 3) Initialisation --------------------------------------------------------
const app = initializeApp(firebaseConfig);

// App Check : bloque les appels qui ne viennent pas de notre vraie application.
// En local (localhost), on active le jeton de débogage : copiez le jeton affiché
// dans la console du navigateur puis enregistrez-le dans
// Console Firebase > App Check > Application > Gérer les jetons de débogage.
const estLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
if (estLocal) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}
if (RECAPTCHA_SITE_KEY !== "A_REMPLACER") {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
} else {
  console.warn("[Yekola] App Check non configuré : renseignez RECAPTCHA_SITE_KEY avant la mise en ligne.");
}

// Auth avec session persistante : l'utilisateur reste connecté (PWA installée).
export const auth = authLib.getAuth(app);
export const authReady = authLib.setPersistence(auth, authLib.browserLocalPersistence);

// Firestore.
export const db = fsLib.getFirestore(app);

// Réexport des fonctions utiles pour que les autres modules n'importent
// Firebase que depuis ce fichier (une seule version, un seul endroit à changer).
export const {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} = authLib;

export const {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  getCountFromServer,
  serverTimestamp,
  Timestamp,
} = fsLib;
