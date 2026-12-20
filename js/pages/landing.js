import { initI18n, t } from "../core/i18n/index.js";
import { initMotion, terminerLoader, secouer, confettis, reduit } from "../core/motion.js";
import { initInstall } from "../core/install.js";

const PAGE_APP = "app.html";
const CIBLE_MDP = /^(conn|insc)-mdp$/;
const DELAI_SESSION_MS = 6000;

let moduleAuth = null;
let menuOuvert = false;

function $(id) {
  return document.getElementById(id);
}

async function chargerAuth() {
  if (!moduleAuth) {
    moduleAuth = import("../core/auth.js");
  }
  try {
    return await moduleAuth;
  } catch (erreur) {
    moduleAuth = null;
    return null;
  }
}

function majMenu(ouvert, rendreFocus) {
  const burger = $("burger");
  const menu = $("menu");
  const voile = $("menu-voile");
  if (!burger || !menu || !voile) {
    return;
  }
  menuOuvert = ouvert;
  document.body.classList.toggle("menu-ouvert", ouvert);
  burger.setAttribute("aria-expanded", String(ouvert));
  burger.setAttribute("aria-label", t(ouvert ? "menu.fermer" : "menu.ouvrir"));
  voile.setAttribute("aria-hidden", String(!ouvert));
  menu.inert = !ouvert;
  if (ouvert) {
    window.setTimeout(function () {
      const fermer = menu.querySelector(".menu-fermer");
      if (fermer && menuOuvert) {
        fermer.focus();
      }
    }, 80);
  } else if (rendreFocus) {
    burger.focus();
  }
}

function porteDialogue() {
  return $("porte-auth");
}

function formulaires() {
  return [$("form-connexion"), $("form-inscription")].filter(Boolean);
}

function effacerErreurs() {
  formulaires().forEach(function (form) {
    form.querySelectorAll("input").forEach(function (champ) {
      champ.removeAttribute("aria-invalid");
    });
    const zone = form.querySelector(".champ-erreur");
    if (zone) {
      zone.textContent = "";
    }
  });
}

function montrerFace(nom, donnerFocus) {
  const porte = $("porte");
  const faceConnexion = $("face-connexion");
  const faceInscription = $("face-inscription");
  if (!porte || !faceConnexion || !faceInscription) {
    return;
  }
  const inscription = nom === "inscription";
  porte.classList.toggle("est-retournee", inscription);
  faceConnexion.inert = inscription;
  faceInscription.inert = !inscription;
  const ongletConnexion = $("onglet-connexion");
  const ongletInscription = $("onglet-inscription");
  if (ongletConnexion && ongletInscription) {
    ongletConnexion.setAttribute("aria-pressed", String(!inscription));
    ongletInscription.setAttribute("aria-pressed", String(inscription));
  }
  effacerErreurs();
  if (donnerFocus) {
    window.setTimeout(function () {
      const champ = $(inscription ? "insc-pseudo" : "conn-pseudo");
      if (champ) {
        champ.focus();
      }
    }, reduit() ? 0 : 380);
  }
}

function niveauForce(valeur) {
  let niveau = 0;
  if (valeur.length >= 6) {
    niveau += 1;
  }
  if (valeur.length >= 9) {
    niveau += 1;
  }
  if (/[A-Za-z]/.test(valeur) && /[0-9]/.test(valeur)) {
    niveau += 1;
  }
  if (/[^A-Za-z0-9]/.test(valeur) || (/[a-z]/.test(valeur) && /[A-Z]/.test(valeur))) {
    niveau += 1;
  }
  return valeur.length === 0 ? 0 : Math.max(1, Math.min(4, niveau));
}

function majForce() {
  const champ = $("insc-mdp");
  const force = $("force-insc");
  const texte = $("force-texte");
  if (!champ || !force || !texte) {
    return;
  }
  const niveau = niveauForce(champ.value);
  force.setAttribute("data-niveau", String(niveau));
  texte.textContent = niveau === 0 ? "" : t("auth.force." + niveau);
}

function majEtatChamp(champ) {
  const conteneur = champ.closest(".champ");
  if (!conteneur) {
    return;
  }
  const valide = champ.value.length > 0 && champ.checkValidity();
  if (valide && champ.id.endsWith("-pseudo")) {
    conteneur.setAttribute("data-etat", "ok");
  } else {
    conteneur.removeAttribute("data-etat");
  }
}

function reinitialiserPorte() {
  document.querySelectorAll(".champ[data-etat]").forEach(function (c) {
    c.removeAttribute("data-etat");
  });
  majForce();
  formulaires().forEach(function (form) {
    form.reset();
    delete form.dataset.occupe;
    const bouton = form.querySelector('button[type="submit"]');
    if (bouton) {
      bouton.removeAttribute("aria-busy");
      bouton.disabled = false;
    }
  });
  effacerErreurs();
  ["conn-mdp", "insc-mdp"].forEach(function (id) {
    const champ = $(id);
    if (champ) {
      champ.type = "password";
    }
  });
  document.querySelectorAll(".champ-oeil").forEach(function (bouton) {
    bouton.setAttribute("aria-pressed", "false");
    bouton.setAttribute("aria-label", t("auth.voir"));
  });
  const porte = $("porte");
  if (porte) {
    porte.classList.remove("est-succes");
  }
  montrerFace("connexion", false);
}

function ouvrirPorte(nom) {
  const dialogue = porteDialogue();
  if (!dialogue) {
    return;
  }
  if (menuOuvert) {
    majMenu(false, false);
  }
  if (!dialogue.open) {
    if (typeof dialogue.showModal === "function") {
      dialogue.showModal();
    } else {
      dialogue.setAttribute("open", "");
    }
  }
  montrerFace(nom === "inscription" ? "inscription" : "connexion", true);
  chargerAuth();
}

function fermerPorte() {
  const dialogue = porteDialogue();
  if (!dialogue) {
    return;
  }
  if (typeof dialogue.close === "function") {
    dialogue.close();
  } else {
    dialogue.removeAttribute("open");
    reinitialiserPorte();
  }
}

function basculerMotDePasse(bouton) {
  const id = bouton.getAttribute("data-cible");
  if (typeof id !== "string" || !CIBLE_MDP.test(id)) {
    return;
  }
  const champ = $(id);
  if (!(champ instanceof HTMLInputElement)) {
    return;
  }
  const rendreVisible = champ.type === "password";
  champ.type = rendreVisible ? "text" : "password";
  bouton.setAttribute("aria-pressed", String(rendreVisible));
  bouton.setAttribute("aria-label", t(rendreVisible ? "auth.masquer" : "auth.voir"));
}

function afficherErreur(form, resultat) {
  const zone = form.querySelector(".champ-erreur");
  const texte = t(resultat.code, { n: resultat.attenteSecondes }) || t("auth.erreur.inconnue");
  if (zone) {
    zone.textContent = texte;
  }
  form.querySelectorAll("input").forEach(function (champ) {
    champ.removeAttribute("aria-invalid");
  });
  const nomChamp = typeof resultat.champ === "string" ? resultat.champ : "";
  if (nomChamp === "pseudo" || nomChamp === "age" || nomChamp === "motdepasse") {
    const champ = form.elements.namedItem(nomChamp);
    if (champ instanceof HTMLInputElement) {
      champ.setAttribute("aria-invalid", "true");
      champ.focus();
    }
  }
  secouer(form);
}

function reussite() {
  const porte = $("porte");
  if (porte) {
    porte.classList.add("est-succes");
  }
  confettis({ nombre: 60 });
  window.setTimeout(function () {
    window.location.assign(PAGE_APP);
  }, reduit() ? 200 : 1100);
}

async function continuerGoogle(bouton) {
  if (bouton.getAttribute("aria-busy") === "true") {
    return;
  }
  const form = bouton.closest("form");
  bouton.setAttribute("aria-busy", "true");
  let resultat = { ok: false, code: "auth.erreur.service" };
  try {
    const module = await chargerAuth();
    if (module) {
      resultat = await module.connecterGoogle();
    }
  } catch (erreur) {
    resultat = { ok: false, code: "auth.erreur.inconnue" };
  }
  bouton.removeAttribute("aria-busy");
  if (resultat && resultat.ok) {
    reussite();
    return;
  }
  if (form) {
    const zone = form.querySelector(".champ-erreur");
    if (zone) {
      zone.textContent = t(resultat.code) || t("auth.erreur.inconnue");
    }
  }
}

async function soumettre(evenement, mode) {
  evenement.preventDefault();
  const form = evenement.currentTarget;
  if (!(form instanceof HTMLFormElement) || form.dataset.occupe === "1") {
    return;
  }
  const bouton = form.querySelector('button[type="submit"]');
  const donnees = new FormData(form);
  const pseudo = String(donnees.get("pseudo") || "");
  const motdepasse = String(donnees.get("motdepasse") || "");
  const age = String(donnees.get("age") || "");

  form.dataset.occupe = "1";
  if (bouton) {
    bouton.setAttribute("aria-busy", "true");
    bouton.disabled = true;
  }

  let resultat = { ok: false, code: "auth.erreur.service" };
  try {
    const module = await chargerAuth();
    if (module) {
      resultat =
        mode === "inscription"
          ? await module.inscrire({ pseudo: pseudo, age: age, motdepasse: motdepasse })
          : await module.connecter({ pseudo: pseudo, motdepasse: motdepasse });
    }
  } catch (erreur) {
    resultat = { ok: false, code: "auth.erreur.inconnue" };
  }

  if (resultat && resultat.ok) {
    const champMdp = form.elements.namedItem("motdepasse");
    if (champMdp instanceof HTMLInputElement) {
      champMdp.value = "";
    }
    reussite();
    return;
  }

  delete form.dataset.occupe;
  if (bouton) {
    bouton.removeAttribute("aria-busy");
    bouton.disabled = false;
  }
  afficherErreur(form, resultat || { code: "auth.erreur.inconnue" });
}

function piegerFocusMenu(evenement) {
  const menu = $("menu");
  if (!menu) {
    return;
  }
  const focusables = Array.from(menu.querySelectorAll("a[href], button:not([disabled])"));
  if (focusables.length === 0) {
    return;
  }
  const premier = focusables[0];
  const dernier = focusables[focusables.length - 1];
  const actif = document.activeElement;
  if (!menu.contains(actif)) {
    evenement.preventDefault();
    premier.focus();
  } else if (evenement.shiftKey && actif === premier) {
    evenement.preventDefault();
    dernier.focus();
  } else if (!evenement.shiftKey && actif === dernier) {
    evenement.preventDefault();
    premier.focus();
  }
}

function initMenu() {
  const menu = $("menu");
  if (menu) {
    menu.inert = true;
  }
  document.addEventListener("keydown", function (evenement) {
    if (!menuOuvert) {
      return;
    }
    if (evenement.key === "Escape") {
      majMenu(false, true);
    } else if (evenement.key === "Tab") {
      piegerFocusMenu(evenement);
    }
  });
}

function initPorte() {
  const dialogue = porteDialogue();
  const formConnexion = $("form-connexion");
  const formInscription = $("form-inscription");
  if (!dialogue || !formConnexion || !formInscription) {
    return;
  }
  formConnexion.addEventListener("submit", function (evenement) {
    soumettre(evenement, "connexion");
  });
  formInscription.addEventListener("submit", function (evenement) {
    soumettre(evenement, "inscription");
  });
  dialogue.addEventListener("close", reinitialiserPorte);
  dialogue.addEventListener("cancel", function () {
    reinitialiserPorte();
  });
  dialogue.addEventListener("click", function (evenement) {
    if (evenement.target === dialogue) {
      fermerPorte();
    }
  });
  document.addEventListener("input", function (evenement) {
    const cible = evenement.target;
    if (cible instanceof HTMLInputElement && cible.closest(".champ")) {
      cible.removeAttribute("aria-invalid");
      majEtatChamp(cible);
      if (cible.id === "insc-mdp") {
        majForce();
      }
    }
  });
  window.addEventListener("pageshow", function (evenement) {
    if (evenement.persisted) {
      if (dialogue.open) {
        fermerPorte();
      } else {
        reinitialiserPorte();
      }
    }
  });
}

function initActions() {
  document.addEventListener("click", function (evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest("[data-action]") : null;
    if (!cible) {
      return;
    }
    switch (cible.getAttribute("data-action")) {
      case "basculer-menu":
        majMenu(!menuOuvert, !menuOuvert === false);
        break;
      case "fermer-menu":
        majMenu(false, cible.classList.contains("menu-fermer"));
        break;
      case "ouvrir-connexion":
        ouvrirPorte("connexion");
        break;
      case "ouvrir-inscription":
        ouvrirPorte("inscription");
        break;
      case "vers-inscription":
        montrerFace("inscription", true);
        break;
      case "vers-connexion":
        montrerFace("connexion", true);
        break;
      case "fermer-porte":
        fermerPorte();
        break;
      case "google":
        continuerGoogle(cible);
        break;
      case "voir-mdp":
        basculerMotDePasse(cible);
        break;
      default:
        break;
    }
  });
}

function appInstallee() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

async function redirigerSiConnecte() {
  if (!appInstallee()) {
    return;
  }
  const module = await chargerAuth();
  if (!module) {
    return;
  }
  const utilisateur = await Promise.race([
    module.attendreSession(),
    new Promise(function (resolve) {
      window.setTimeout(function () {
        resolve(null);
      }, DELAI_SESSION_MS);
    })
  ]);
  if (utilisateur) {
    window.location.replace(PAGE_APP);
  }
}

function ouvrirDepuisAdresse() {
  const cible = window.location.hash;
  if (cible !== "#connexion" && cible !== "#inscription") {
    return;
  }
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  ouvrirPorte(cible === "#inscription" ? "inscription" : "connexion");
}

async function demarrer() {
  try {
    await initI18n();
  } catch (erreur) {
    void erreur;
  }
  initMotion();
  const texteHero = document.querySelector(".hero-texte.stagger");
  if (texteHero) {
    texteHero.classList.remove("stagger");
  }
  initMenu();
  initPorte();
  initActions();
  initInstall();
  redirigerSiConnecte();
  await terminerLoader(1800);
  if (texteHero) {
    texteHero.classList.add("stagger");
  }
  ouvrirDepuisAdresse();
}

demarrer();
