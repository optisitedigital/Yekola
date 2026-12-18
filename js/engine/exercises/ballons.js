const BALLONS_MIN = 3;
const BALLONS_MAX = 10;
const CIBLES_MAX = 4;
const TEXTE_MAX = 12;
const DUREE_MIN_MS = 8000;
const DUREE_PAS_MS = 600;
const DELAI_PAS_MS = 650;
const DELAI_FIN_MS = 500;
const LARGEUR_BALLON = 84;

function melanger(liste) {
  const copie = liste.slice();
  for (let i = copie.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copie[i];
    copie[i] = copie[j];
    copie[j] = temp;
  }
  return copie;
}

function lireListe(valeur, min, max, erreur) {
  if (!Array.isArray(valeur) || valeur.length < min || valeur.length > max) {
    throw new Error(erreur);
  }
  return valeur.map(function (element) {
    if (typeof element !== "string") {
      throw new Error(erreur);
    }
    const texte = element.slice(0, TEXTE_MAX);
    if (!texte) {
      throw new Error(erreur);
    }
    return texte;
  });
}

export function creer(ctx) {
  const donnees = ctx.donnees;
  const cibles = lireListe(donnees.cibles, 1, CIBLES_MAX, "ballons.cibles");
  const textes = lireListe(donnees.ballons, BALLONS_MIN, BALLONS_MAX, "ballons.liste");
  const aTrouver = textes.filter(function (texte) {
    return cibles.indexOf(texte) !== -1;
  }).length;
  if (aTrouver === 0) {
    throw new Error("ballons.aucune");
  }
  const statique = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const terrain = ctx.creerElement("div", { classe: "terrain-ballons", attrs: { role: "group", "aria-label": ctx.t("ballons.groupe") || "Les ballons" } });
  const ordre = melanger(textes);
  const entrees = [];
  let eclates = 0;
  let termines = 0;
  let fige = false;
  let minuterie = null;

  ordre.forEach(function (texte, rang) {
    const estCible = cibles.indexOf(texte) !== -1;
    const bouton = ctx.creerElement("button", {
      classe: statique ? "ballon" : "ballon ballon-monte",
      texte: texte,
      attrs: { type: "button" }
    });
    const centre = ordre.length > 1 ? 14 + (rang / (ordre.length - 1)) * 72 : 50;
    bouton.style.setProperty("left", "calc(" + centre.toFixed(2) + "% - " + LARGEUR_BALLON / 2 + "px)");
    if (statique) {
      bouton.style.setProperty("bottom", String(20 + (rang % 3) * 110) + "px");
    } else {
      const rangDelai = (rang * 5) % ordre.length;
      bouton.style.setProperty("--duree", String(DUREE_MIN_MS + (rang % 4) * DUREE_PAS_MS) + "ms");
      bouton.style.setProperty("--delai", String(rangDelai * DELAI_PAS_MS) + "ms");
      bouton.style.setProperty("--derive", String(((rang % 3) - 1) * 24) + "px");
    }
    entrees.push({ element: bouton, estCible: estCible, eclate: false, fini: false });
    terrain.appendChild(bouton);
  });

  function fin(juste) {
    if (fige) {
      return;
    }
    window.clearTimeout(minuterie);
    minuterie = window.setTimeout(function () {
      if (!fige) {
        ctx.terminer(juste);
      }
    }, DELAI_FIN_MS);
  }

  function auClic(evenement) {
    if (fige) {
      return;
    }
    const cible = evenement.target instanceof Element ? evenement.target.closest(".ballon") : null;
    if (!cible || !terrain.contains(cible)) {
      return;
    }
    const entree = entrees.find(function (e) {
      return e.element === cible;
    });
    if (!entree || entree.eclate) {
      return;
    }
    entree.eclate = true;
    entree.element.classList.remove("ballon-monte");
    entree.element.classList.add("ballon-eclate");
    entree.element.setAttribute("aria-disabled", "true");
    if (entree.estCible) {
      eclates += 1;
      ctx.jouerSon("compte");
      if (eclates === aTrouver) {
        fin(true);
      }
    } else {
      entree.element.classList.add("est-faux");
      fin(false);
    }
  }

  function auFinAnimation(evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest(".ballon") : null;
    if (!cible || evenement.animationName === "ballon-eclate") {
      return;
    }
    const entree = entrees.find(function (e) {
      return e.element === cible;
    });
    if (!entree || entree.fini || entree.eclate) {
      return;
    }
    entree.fini = true;
    termines += 1;
    if (entree.estCible && eclates < aTrouver) {
      fin(false);
    }
  }

  terrain.addEventListener("click", auClic);
  terrain.addEventListener("animationend", auFinAnimation);
  ctx.zone.appendChild(terrain);

  return {
    auto: true,
    figer: function (juste) {
      fige = true;
      window.clearTimeout(minuterie);
      entrees.forEach(function (entree) {
        entree.element.setAttribute("aria-disabled", "true");
        entree.element.style.setProperty("animation-play-state", "paused");
        if (!juste && entree.estCible && !entree.eclate) {
          entree.element.classList.add("est-juste");
        }
      });
    },
    detruire: function () {
      fige = true;
      window.clearTimeout(minuterie);
      terrain.removeEventListener("click", auClic);
      terrain.removeEventListener("animationend", auFinAnimation);
    }
  };
}
