# Yekola

Application web éducative (PWA) pour le centre culturel Mokili Na Poche (Kinshasa, RDC).
Slogan : **Yekola, pour les jeunes, avec les jeunes.**

Avec Yekola, la durabilité est un dialogue vivant entre les racines d'apprentissage et l'influence des nouvelles technologies : elle nécessite d'élever les voies éducatives, artistiques et culturelles à Kinshasa.

## Structure du projet

- `index.html` : accueil public, présentation et inscription/connexion.
- `app.html` : application de jeu protégée (redirection vers `index.html` si non connecté).
- `admin.html` : tableau de bord administrateur (`noindex, nofollow`).
- `manifest.webmanifest` et `sw.js` : installation PWA et cache hors-ligne.
- `firestore.rules` : règles de sécurité Firestore.
- `render.yaml` : déploiement Static Site sur Render et en-têtes HTTP de sécurité.
- `css/` : feuilles de style (`base.css`, `landing.css`, `auth.css`, `game.css`, `admin.css`, `motion.css`).
- `js/core/` : Firebase, authentification, garde de session, progression, installation PWA, audio, animations, sécurité, langues (`fr`, `ln`).
- `js/engine/` : moteur unique de jeu, récompenses et types d'exercices.
- `js/levels/` : données JSON des 3 blocs (`lire`, `ecrire`, `calculer`).
- `assets/icons/` : `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`.

## Déploiement : GitHub → Firebase → Render

### 1. Firebase
1. Crée un projet dans la console Firebase.
2. Active **Authentication** → fournisseur **E-mail / Mot de passe**.
3. Crée une base **Cloud Firestore** en mode production.
4. Déploie le contenu de `firestore.rules` dans **Firestore Database → Règles**.
5. Active **App Check** avec **reCAPTCHA v3** et ajoute ton domaine Render (puis ton domaine final).
6. Dans **Paramètres du projet → Vos applications → Web**, copie la configuration Firebase et colle-la dans `js/core/firebase-init.js` à la place de `A_REMPLACER`, ainsi que la clé de site reCAPTCHA v3.
7. Dans **Authentication → Settings → Authorized domains**, ajoute uniquement `localhost`, ton domaine `*.onrender.com` et ton futur nom de domaine.

### 2. Render (Static Site)
1. Connecte le dépôt GitHub `optisitedigital/Yekola` à Render.
2. Choisis **New → Blueprint** (pour lire `render.yaml`) ou **Static Site** avec le dossier racine `.` et aucune commande de build.
3. Vérifie que le site est servi en HTTPS avec les en-têtes de sécurité définis dans `render.yaml`.

### 3. Nom de domaine final
1. Ajoute ton domaine dans Render (**Settings → Custom Domains**) et configure les DNS indiqués.
2. Ajoute ce même domaine dans **Firebase Authentication → Authorized domains** et **Firebase App Check**.

## Gestion des 2 comptes administrateurs (en local uniquement)

Ne publie jamais `scripts/setAdmin.js` ni la clé de service JSON sur GitHub (ils sont exclus par `.gitignore`).

1. Crée les 2 comptes administrateurs (email réel + mot de passe fort, MFA recommandée) dans **Firebase Console → Authentication → Users**.
2. Télécharge la clé privée depuis **Paramètres du projet → Comptes de service** sous le nom `serviceAccountKey.json` à la racine locale.
3. Exécute en local :
   ```bash
   npm install firebase-admin
   node scripts/setAdmin.js admin1@exemple.com
   node scripts/setAdmin.js admin2@exemple.com
