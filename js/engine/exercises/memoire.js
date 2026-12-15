const PAIRES_MIN = 2;
const PAIRES_MAX = 6;
const TEXTE_MAX = 12;
const ESSAIS_MAX = 30;
const DELAI_ERREUR_MS = 900;
const DELAI_FIN_MS = 700;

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

function lireFace(ctx, brut) {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) {
    throw new Error("memoire.face");
  }
  const texte = typeof brut.texte === "string" ? brut.texte.slice(0, TEXTE_MAX) : "";
  const image = typeof brut.image === "string" ? ctx.cheminImage(brut.image) : null;
  if (!texte && !image) {
    throw new Error("memoire.vide");
  }
  return { texte: texte, image: image };
}

export function creer(ctx) {
  const donnees = ctx.donnees;
  const brut = donnees.paires;
  if (!Array.isArray(brut) || brut.length < PAIRES_MIN || brut.length > PAIRES_MAX) {
    throw new Error("memoire.paires");
  }
  const essaisMax = donnees.essaisMax === undefined ? 0 : ctx.entierBorne(donnees.essaisMax, 1, ESSAIS_MAX, -1);
  if (essaisMax === -1) {
    throw new Error("memoire.essais");
  }

  const cartes = [];
  brut.forEach(function (paire, rang) {
    if (!paire || typeof paire !== "object" || Array.isArray(paire)) {
      throw new Error("memoire.paire");
    }
    const a = lireFace(ctx, paire.a);
    const b = paire.b === undefined ? a : lireFace(ctx, paire.b);
    cartes.push({ paire: rang, face: a });
    cartes.push({ paire: rang, face: b });
  });

  const ordre = melanger(cartes);
  const elements = [];
  const retournees = [];
  let trouvees = 0;
  let erreurs = 0;
  let verrou = false;
  let fige = false;
  let minuterie = null;

  const grille = ctx.creerElement("div", {
    classe: "grille-memoire",
    attrs: { role: "group", "aria-label": ctx.t("memoire.groupe") || "Les cartes" }
  });

  function etiquette(carte) {
    return carte.face.texte || ctx.t("memoire.image") || "Image";
  }

  ordre.forEach(function (carte, position) {
    const bouton = ctx.creerElement("button", {
      classe: "carte-memoire tuile-entree",
      attrs: {
        type: "button",
        "aria-pressed": "false",
        "aria-label": ctx.t("memoire.carte", { n: position + 1 }) || "Carte " + (position + 1)
      }
    });
    bouton.style.setProperty("--i", String(position));
    const interieur = ctx.creerElement("span", { classe: "carte-memoire-interieur" });
    const dos = ctx.creerElement("span", { classe: "carte-face carte-dos", attrs: { "aria-hidden": "true" } });
    const devant = ctx.creerElement("span", { classe: "carte-face carte-devant", attrs: { "aria-hidden": "true" } });
    if (carte.face.image) {
      const image = ctx.creerElement("img", { attrs: { src: carte.face.image, alt: "", width: 64, height: 64 } });
      image.addEventListener("error", function () {
        image.remove();
        if (!devant.textContent) {
          devant.textContent = String(carte.paire + 1);
        }
      });
      devant.appendChild(image);
    }
    if (carte.face.texte) {
      devant.appendChild(ctx.creerElement("span", { texte: carte.face.texte }));
    }
    interieur.appendChild(dos);
    interieur.appendChild(devant);
    bouton.appendChild(interieur);
    elements.push({ carte: carte, element: bouton, trouvee: false, ouverte: false });
    grille.appendChild(bouton);
  });

  function montrer(entree, ouverte) {
    entree.ouverte = ouverte;
    entree.element.classList.toggle("est-retournee", ouverte);
    entree.element.setAttribute("aria-pressed", String(ouverte));
    entree.element.setAttribute(
      "aria-label",
      ouverte ? etiquette(entree.carte) : ctx.t("memoire.carte", { n: elements.indexOf(entree) + 1 }) || "Carte " + (elements.indexOf(entree) + 1)
    );
  }

  function terminerPartie(juste) {
    window.clearTimeout(minuterie);
    minuterie = window.setTimeout(function () {
      if (!fige) {
        ctx.terminer(juste);
      }
    }, DELAI_FIN_MS);
  }

  function evaluerPaire() {
    const premiere = retournees[0];
    const seconde = retournees[1];
    verrou = true;
    if (premiere.carte.paire === seconde.carte.paire) {
      [premiere, seconde].forEach(function (entree) {
        entree.trouvee = true;
        entree.element.classList.add("est-trouvee");
        entree.element.setAttribute("aria-disabled", "true");
      });
      retournees.length = 0;
      trouvees += 1;
      ctx.jouerSon("compte");
      verrou = false;
      if (trouvees === brut.length) {
        terminerPartie(true);
      }
      return;
    }
    erreurs += 1;
    window.clearTimeout(minuterie);
    minuterie = window.setTimeout(function () {
      if (fige) {
        return;
      }
      montrer(premiere, false);
      montrer(seconde, false);
      retournees.length = 0;
      verrou = false;
      if (essaisMax > 0 && erreurs > essaisMax) {
        ctx.terminer(false);
      }
    }, DELAI_ERREUR_MS);
  }

  function retourner(entree) {
    if (fige || verrou || entree.trouvee || entree.ouverte || retournees.length >= 2) {
      return;
    }
    montrer(entree, true);
    retournees.push(entree);
    if (retournees.length === 2) {
      evaluerPaire();
    }
  }

  function auClic(evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest(".carte-memoire") : null;
    if (!cible || !grille.contains(cible)) {
      return;
    }
    const entree = elements.find(function (item) {
      return item.element === cible;
    });
    if (entree) {
      retourner(entree);
    }
  }

  grille.addEventListener("click", auClic);
  ctx.zone.appendChild(grille);

  return {
    auto: true,
    figer: function (juste) {
      fige = true;
      window.clearTimeout(minuterie);
      elements.forEach(function (entree) {
        entree.element.setAttribute("aria-disabled", "true");
        if (!juste) {
          montrer(entree, true);
        }
      });
    },
    detruire: function () {
      fige = true;
      window.clearTimeout(minuterie);
      grille.removeEventListener("click", auClic);
    }
  };
}
