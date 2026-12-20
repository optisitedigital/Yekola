const FIREBASE_VERSION = '10.14.1';
const CDN_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

const firebaseConfig = {
  apiKey: 'AIzaSyDqaj4WsVqRoJbeYyTMJUWU1hu2mOXLdhU',
  authDomain: 'yekola-9c8f9.firebaseapp.com',
  projectId: 'yekola-9c8f9',
  storageBucket: 'yekola-9c8f9.firebasestorage.app',
  messagingSenderId: '49128748273',
  appId: '1:49128748273:web:8a3eb83b9859671ced2550'
};

const RECAPTCHA_SITE_KEY = 'A_REMPLACER';

export const TECH_EMAIL_DOMAIN = 'yekola.app';

const [appLib, appCheckLib, authLib, fsLib] = await Promise.all([
  import(`${CDN_BASE}/firebase-app.js`),
  import(`${CDN_BASE}/firebase-app-check.js`),
  import(`${CDN_BASE}/firebase-auth.js`),
  import(`${CDN_BASE}/firebase-firestore.js`)
]);

const app = appLib.initializeApp(firebaseConfig);

const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
if (
  RECAPTCHA_SITE_KEY &&
  RECAPTCHA_SITE_KEY !== 'A_REMPLACER' &&
  !isLocalhost
) {
  appCheckLib.initializeAppCheck(app, {
    provider: new appCheckLib.ReCaptchaV3Provider(RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true
  });
}

export const auth = authLib.getAuth(app);
auth.languageCode = 'fr';

export const authReady = authLib
  .setPersistence(auth, authLib.browserLocalPersistence)
  .catch(() => {});

export const db = fsLib.getFirestore(app);

export const createUserWithEmailAndPassword = authLib.createUserWithEmailAndPassword;
export const signInWithEmailAndPassword = authLib.signInWithEmailAndPassword;
export const signOut = authLib.signOut;
export const onAuthStateChanged = authLib.onAuthStateChanged;
export const updateProfile = authLib.updateProfile;
export const GoogleAuthProvider = authLib.GoogleAuthProvider;
export const signInWithPopup = authLib.signInWithPopup;

export const doc = fsLib.doc;
export const getDoc = fsLib.getDoc;
export const setDoc = fsLib.setDoc;
export const updateDoc = fsLib.updateDoc;
export const addDoc = fsLib.addDoc;
export const collection = fsLib.collection;
export const query = fsLib.query;
export const where = fsLib.where;
export const orderBy = fsLib.orderBy;
export const limit = fsLib.limit;
export const getDocs = fsLib.getDocs;
export const getCountFromServer = fsLib.getCountFromServer;
export const serverTimestamp = fsLib.serverTimestamp;
export const Timestamp = fsLib.Timestamp;
