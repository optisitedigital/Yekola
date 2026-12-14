const DENOMINATIONS = Object.freeze({
  fc: Object.freeze([50, 100, 200, 500, 1000, 5000, 10000, 20000]),
  usd: Object.freeze([1, 5, 10, 20, 50, 100])
});
const UNITES = Object.freeze({ fc: "FC", usd: "$" });
const MONTANT_MAX = 1000000;
const ELEMENTS_MAX = 8;
const CHOIX_MIN = 2;
const CHOIX_MAX = 4;
const LONGUEUR_COURTE = 6;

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

function formater(montant, devise) {
  const nombre = String(montant).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
  return nombre + "\u00a0" + UNITES[devise];
}

function lireDevise(donnees) {
  const brute = donnees.devise === undefined ? "fc" : donnees.devise;
  if (typeof brute !== "string" || !Object.prototype.hasOwnProperty.call(DENOMINATIONS, brute)) {
    throw new Error("monnaie.devise");
  }
  return brute;
}

function lireElements(ctx, brut, devise) {
  if (!Array.isArray(brut) || brut.length < 1 || brut.length > ELEMENTS_MAX) {
    throw new Error("monnaie.elements");
  }
  return brut.map(function (valeur) {
    const n = ctx.entierBorne(valeur, 1, MONTANT_MAX, -1);
    if (n === -1 || DENOMINATIONS[devise].indexOf(n) === -1) {
      throw new Error("monnaie.valeur");
    }
    return n;
  });
}

function genererChoix(reponse, pas) {
  const valeurs = [reponse];
  const candidats = [pas, -pas, 2 * pas, -2 * pas, 3 * pas, -3 * pas];
  candidats.forEach(function (decalage) {
    const v = reponse + decalage;
    if (valeurs.length < 3 && v > 0 && v <= MONTANT_MAX && valeurs.indexOf(v) === -1) {
      valeurs.push(v);
    }
  });
  let rang = 4;
  while (valeurs.length < 3) {
    const v = reponse + rang * pas;
    if (valeurs.indexOf(v) === -1 && v <= MONTANT_MAX) {
      valeurs.push(v);
    }
    rang += 1;
    if (rang > 50) {
      break;
    }
  }
  return valeurs;
}

function lireChoix(ctx, brut, reponse, pas) {
  if (brut === undefined) {
    return genererChoix(reponse, pas);
  }
  if (!Array.isArray(brut) || brut.length < CHOIX_MIN || brut.length > CHOIX_MAX) {
    throw new Error("monnaie.choix");
  }
  const valeurs = brut.map(function (valeur) {
    const n = ctx.entierBorne(valeur, 0, MONTANT_MAX, -1);
    if (n === -1) {
      throw new Error("monnaie.choix.valeur");
    }
    return n;
  });
  if (new Set(valeurs).size !== valeurs.length || valeurs.indexOf(reponse) === -1) {
    throw new Error("monnaie.choix.reponse");
  }
  return valeurs;
}

export function creer(ctx) {
  const donnees = ctx.donnees;
  const mode = donnees.mode === "rendu" ? "rendu" : "total";
  const devise = lireDevise(donnees);
  const unite = DENOMINATIONS[devise][0];

  let reponse = 0;
  let pas = unite;
  let boite = null;

  if (mode === "total") {
    const elements = lireElements(ctx, donnees.elements, devise);
    reponse = elements.reduce(function (somme, valeur) {
      return somme + valeur;
    }, 0);
    if (reponse > MONTANT_MAX) {
      throw new Error("monnaie.total");
    }
    pas = Math.min.apply(null, elements);
    boite = ctx.creerElement("div", {
      classe: "monnaie",
      attrs: { role: "group", "aria-label": ctx.t("monnaie.groupe") || "L'argent à compter" }
    });
    elements.forEach(function (valeur, position) {
      const billet = ctx.creerElement("div", { classe: "billet tuile-entree", texte: formater(valeur, devise) });
      billet.style.setProperty("--i", String(position));
      boite.appendChild(billet);
    });
  } else {
    const prix = ctx.entierBorne(donnees.prix, 1, MONTANT_MAX, -1);
    const paye = ctx.entierBorne(donnees.paye, 1, MONTANT_MAX, -1);
    if (prix === -1 || paye === -1 || paye <= prix || prix % unite !== 0 || paye % unite !== 0) {
      throw new Error("monnaie.rendu");
    }
    reponse = paye - prix;
    boite = ctx.creerElement("div", {
      classe: "monnaie",
      attrs: { role: "group", "aria-label": ctx.t("monnaie.groupe.rendu") || "Le prix et l'argent donné" }
    });
    [
      { cle: "monnaie.prix", secours: "Prix", valeur: prix },
      { cle: "monnaie.paye", secours: "Tu donnes", valeur: paye }
    ].forEach(function (ligne, position) {
      const colonne = ctx.creerElement("div", { classe: "pile centre tuile-entree" }, [
        ctx.creerElement("p", { classe: "texte-petit", texte: ctx.t(ligne.cle) || ligne.secours }),
        ctx.creerElement("div", { classe: "billet", texte: formater(ligne.valeur, devise) })
      ]);
      colonne.style.setProperty("--i", String(position));
      boite.appendChild(colonne);
    });
  }

  const valeurs = lireChoix(ctx, donnees.choix, reponse, pas);
  const ordre = donnees.melanger === false ? valeurs.slice() : melanger(valeurs);
  const textes = ordre.map(function (valeur) {
    return formater(valeur, devise);
  });
  const courts = textes.every(function (texte) {
    return texte.length <= LONGUEUR_COURTE;
  });

  const grille = ctx.creerElement("div", {
    classe: ordre.length === 3 && courts ? "tuiles est-trois" : "tuiles",
    attrs: { role: "group", "aria-label": ctx.t("monnaie.reponses") || "Choisis le bon montant" }
  });

  const tuiles = [];
  let choisi = -1;
  let fige = false;

  ordre.forEach(function (valeur, position) {
    const tuile = ctx.creerElement("button", {
      classe: "tuile tuile-entree",
      texte: textes[position],
      attrs: { type: "button", "aria-pressed": "false" }
    });
    tuile.style.setProperty("--i", String(position + 2));
    tuiles.push({ valeur: valeur, element: tuile });
    grille.appendChild(tuile);
  });

  function selectionner(valeur) {
    if (fige) {
      return;
    }
    choisi = valeur;
    tuiles.forEach(function (tuile) {
      const actif = tuile.valeur === valeur;
      tuile.element.classList.toggle("est-choisie", actif);
      tuile.element.setAttribute("aria-pressed", String(actif));
    });
    ctx.signalerPret(true);
  }

  function auClic(evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest(".tuile") : null;
    if (!cible) {
      return;
    }
    const trouve = tuiles.find(function (tuile) {
      return tuile.element === cible;
    });
    if (trouve) {
      selectionner(trouve.valeur);
    }
  }

  grille.addEventListener("click", auClic);
  ctx.zone.appendChild(boite);
  ctx.zone.appendChild(grille);

  return {
    verifier: function () {
      return choisi === reponse;
    },
    figer: function (juste) {
      fige = true;
      tuiles.forEach(function (tuile) {
        tuile.element.setAttribute("aria-disabled", "true");
        tuile.element.classList.remove("est-choisie");
        if (tuile.valeur === choisi) {
          tuile.element.classList.add(juste ? "est-juste" : "est-faux");
          tuile.element.classList.add(juste ? "tuile-juste" : "tuile-faux");
        } else if (tuile.valeur === reponse && !juste) {
          tuile.element.classList.add("est-juste");
        }
      });
    },
    detruire: function () {
      grille.removeEventListener("click", auClic);
    }
  };
}
