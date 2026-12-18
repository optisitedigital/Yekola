import { t } from "../core/i18n/index.js";
import { creerElement, entierBorne } from "../core/security.js";
import { jouer, jouerSon, arreter as arreterAudio } from "../core/audio.js";
import { rejouer, secouer, particulesDepuis } from "../core/motion.js";
import { calculerEtoiles, calculerXp } from "./rewards.js";

const MODULES = Object.freeze({
  qcm: () => import("./exercises/qcm.js"),
  glisser: () => import("./exercises/glisser.js"),
  trace: () => import("./exercises/trace.js"),
  mot: () => import("./exercises/mot.js"),
  memoire: () => import("./exercises/memoire.js"),
  ecoute: () => import("./exercises/ecoute.js"),
  compter: () => import("./exercises/compter.js"),
  ballons: () => import("./exercises/ballons.js"),
  droite: () => import("./exercises/droite.js"),
  monnaie: () => import("./exercises/monnaie.js")
});

const VIES_MAX = 3;
const IMAGE_MOTIF = /^[a-z0-9_-]{1,40}$/;
const DOSSIER_IMAGES = "assets/images/exercices/";
const SONS = Object.freeze({ juste: "juste", faux: "faux", fin: "fin" });

function typeValide(type) {
  return typeof type === "string" && Object.prototype.hasOwnProperty.call(MODULES, type);
}

function choisir(prefixe, nombre) {
  const rang = 1 + Math.floor(Math.random() * nombre);
  return t(prefixe + "." + rang);
}

export function creerPartie(options) {
  const opts = options && typeof options === "object" ? options : {};
  const donnees = opts.donnees;
  const el = opts.elements;
  const onHumeur = typeof opts.onHumeur === "function" ? opts.onHumeur : function () {};
  const onFin = typeof opts.onFin === "function" ? opts.onFin : function () {};
  if (!donnees || !Array.isArray(donnees.exercices) || !el) {
    throw new Error("partie");
  }
  const exercices = donnees.exercices;
  const total = exercices.length;

  let file = exercices.map(function (_, rang) {
    return rang;
  });
  let position = 0;
  let vies = VIES_MAX;
  let bonnes = 0;
  let reprises = 0;
  let termines = 0;
  const rates = new Set();
  const reprogrammes = new Set();
  let etat = "inactif";
  let pret = false;
  let instance = null;
  let exerciceCourant = null;
  let jeton = 0;
  let minuterie = null;
  let detruit = false;

  function majVies() {
    el.vies.replaceChildren();
    for (let i = 0; i < VIES_MAX; i += 1) {
      el.vies.appendChild(creerElement("span", { classe: i < vies ? "vie" : "vie est-perdue" }));
    }
    el.vies.setAttribute("aria-label", t("app.vies") + " : " + vies);
  }

  function majProgres() {
    const part = total > 0 ? Math.min(1, termines / total) : 0;
    el.barre.style.setProperty("--p", String(Math.round(part * 1000) / 1000));
    el.progres.setAttribute("aria-valuenow", String(Math.round(part * 100)));
  }

  function definirPret(valeur) {
    pret = valeur === true;
    el.btnValider.disabled = !pret;
    el.btnValider.setAttribute("aria-disabled", pret ? "false" : "true");
  }

  function nettoyerInstance() {
    if (instance && typeof instance.detruire === "function") {
      try {
        instance.detruire();
      } catch (erreur) {
        void erreur;
      }
    }
    instance = null;
  }

  function cheminImage(nom) {
    return typeof nom === "string" && IMAGE_MOTIF.test(nom) ? DOSSIER_IMAGES + nom + ".svg" : null;
  }

  function lire(son, texte, bouton) {
    const nom = typeof son === "string" ? son : "";
    const lu = typeof texte === "string" ? texte : "";
    jouer(nom, bouton instanceof Element ? bouton : null, lu);
  }

  function cacherFeedback() {
    el.feedback.classList.remove("est-visible");
    el.feedback.classList.remove("est-faux");
    el.feedback.setAttribute("aria-hidden", "true");
  }

  function montrerFeedback(juste, detail) {
    el.feedback.classList.toggle("est-faux", !juste);
    el.feedbackTitre.textContent = juste ? choisir("engine.juste", 4) : choisir("engine.faux", 3);
    el.feedbackDetail.textContent = detail;
    el.feedbackDetail.hidden = detail.length === 0;
    el.feedback.removeAttribute("aria-hidden");
    el.feedback.getBoundingClientRect();
    el.feedback.classList.add("est-visible");
    el.pied.hidden = true;
    window.setTimeout(function () {
      if (!detruit && etat === "feedback") {
        el.btnContinuer.focus({ preventScroll: true });
      }
    }, 60);
  }

  function resoudre(juste) {
    if (etat !== "attente" || detruit) {
      return;
    }
    etat = "feedback";
    const index = file[position];
    const exercice = exercices[index];
    const dejaRate = rates.has(index);
    if (instance && typeof instance.figer === "function") {
      try {
        instance.figer(juste);
      } catch (erreur) {
        void erreur;
      }
    }
    let detail = "";
    if (juste) {
      if (dejaRate) {
        reprises += 1;
      } else {
        bonnes += 1;
      }
      termines += 1;
      jouerSon(SONS.juste);
      onHumeur("content");
      particulesDepuis(el.zone, 14);
    } else {
      vies -= 1;
      jouerSon(SONS.faux);
      onHumeur("triste");
      secouer(el.zone);
      if (!dejaRate) {
        rates.add(index);
        if (!reprogrammes.has(index)) {
          reprogrammes.add(index);
          file.push(index);
        }
        detail = typeof exercice.explication === "string" && exercice.explication ? exercice.explication : t("engine.faux.detail");
      } else {
        termines += 1;
        detail = t("engine.faux.reprise");
      }
      if (vies <= 0) {
        vies = VIES_MAX;
        detail = detail ? detail + " " + t("engine.vies.reset") : t("engine.vies.reset");
      }
      majVies();
    }
    majProgres();
    montrerFeedback(juste, detail);
  }

  async function afficher() {
    const monJeton = jeton + 1;
    jeton = monJeton;
    nettoyerInstance();
    arreterAudio();
    cacherFeedback();
    etat = "chargement";
    const index = file[position];
    const exercice = exercices[index];
    exerciceCourant = exercice;
    el.zone.replaceChildren();
    el.consigne.textContent = typeof exercice.consigne === "string" ? exercice.consigne : "";
    el.btnConsigneAudio.setAttribute("aria-pressed", "false");
    el.btnConsigneAudio.classList.remove("est-en-lecture");
    definirPret(false);
    el.pied.hidden = true;
    let module;
    try {
      module = await MODULES[exercice.type]();
    } catch (erreur) {
      if (!detruit && monJeton === jeton) {
        detruit = true;
        onFin(null);
      }
      return;
    }
    if (detruit || monJeton !== jeton) {
      return;
    }
    const contexte = Object.freeze({
      donnees: exercice,
      zone: el.zone,
      t: t,
      creerElement: creerElement,
      entierBorne: entierBorne,
      cheminImage: cheminImage,
      lire: lire,
      jouerSon: jouerSon,
      signalerPret: function (valeur) {
        if (monJeton === jeton && etat === "attente") {
          definirPret(valeur);
        }
      },
      terminer: function (juste) {
        if (monJeton === jeton) {
          resoudre(juste === true);
        }
      }
    });
    etat = "attente";
    try {
      instance = module.creer(contexte);
    } catch (erreur) {
      instance = null;
      detruit = true;
      onFin(null);
      return;
    }
    if (!instance) {
      detruit = true;
      onFin(null);
      return;
    }
    rejouer(el.zone, "vue-entree");
    if (typeof instance.monter === "function") {
      window.requestAnimationFrame(function () {
        if (!detruit && monJeton === jeton && instance && typeof instance.monter === "function") {
          instance.monter();
        }
      });
    }
    if (instance.auto === true) {
      el.pied.hidden = true;
    } else {
      el.pied.hidden = false;
    }
    onHumeur("repos");
  }

  function terminerNiveau() {
    detruit = true;
    nettoyerInstance();
    arreterAudio();
    cacherFeedback();
    const etoiles = calculerEtoiles(bonnes, total);
    const xp = calculerXp({ bonnes: bonnes, reprises: reprises, etoiles: etoiles });
    jouerSon(SONS.fin);
    onFin({ etoiles: etoiles, xp: xp, bonnes: bonnes, total: total });
  }

  return {
    demarrer: function () {
      majVies();
      majProgres();
      afficher();
    },
    valider: function () {
      if (etat !== "attente" || !pret || !instance || typeof instance.verifier !== "function") {
        return;
      }
      let juste = false;
      try {
        juste = instance.verifier() === true;
      } catch (erreur) {
        juste = false;
      }
      resoudre(juste);
    },
    continuer: function () {
      if (etat !== "feedback" || detruit) {
        return;
      }
      position += 1;
      if (position >= file.length) {
        terminerNiveau();
        return;
      }
      afficher();
    },
    ecouterConsigne: function () {
      if (!exerciceCourant) {
        return;
      }
      const nom = typeof exerciceCourant.audio === "string" ? exerciceCourant.audio : "";
      const texte = typeof exerciceCourant.consigne === "string" ? exerciceCourant.consigne : "";
      jouer(nom, el.btnConsigneAudio, texte);
    },
    arreter: function () {
      detruit = true;
      jeton += 1;
      window.clearTimeout(minuterie);
      nettoyerInstance();
      arreterAudio();
      cacherFeedback();
      el.pied.hidden = true;
    }
  };
}
