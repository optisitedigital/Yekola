const POINTS_MIN = 3;
const POINTS_MAX = 5;
const VALEUR_MAX = 100;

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

function distracteurs(cible, valeurs) {
  const trouves = [];
  for (let k = 1; k <= VALEUR_MAX && trouves.length < 2; k += 1) {
    [cible + k, cible - k].forEach(function (v) {
      if (trouves.length < 2 && v >= 0 && v <= VALEUR_MAX && v !== cible && valeurs.indexOf(v) === -1 && trouves.indexOf(v) === -1) {
        trouves.push(v);
      }
    });
  }
  return trouves;
}

export function creer(ctx) {
  const donnees = ctx.donnees;
  const mode = donnees.mode === "manquant" ? "manquant" : "placer";
  const debut = ctx.entierBorne(donnees.debut, 0, VALEUR_MAX, -1);
  const pas = ctx.entierBorne(donnees.pas, 1, 50, 1);
  const points = ctx.entierBorne(donnees.points, POINTS_MIN, POINTS_MAX, POINTS_MAX);
  const cible = ctx.entierBorne(donnees.cible, 0, VALEUR_MAX, -1);
  if (debut === -1 || cible === -1) {
    throw new Error("droite.valeurs");
  }
  const valeurs = [];
  for (let i = 0; i < points; i += 1) {
    valeurs.push(debut + i * pas);
  }
  if (valeurs[valeurs.length - 1] > VALEUR_MAX || valeurs.indexOf(cible) === -1) {
    throw new Error("droite.cible");
  }

  const reperes = [];
  const tuiles = [];
  let choisi = -1;
  let fige = false;
  let trou = null;

  const ligne = ctx.creerElement("div", {
    classe: "droite",
    attrs: { role: "group", "aria-label": ctx.t("droite.groupe") || "La droite des nombres" }
  });
  const rangee = ctx.creerElement("div", { classe: "droite-reperes" });
  ligne.appendChild(rangee);

  if (mode === "placer") {
    ctx.zone.appendChild(ctx.creerElement("div", { classe: "cible-grande", texte: String(cible) }));
    valeurs.forEach(function (valeur, position) {
      const repere = ctx.creerElement("button", {
        classe: "repere tuile-entree",
        texte: String(valeur),
        attrs: {
          type: "button",
          "aria-pressed": "false",
          "aria-label": ctx.t("droite.repere", { n: valeur }) || "Nombre " + valeur
        }
      });
      repere.style.setProperty("--i", String(position));
      reperes.push({ valeur: valeur, element: repere });
      rangee.appendChild(repere);
    });
    ctx.zone.appendChild(ligne);
  } else {
    valeurs.forEach(function (valeur, position) {
      const manquant = valeur === cible;
      const repere = ctx.creerElement("div", {
        classe: "repere tuile-entree",
        texte: manquant ? "?" : String(valeur),
        attrs: manquant ? { role: "status", "aria-label": ctx.t("droite.trou") || "Nombre manquant" } : {}
      });
      repere.style.setProperty("--i", String(position));
      if (manquant) {
        trou = repere;
      }
      rangee.appendChild(repere);
    });
    ctx.zone.appendChild(ligne);
    const choix = melanger([cible].concat(distracteurs(cible, valeurs)));
    const grille = ctx.creerElement("div", {
      classe: choix.length === 3 ? "tuiles est-trois" : "tuiles",
      attrs: { role: "group", "aria-label": ctx.t("droite.reponses") || "Quel est le nombre manquant ?" }
    });
    choix.forEach(function (valeur, position) {
      const tuile = ctx.creerElement("button", {
        classe: "tuile tuile-entree",
        texte: String(valeur),
        attrs: { type: "button", "aria-pressed": "false" }
      });
      tuile.style.setProperty("--i", String(position));
      tuiles.push({ valeur: valeur, element: tuile });
      grille.appendChild(tuile);
    });
    ctx.zone.appendChild(grille);
    grille.addEventListener("click", clicTuiles);
    var grilleRef = grille;
  }

  function selectionner(valeur) {
    if (fige) {
      return;
    }
    choisi = valeur;
    reperes.forEach(function (repere) {
      const actif = repere.valeur === valeur;
      repere.element.classList.toggle("est-choisi", actif);
      repere.element.setAttribute("aria-pressed", String(actif));
    });
    tuiles.forEach(function (tuile) {
      const actif = tuile.valeur === valeur;
      tuile.element.classList.toggle("est-choisie", actif);
      tuile.element.setAttribute("aria-pressed", String(actif));
    });
    if (trou) {
      trou.textContent = String(valeur);
    }
    ctx.signalerPret(true);
  }

  function clicReperes(evenement) {
    const cibleClic = evenement.target instanceof Element ? evenement.target.closest(".repere") : null;
    if (!cibleClic) {
      return;
    }
    const trouve = reperes.find(function (repere) {
      return repere.element === cibleClic;
    });
    if (trouve) {
      selectionner(trouve.valeur);
    }
  }

  function clicTuiles(evenement) {
    const cibleClic = evenement.target instanceof Element ? evenement.target.closest(".tuile") : null;
    if (!cibleClic) {
      return;
    }
    const trouve = tuiles.find(function (tuile) {
      return tuile.element === cibleClic;
    });
    if (trouve) {
      selectionner(trouve.valeur);
    }
  }

  if (mode === "placer") {
    rangee.addEventListener("click", clicReperes);
  }

  return {
    verifier: function () {
      return choisi === cible;
    },
    figer: function (juste) {
      fige = true;
      reperes.forEach(function (repere) {
        repere.element.setAttribute("aria-disabled", "true");
        if (repere.valeur === choisi) {
          repere.element.classList.add(juste ? "tuile-juste" : "tuile-faux");
        } else if (repere.valeur === cible && !juste) {
          repere.element.classList.add("pulsation");
        }
      });
      tuiles.forEach(function (tuile) {
        tuile.element.setAttribute("aria-disabled", "true");
        tuile.element.classList.remove("est-choisie");
        if (tuile.valeur === choisi) {
          tuile.element.classList.add(juste ? "est-juste" : "est-faux");
          tuile.element.classList.add(juste ? "tuile-juste" : "tuile-faux");
        } else if (tuile.valeur === cible && !juste) {
          tuile.element.classList.add("est-juste");
        }
      });
      if (trou && !juste) {
        trou.textContent = String(cible);
      }
    },
    detruire: function () {
      rangee.removeEventListener("click", clicReperes);
      if (typeof grilleRef !== "undefined") {
        grilleRef.removeEventListener("click", clicTuiles);
      }
    }
  };
}
