import { initI18n, t } from "../core/i18n/index.js";
import { exigerConnexion, sortir } from "../core/guard.js";
import {
  initStore,
  obtenir,
  etoilesNiveau,
  progressionBloc,
  niveauDebloque,
  serieAffichee,
  enregistrerNiveau,
  definirAvatar,
  synchroniser,
  viderSession,
  BLOCS_NIVEAUX
} from "../core/store.js";
import { initMotion, reduit, compter, confettis } from "../core/motion.js";
import { initAudio, estMuet, definirMuet, arreter as arreterAudio } from "../core/audio.js";
import { enregistrerServiceWorker } from "../core/install.js";
import { chargerNiveau, nombreNiveaux, niveauDisponible, prechargerNiveau } from "../levels/index.js";
import { creerPartie } from "../engine/engine.js";
import { creerElement, entierBorne } from "../core/security.js";

const VUES = Object.freeze(["accueil", "niveaux", "exercice", "resultat", "profil"]);
const NIVEAUX_BOSS = Object.freeze([5, 10]);
const AVATAR_VALEURS = Object.freeze({
  couleur: Object.freeze(["blanc", "rouge", "vert"]),
  accessoire: Object.freeze(["aucun", "lunettes", "casquette"])
});
const HUMEURS = Object.freeze({
  repos: { classe: "mascotte-repos", bouche: "bouche-contente" },
  content: { classe: "mascotte-content", bouche: "bouche-contente" },
  encourage: { classe: "mascotte-encourage", bouche: "bouche-neutre" },
  triste: { classe: "mascotte-triste", bouche: "bouche-triste" }
});
const BOUCHES = Object.freeze(["bouche-contente", "bouche-neutre", "bouche-triste"]);
const ESPACE_SVG = "http://www.w3.org/2000/svg";
const ICONE_MOTIF = /^i-[a-z]{2,20}$/;
const BADGE_MOTIF = /^[a-z0-9-]{1,30}$/;
const PAGE_ACCUEIL = "index.html";
const DUREE_TOAST_MS = 3200;
const DELAI_SYNCHRO_SORTIE_MS = 4000;

let vueCourante = "accueil";
let blocCourant = null;
let niveauCourant = 0;
let partie = null;
let chargement = false;
let minuterieToast = null;
let sessionUtilisateur = null;
let defilementProgramme = false;

function $(id) {
  return document.getElementById(id);
}

function blocValide(bloc) {
  return typeof bloc === "string" && Object.prototype.hasOwnProperty.call(BLOCS_NIVEAUX, bloc);
}

function creerIcone(id, classe) {
  if (typeof id !== "string" || !ICONE_MOTIF.test(id)) {
    return null;
  }
  const svg = document.createElementNS(ESPACE_SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  if (typeof classe === "string" && /^[a-z-]{1,30}$/.test(classe)) {
    svg.setAttribute("class", classe);
  }
  const use = document.createElementNS(ESPACE_SVG, "use");
  use.setAttribute("href", "#" + id);
  svg.appendChild(use);
  return svg;
}

function toast(cle) {
  const boite = $("toast");
  const texte = $("toast-texte");
  if (!boite || !texte) {
    return;
  }
  texte.textContent = t(cle);
  boite.classList.add("est-visible");
  window.clearTimeout(minuterieToast);
  minuterieToast = window.setTimeout(function () {
    boite.classList.remove("est-visible");
  }, DUREE_TOAST_MS);
}

function ouvrirDialogue(dialogue) {
  if (!(dialogue instanceof HTMLDialogElement) || dialogue.open) {
    return;
  }
  if (typeof dialogue.showModal === "function") {
    dialogue.showModal();
  } else {
    dialogue.setAttribute("open", "");
  }
}

function fermerDialogue(dialogue) {
  if (!(dialogue instanceof HTMLDialogElement) || !dialogue.open) {
    return;
  }
  if (typeof dialogue.close === "function") {
    dialogue.close();
  } else {
    dialogue.removeAttribute("open");
  }
}

function setHumeur(nom) {
  const mascotte = $("mascotte");
  if (!mascotte || !Object.prototype.hasOwnProperty.call(HUMEURS, nom)) {
    return;
  }
  Object.keys(HUMEURS).forEach(function (cle) {
    mascotte.classList.remove(HUMEURS[cle].classe);
  });
  mascotte.getBoundingClientRect();
  mascotte.classList.add(HUMEURS[nom].classe);
  BOUCHES.forEach(function (id) {
    const bouche = $(id);
    if (!bouche) {
      return;
    }
    if (id === HUMEURS[nom].bouche) {
      bouche.removeAttribute("hidden");
    } else {
      bouche.setAttribute("hidden", "");
    }
  });
}

function totalEtoiles() {
  let total = 0;
  Object.keys(BLOCS_NIVEAUX).forEach(function (bloc) {
    progressionBloc(bloc).forEach(function (etoiles) {
      total += etoiles;
    });
  });
  return total;
}

function niveauxReussis(bloc) {
  return progressionBloc(bloc).filter(function (etoiles) {
    return etoiles >= 1;
  }).length;
}

function majBarre() {
  const etat = obtenir();
  const xp = $("stat-xp");
  const serie = $("stat-serie");
  const etoiles = $("stat-etoiles");
  if (xp) {
    compter(xp, etat.xp, 700);
  }
  if (serie) {
    compter(serie, serieAffichee(), 500);
  }
  if (etoiles) {
    compter(etoiles, totalEtoiles(), 700);
  }
}

function majSon() {
  const bouton = $("btn-son");
  if (!bouton) {
    return;
  }
  bouton.setAttribute("aria-pressed", String(estMuet()));
  bouton.setAttribute("aria-label", t("app.son"));
}

function majAccueil() {
  const etat = obtenir();
  const pseudo = $("pseudo-affiche");
  if (pseudo) {
    pseudo.textContent = etat.pseudo;
  }
  Object.keys(BLOCS_NIVEAUX).forEach(function (bloc) {
    const total = BLOCS_NIVEAUX[bloc];
    const reussis = niveauxReussis(bloc);
    const jauge = $("jauge-" + bloc);
    const compte = $("compte-" + bloc);
    if (jauge) {
      jauge.style.setProperty("--p", String(Math.round((reussis / total) * 1000) / 1000));
    }
    if (compte) {
      compte.textContent = reussis + "/" + total;
    }
  });
}

function construireEtoiles(pleines) {
  const conteneur = creerElement("div", { classe: "etoiles", attrs: { "aria-hidden": "true" } });
  for (let i = 0; i < 3; i += 1) {
    const etoile = creerElement("span", { classe: i < pleines ? "etoile est-pleine" : "etoile" });
    etoile.appendChild(creerIcone("i-etoile"));
    conteneur.appendChild(etoile);
  }
  return conteneur;
}

function construireNiveaux() {
  const grille = $("grille-niveaux");
  const titre = $("titre-niveaux");
  if (!grille || !blocValide(blocCourant)) {
    return;
  }
  if (titre) {
    titre.textContent = t("blocs." + blocCourant + ".titre");
  }
  grille.setAttribute("role", "group");
  grille.setAttribute("aria-label", t("blocs." + blocCourant + ".titre"));
  grille.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (let n = 1; n <= nombreNiveaux(blocCourant); n += 1) {
    const boss = NIVEAUX_BOSS.indexOf(n) !== -1;
    const ouvert = niveauDisponible(blocCourant, n) && niveauDebloque(blocCourant, n);
    let classe = "niveau tuile-entree";
    if (boss) {
      classe += " est-boss";
    }
    if (!ouvert) {
      classe += " est-verrouille";
    }
    let cleEtiquette = "app.niveau";
    if (!ouvert) {
      cleEtiquette = "app.niveau.verrouille";
    } else if (boss) {
      cleEtiquette = "app.niveau.boss";
    }
    const bouton = creerElement("button", {
      classe: classe,
      attrs: {
        type: "button",
        "data-niveau": String(n),
        "aria-label": t(cleEtiquette, { n: n }),
        "aria-disabled": ouvert ? null : "true"
      }
    });
    bouton.style.setProperty("--i", String(Math.min(n, 12)));
    bouton.appendChild(creerElement("span", { classe: "niveau-num", texte: String(n) }));
    if (boss) {
      const etiquette = creerElement("span", { classe: "niveau-etiquette", attrs: { "aria-hidden": "true" } });
      etiquette.appendChild(creerIcone("i-couronne"));
      bouton.appendChild(etiquette);
    }
    bouton.appendChild(construireEtoiles(etoilesNiveau(blocCourant, n)));
    bouton.appendChild(creerIcone("i-cadenas", "niveau-cadenas"));
    fragment.appendChild(bouton);
  }
  grille.appendChild(fragment);
}

function majProfil() {
  const etat = obtenir();
  const pseudo = $("profil-pseudo");
  const resume = $("profil-resume");
  const avatar = $("avatar");
  if (pseudo) {
    pseudo.textContent = etat.pseudo;
  }
  if (resume) {
    let reussis = 0;
    Object.keys(BLOCS_NIVEAUX).forEach(function (bloc) {
      reussis += niveauxReussis(bloc);
    });
    resume.textContent = t("app.profil.resume", { n: reussis }) + " - " + t("app.profil.points", { n: etat.xp });
  }
  const couleur = AVATAR_VALEURS.couleur.indexOf(etat.avatar.couleur) !== -1 ? etat.avatar.couleur : "blanc";
  const accessoire = AVATAR_VALEURS.accessoire.indexOf(etat.avatar.accessoire) !== -1 ? etat.avatar.accessoire : "aucun";
  if (avatar) {
    avatar.setAttribute("data-couleur", couleur);
    avatar.setAttribute("data-accessoire", accessoire);
  }
  const lunettes = $("acc-lunettes");
  const casquette = $("acc-casquette");
  if (lunettes) {
    lunettes.toggleAttribute("hidden", accessoire !== "lunettes");
  }
  if (casquette) {
    casquette.toggleAttribute("hidden", accessoire !== "casquette");
  }
  document.querySelectorAll('[data-action="avatar"]').forEach(function (bouton) {
    const champ = bouton.getAttribute("data-champ");
    const valeur = bouton.getAttribute("data-valeur");
    const actuelle = champ === "couleur" ? couleur : accessoire;
    bouton.setAttribute("aria-pressed", String(valeur === actuelle));
  });
  document.querySelectorAll("#grille-badges [data-badge]").forEach(function (element) {
    const id = element.getAttribute("data-badge");
    element.classList.toggle("est-gagne", typeof id === "string" && etat.badges.indexOf(id) !== -1);
  });
}

function animerVue(section, nom) {
  if (reduit()) {
    return;
  }
  const classe = nom === "exercice" ? "vue-fondu" : "vue-entree";
  section.classList.remove("vue-entree");
  section.classList.remove("vue-fondu");
  section.getBoundingClientRect();
  section.classList.add(classe);
  function fin(evenement) {
    if (evenement.target !== section) {
      return;
    }
    section.classList.remove(classe);
    section.removeEventListener("animationend", fin);
  }
  section.addEventListener("animationend", fin);
}

function setVue(nom, pousser) {
  if (VUES.indexOf(nom) === -1) {
    return;
  }
  const precedente = vueCourante;
  if (nom === "accueil") {
    majAccueil();
  } else if (nom === "niveaux") {
    construireNiveaux();
  } else if (nom === "profil") {
    majProfil();
  }
  document.querySelectorAll("[data-vue]").forEach(function (section) {
    const actif = section.getAttribute("data-vue") === nom;
    section.hidden = !actif;
    if (actif && precedente !== nom) {
      animerVue(section, nom);
    }
  });
  vueCourante = nom;
  const retour = $("btn-retour");
  if (retour) {
    retour.hidden = nom === "accueil" || nom === "exercice";
  }
  if (pousser) {
    window.history.pushState({ yk: nom }, "");
  }
  window.scrollTo(0, 0);
  const contenu = $("contenu");
  if (contenu) {
    contenu.focus({ preventScroll: true });
  }
}

function arreterPartie() {
  if (partie) {
    try {
      partie.arreter();
    } catch (erreur) {
      void erreur;
    }
    partie = null;
  }
}

function ouvrirNiveaux(bloc) {
  if (!blocValide(bloc)) {
    return;
  }
  blocCourant = bloc;
  setVue("niveaux", true);
}

function elementsMoteur() {
  const elements = {
    zone: $("zone-exercice"),
    consigne: $("consigne"),
    btnConsigneAudio: $("btn-consigne-audio"),
    btnValider: $("btn-valider"),
    barre: $("barre-exercice"),
    progres: $("exercice-progres"),
    vies: $("vies"),
    feedback: $("feedback"),
    feedbackTitre: $("feedback-titre"),
    feedbackDetail: $("feedback-detail"),
    btnContinuer: $("btn-continuer"),
    pied: $("exercice-pied")
  };
  const complet = Object.keys(elements).every(function (cle) {
    return elements[cle] instanceof Element;
  });
  return complet ? elements : null;
}

function remplirResultat(resultat, maj) {
  const etoiles = entierBorne(resultat.etoiles, 0, 3, 0);
  const titre = $("titre-resultat");
  const message = $("res-message");
  const xp = $("res-xp");
  const serie = $("res-serie");
  const badges = $("res-badges");
  const suivant = $("btn-suivant");
  const conteneur = $("resultat-etoiles");
  if (titre) {
    titre.textContent = t("app.res.titre." + etoiles);
  }
  if (message) {
    message.textContent = t("app.res.msg." + etoiles);
  }
  if (xp) {
    xp.textContent = "0";
    compter(xp, entierBorne(resultat.xp, 0, 200, 0), 800);
  }
  if (serie) {
    serie.textContent = String(entierBorne(maj.serie, 0, 10000, 0));
  }
  if (conteneur) {
    Array.from(conteneur.children).forEach(function (etoile, rang) {
      const pleine = rang < etoiles;
      etoile.classList.toggle("est-pleine", pleine);
      etoile.classList.remove("etoile-gagnee");
      if (pleine) {
        etoile.style.setProperty("--i", String(rang));
        etoile.getBoundingClientRect();
        etoile.classList.add("etoile-gagnee");
      }
    });
  }
  if (badges) {
    const noms = (Array.isArray(maj.nouveauxBadges) ? maj.nouveauxBadges : [])
      .filter(function (id) {
        return typeof id === "string" && BADGE_MOTIF.test(id);
      })
      .map(function (id) {
        return t("badge." + id);
      })
      .filter(Boolean);
    if (noms.length > 0) {
      badges.textContent = t("app.res.badge") + " : " + noms.join(", ");
      badges.hidden = false;
    } else {
      badges.textContent = "";
      badges.hidden = true;
    }
  }
  const suite = niveauCourant + 1;
  const peutContinuer = maj.suivantDebloque === true && suite <= nombreNiveaux(blocCourant) && niveauDisponible(blocCourant, suite);
  if (suivant) {
    suivant.hidden = !peutContinuer;
  }
  if (peutContinuer) {
    prechargerNiveau(blocCourant, suite);
  }
}

function finNiveau(resultat) {
  const bloc = blocCourant;
  const niveau = niveauCourant;
  window.setTimeout(arreterPartie, 0);
  if (!blocValide(bloc) || !resultat || typeof resultat !== "object") {
    toast("app.erreur.niveau");
    setVue("niveaux", true);
    return;
  }
  const maj = enregistrerNiveau({
    bloc: bloc,
    niveau: niveau,
    etoiles: resultat.etoiles,
    xp: resultat.xp
  });
  if (!maj) {
    toast("app.erreur.niveau");
    setVue("niveaux", true);
    return;
  }
  remplirResultat(resultat, maj);
  setVue("resultat", true);
  if (resultat.etoiles >= 1) {
    confettis({ nombre: resultat.etoiles === 3 ? 80 : 50 });
  }
  setHumeur(resultat.etoiles >= 2 ? "content" : "encourage");
}

async function lancerNiveau(bloc, niveau) {
  if (chargement || !blocValide(bloc)) {
    return;
  }
  const n = entierBorne(niveau, 1, nombreNiveaux(bloc), 0);
  if (n === 0 || !niveauDisponible(bloc, n)) {
    toast("app.erreur.niveau");
    return;
  }
  if (!niveauDebloque(bloc, n)) {
    toast("app.verrouille");
    return;
  }
  chargement = true;
  try {
    arreterPartie();
    arreterAudio();
    const donnees = await chargerNiveau(bloc, n);
    const elements = elementsMoteur();
    if (!elements) {
      throw new Error("elements");
    }
    blocCourant = bloc;
    niveauCourant = n;
    setVue("exercice", true);
    partie = creerPartie({
      bloc: bloc,
      niveau: n,
      donnees: donnees,
      elements: elements,
      onHumeur: setHumeur,
      onFin: finNiveau
    });
    partie.demarrer();
  } catch (erreur) {
    arreterPartie();
    toast("app.erreur.niveau");
    if (vueCourante === "exercice") {
      setVue("niveaux", true);
    }
  } finally {
    chargement = false;
  }
}

function auClicNiveau(evenement) {
  const cible = evenement.target instanceof Element ? evenement.target.closest(".niveau") : null;
  if (!cible || !blocValide(blocCourant)) {
    return;
  }
  const n = entierBorne(cible.getAttribute("data-niveau"), 1, nombreNiveaux(blocCourant), 0);
  if (n === 0) {
    return;
  }
  if (!niveauDisponible(blocCourant, n)) {
    toast("app.erreur.niveau");
    return;
  }
  if (!niveauDebloque(blocCourant, n)) {
    toast("app.verrouille");
    return;
  }
  lancerNiveau(blocCourant, n);
}

function actionRetour() {
  if (vueCourante === "resultat") {
    setVue("niveaux", true);
  } else if (vueCourante === "niveaux" || vueCourante === "profil") {
    setVue("accueil", true);
  }
}

function changerAvatar(bouton) {
  const champ = bouton.getAttribute("data-champ");
  const valeur = bouton.getAttribute("data-valeur");
  if (typeof champ !== "string" || !Object.prototype.hasOwnProperty.call(AVATAR_VALEURS, champ)) {
    return;
  }
  if (typeof valeur !== "string" || AVATAR_VALEURS[champ].indexOf(valeur) === -1) {
    return;
  }
  const entree = {};
  entree[champ] = valeur;
  if (definirAvatar(entree)) {
    majProfil();
  }
}

async function sortirDuCompte() {
  const dialogue = $("dialogue-sortie");
  fermerDialogue(dialogue);
  arreterPartie();
  arreterAudio();
  try {
    await Promise.race([
      synchroniser(),
      new Promise(function (resolve) {
        window.setTimeout(resolve, DELAI_SYNCHRO_SORTIE_MS);
      })
    ]);
  } catch (erreur) {
    void erreur;
  }
  viderSession();
  const reussi = await sortir();
  if (!reussi) {
    toast("auth.erreur.inconnue");
    if (sessionUtilisateur) {
      await initStore(sessionUtilisateur);
      majBarre();
      majAccueil();
    }
  }
}

function auClicAction(evenement) {
  const cible = evenement.target instanceof Element ? evenement.target.closest("[data-action]") : null;
  if (!cible) {
    return;
  }
  switch (cible.getAttribute("data-action")) {
    case "retour":
      actionRetour();
      break;
    case "ouvrir-bloc":
      ouvrirNiveaux(cible.getAttribute("data-bloc"));
      break;
    case "quitter-exercice":
      if (partie) {
        ouvrirDialogue($("dialogue-quitter"));
      } else {
        setVue("niveaux", true);
      }
      break;
    case "valider":
      if (partie) {
        partie.valider();
      }
      break;
    case "continuer":
      if (partie) {
        partie.continuer();
      }
      break;
    case "ecouter-consigne":
      if (partie) {
        partie.ecouterConsigne();
      }
      break;
    case "niveau-suivant":
      if (blocValide(blocCourant)) {
        lancerNiveau(blocCourant, niveauCourant + 1);
      }
      break;
    case "rejouer":
      if (blocValide(blocCourant)) {
        lancerNiveau(blocCourant, niveauCourant);
      }
      break;
    case "vers-niveaux":
      if (blocValide(blocCourant)) {
        setVue("niveaux", true);
      } else {
        setVue("accueil", true);
      }
      break;
    case "ouvrir-profil":
      if (vueCourante !== "exercice") {
        setVue("profil", true);
      }
      break;
    case "basculer-son":
      definirMuet(!estMuet());
      majSon();
      break;
    case "avatar":
      changerAvatar(cible);
      break;
    case "demander-sortie":
      ouvrirDialogue($("dialogue-sortie"));
      break;
    case "confirmer-sortie":
      sortirDuCompte();
      break;
    case "confirmer-quitter":
      fermerDialogue($("dialogue-quitter"));
      arreterPartie();
      arreterAudio();
      setVue("niveaux", true);
      break;
    case "annuler-dialogue": {
      const dialogue = cible.closest("dialog");
      if (dialogue) {
        fermerDialogue(dialogue);
      }
      break;
    }
    default:
      break;
  }
}

function auRetourNavigateur(evenement) {
  const etat = evenement.state;
  let cible = etat && typeof etat.yk === "string" && VUES.indexOf(etat.yk) !== -1 ? etat.yk : "accueil";
  if (vueCourante === "exercice" && partie) {
    window.history.pushState({ yk: "exercice" }, "");
    ouvrirDialogue($("dialogue-quitter"));
    return;
  }
  if (cible === "exercice" || cible === "resultat") {
    cible = blocValide(blocCourant) ? "niveaux" : "accueil";
  }
  if (cible === "niveaux" && !blocValide(blocCourant)) {
    cible = "accueil";
  }
  setVue(cible, false);
}

function majHorsLigne() {
  const indicateur = $("hors-ligne");
  if (indicateur) {
    indicateur.hidden = navigator.onLine !== false;
  }
}

function auDefilement() {
  if (defilementProgramme) {
    return;
  }
  defilementProgramme = true;
  window.requestAnimationFrame(function () {
    defilementProgramme = false;
    const barre = $("barre");
    if (barre) {
      barre.classList.toggle("est-scrolle", window.scrollY > 8);
    }
  });
}

function couperVoix() {
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (erreur) {
      void erreur;
    }
  }
}

function poserEcouteurs() {
  document.addEventListener("click", auClicAction);
  const grille = $("grille-niveaux");
  if (grille) {
    grille.addEventListener("click", auClicNiveau);
  }
  window.addEventListener("popstate", auRetourNavigateur);
  window.addEventListener("scroll", auDefilement, { passive: true });
  window.addEventListener("online", majHorsLigne);
  window.addEventListener("offline", majHorsLigne);
  document.addEventListener("yekola:store", function () {
    majBarre();
    if (vueCourante === "accueil") {
      majAccueil();
    } else if (vueCourante === "profil") {
      majProfil();
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      arreterAudio();
      couperVoix();
    }
  });
  window.addEventListener("pagehide", function () {
    arreterPartie();
    arreterAudio();
    couperVoix();
  });
  const mascotte = $("mascotte");
  if (mascotte) {
    mascotte.addEventListener("animationend", function (evenement) {
      if (evenement.target === mascotte && !mascotte.classList.contains("mascotte-repos")) {
        setHumeur("repos");
      }
    });
  }
}

async function demarrer() {
  try {
    await initI18n();
  } catch (erreur) {
    void erreur;
  }
  const utilisateur = await exigerConnexion();
  sessionUtilisateur = utilisateur;
  const etat = await initStore(utilisateur);
  if (!etat) {
    window.location.replace(PAGE_ACCUEIL);
    return;
  }
  initMotion();
  initAudio();
  enregistrerServiceWorker();
  poserEcouteurs();
  majSon();
  majHorsLigne();
  majBarre();
  setHumeur("repos");
  window.history.replaceState({ yk: "accueil" }, "");
  setVue("accueil", false);
}

demarrer().catch(function () {
  window.location.replace(PAGE_ACCUEIL);
});
