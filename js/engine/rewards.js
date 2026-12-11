import { entierBorne } from "../core/security.js";

const XP_BONNE = 10;
const XP_REPRISE = 3;
const XP_MAX = 200;
const BONUS_ETOILES = Object.freeze([0, 5, 15, 30]);

export function calculerEtoiles(bonnes, total) {
  const n = entierBorne(total, 0, 100, 0);
  if (n === 0) {
    return 0;
  }
  const ok = Math.min(entierBorne(bonnes, 0, 100, 0), n);
  if (ok * 100 >= n * 90) {
    return 3;
  }
  if (ok * 100 >= n * 70) {
    return 2;
  }
  if (ok * 100 >= n * 50) {
    return 1;
  }
  return 0;
}

export function calculerXp(entree) {
  const donnees = entree && typeof entree === "object" ? entree : {};
  const bonnes = entierBorne(donnees.bonnes, 0, 100, 0);
  const reprises = entierBorne(donnees.reprises, 0, 100, 0);
  const etoiles = entierBorne(donnees.etoiles, 0, 3, 0);
  const xp = bonnes * XP_BONNE + reprises * XP_REPRISE + BONUS_ETOILES[etoiles];
  return entierBorne(xp, 0, XP_MAX, 0);
}

export function humeurResultat(etoiles) {
  return entierBorne(etoiles, 0, 3, 0) >= 2 ? "content" : "encourage";
}
