const ESPACE_SVG = "http://www.w3.org/2000/svg";
const NOMBRE_MAX = 20;
const CHOIX_MIN = 2;
const CHOIX_MAX = 4;
const VALEUR_MAX = 99;

function icone(id, plein) {
  const svg = document.createElementNS(ESPACE_SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  if (plein) {
    svg.setAttribute("fill", "#ff0000");
    svg.setAttribute("stroke", "#111111");
    svg.setAttribute("stroke-width", "1.5");
    svg.setAttribute("stroke-linejoin", "round");
  }
  const use = document.createElementNS(ESPACE_SVG, "use");
  use.setAttribute("href", "#" + id);
  svg.appendChild(use);
  return svg;
}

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

function genererChoix(nombre) {
  const valeurs = [nombre];
  const decalages = melanger([-3, -2, -1, 1, 2, 3]);
  decalages.forEach(function (decalage) {
    const v = nombre + decalage;
    if (valeurs.length < 3 && v >= 1 && v <= NOMBRE_MAX + 3 && valeurs.indexOf(v) === -1) {
      valeurs.push(v);
    }
  });
  let suite = nombre + 4;
  while (valeurs.length < 3) {
    valeurs.push(suite);
    suite += 1;
  }
  return valeurs;
}

function lireChoix(ctx, brut, nombre) {
  if (!Array.isArray(brut)) {
    return genererChoix(nombre);
  }
  if (brut.length < CHOIX_MIN || brut.length > CHOIX_MAX) {
    throw new Error("compter.choix");
  }
  const valeurs = brut.map(function (valeur) {
    const n = ctx.entierBorne(valeur, 0, VALEUR_MAX, -1);
    if (n === -1) {
      throw new Error("compter.valeur");
    }
    return n;
  });
  if (new Set(valeurs).size !== valeurs.length || valeurs.indexOf(nombre) === -1) {
    throw new Error("compter.reponse");
  }
  return valeurs;
}

export function creer(ctx) {
  const donnees = ctx.donnees;
  const nombre = ctx.entierBorne(donnees.nombre, 1, NOMBRE_MAX, 0);
  if (nombre === 0) {
    throw new Error("compter.nombre");
  }
  const valeurs = lireChoix(ctx, donnees.choix, nombre);
  const ordre = donnees.melanger === false ? valeurs.slice() : melanger(valeurs);
  const imageObjet = typeof donnees.objet === "string" ? ctx.cheminImage(donnees.objet) : null;

  const objets = [];
  const tuiles = [];
  let compte = 0;
  let choisi = -1;
  let fige = false;

  const total = ctx.creerElement("p", {
    classe: "total-monnaie",
    texte: ctx.t("compter.debut") || "Touche chaque objet pour le compter.",
    attrs: { role: "status", "aria-live": "polite" }
  });

  const boite = ctx.creerElement("div", {
    classe: "objets-compter",
    attrs: { role: "group", "aria-label": ctx.t("compter.groupe") || "Les objets à compter" }
  });

  for (let i = 0; i < nombre; i += 1) {
    const objet = ctx.creerElement("button", {
      classe: "objet-compter tuile-entree",
      attrs: {
        type: "button",
        "aria-pressed": "false",
        "aria-label": ctx.t("compter.objet", { n: i + 1 }) || "Objet " + (i + 1)
      }
    });
    objet.style.setProperty("--i", String(i));
    if (imageObjet) {
      const image = ctx.creerElement("img", { attrs: { src: imageObjet, alt: "", width: 56, height: 56 } });
      image.addEventListener("error", function () {
        image.replaceWith(icone("i-etoile", true));
      });
      objet.appendChild(image);
    } else {
      objet.appendChild(icone("i-etoile", true));
    }
    objets.push(objet);
    boite.appendChild(objet);
  }

  const grille = ctx.creerElement("div", {
    classe: ordre.length === 3 ? "tuiles est-trois" : "tuiles",
    attrs: { role: "group", "aria-label": ctx.t("compter.reponses") || "Combien y en a-t-il ?" }
  });

  ordre.forEach(function (valeur, position) {
    const tuile = ctx.creerElement("button", {
      classe: "tuile tuile-entree",
      texte: String(valeur),
      attrs: { type: "button", "aria-pressed": "false" }
    });
    tuile.style.setProperty("--i", String(position));
    tuiles.push({ valeur: valeur, element: tuile });
    grille.appendChild(tuile);
  });

  function compterObjet(objet) {
    if (fige || objet.classList.contains("est-compte")) {
      return;
    }
    compte += 1;
    objet.classList.add("est-compte");
    objet.setAttribute("data-rang", String(compte));
    objet.setAttribute("aria-pressed", "true");
    total.textContent = ctx.t("compter.total", { n: compte }) || "Tu as compté : " + compte;
    ctx.jouerSon("compte");
  }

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

  function clicObjets(evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest(".objet-compter") : null;
    if (cible && objets.indexOf(cible) !== -1) {
      compterObjet(cible);
    }
  }

  function clicTuiles(evenement) {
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

  boite.addEventListener("click", clicObjets);
  grille.addEventListener("click", clicTuiles);

  ctx.zone.appendChild(boite);
  ctx.zone.appendChild(total);
  ctx.zone.appendChild(grille);

  return {
    verifier: function () {
      return choisi === nombre;
    },
    figer: function (juste) {
      fige = true;
      tuiles.forEach(function (tuile) {
        tuile.element.setAttribute("aria-disabled", "true");
        tuile.element.classList.remove("est-choisie");
        if (tuile.valeur === choisi) {
          tuile.element.classList.add(juste ? "est-juste" : "est-faux");
          tuile.element.classList.add(juste ? "tuile-juste" : "tuile-faux");
        } else if (tuile.valeur === nombre && !juste) {
          tuile.element.classList.add("est-juste");
        }
      });
    },
    detruire: function () {
      boite.removeEventListener("click", clicObjets);
      grille.removeEventListener("click", clicTuiles);
    }
  };
}
