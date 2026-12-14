const CHOIX_MIN = 2;
const CHOIX_MAX = 4;
const ESPACE_SVG = "http://www.w3.org/2000/svg";
const ICONE_MOTIF = /^i-[a-z]{2,20}$/;
const TEXTE_TUILE_MAX = 40;
const TEXTE_CIBLE_MAX = 60;

function icone(id) {
  if (!ICONE_MOTIF.test(id)) {
    return null;
  }
  const svg = document.createElementNS(ESPACE_SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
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

function texteSur(valeur, max) {
  return typeof valeur === "string" ? valeur.slice(0, max) : "";
}

export function creer(ctx) {
  const donnees = ctx.donnees;
  const brut = Array.isArray(donnees.choix) ? donnees.choix : [];
  if (brut.length < CHOIX_MIN || brut.length > CHOIX_MAX) {
    throw new Error("qcm.choix");
  }
  const bonne = ctx.entierBorne(donnees.reponse, 0, brut.length - 1, -1);
  if (bonne === -1) {
    throw new Error("qcm.reponse");
  }

  const choix = brut.map(function (element, rang) {
    if (!element || typeof element !== "object" || Array.isArray(element)) {
      throw new Error("qcm.element");
    }
    const texte = texteSur(element.texte, TEXTE_TUILE_MAX);
    const image = typeof element.image === "string" ? ctx.cheminImage(element.image) : null;
    if (!texte && !image) {
      throw new Error("qcm.vide");
    }
    return { rang: rang, texte: texte, image: image };
  });

  const ordre = donnees.melanger === false ? choix.slice() : melanger(choix);
  const tuiles = [];
  let choisi = -1;
  let fige = false;

  const cible = donnees.cible && typeof donnees.cible === "object" && !Array.isArray(donnees.cible) ? donnees.cible : null;
  let blocCible = null;
  if (cible) {
    const texteCible = texteSur(cible.texte, TEXTE_CIBLE_MAX);
    const imageCible = typeof cible.image === "string" ? ctx.cheminImage(cible.image) : null;
    const sonCible = typeof cible.son === "string" ? cible.son : "";
    blocCible = ctx.creerElement("div", { classe: "rangee centre" });
    if (imageCible) {
      const image = ctx.creerElement("img", { attrs: { src: imageCible, alt: "", width: 240, height: 240 } });
      image.addEventListener("error", function () {
        image.remove();
      });
      blocCible.appendChild(ctx.creerElement("div", { classe: "cible-image" }, [image]));
    }
    if (texteCible) {
      blocCible.appendChild(ctx.creerElement("div", { classe: "cible-grande", texte: texteCible }));
    }
    if (sonCible) {
      const bouton = ctx.creerElement("button", {
        classe: "btn btn-icone btn-audio",
        attrs: {
          type: "button",
          "aria-pressed": "false",
          "aria-label": ctx.t("audio.ecouter") || "Écouter"
        }
      });
      const pictogramme = icone("i-audio");
      if (pictogramme) {
        bouton.appendChild(pictogramme);
      }
      bouton.addEventListener("click", function () {
        ctx.lire(sonCible, texteCible, bouton);
      });
      blocCible.appendChild(bouton);
    }
    if (blocCible.childElementCount === 0) {
      blocCible = null;
    }
  }

  const grille = ctx.creerElement("div", {
    classe: choix.length === 3 ? "tuiles est-trois" : "tuiles",
    attrs: {
      role: "group",
      "aria-label": ctx.t("qcm.groupe") || "Les réponses"
    }
  });

  ordre.forEach(function (element, position) {
    const etiquette = element.texte || (ctx.t("qcm.choix", { n: position + 1 }) || "Choix " + (position + 1));
    const tuile = ctx.creerElement("button", {
      classe: "tuile tuile-entree",
      attrs: {
        type: "button",
        "aria-pressed": "false",
        "aria-label": etiquette,
        "data-rang": String(element.rang)
      }
    });
    tuile.style.setProperty("--i", String(position));
    if (element.image) {
      const image = ctx.creerElement("img", { attrs: { src: element.image, alt: "", width: 64, height: 64 } });
      image.addEventListener("error", function () {
        image.remove();
        if (!tuile.textContent) {
          tuile.textContent = String(position + 1);
        }
      });
      tuile.appendChild(image);
    }
    if (element.texte) {
      tuile.appendChild(ctx.creerElement("span", { texte: element.texte }));
    }
    tuiles.push({ rang: element.rang, element: tuile });
    grille.appendChild(tuile);
  });

  function selectionner(rang) {
    if (fige) {
      return;
    }
    choisi = rang;
    tuiles.forEach(function (tuile) {
      const actif = tuile.rang === rang;
      tuile.element.classList.toggle("est-choisie", actif);
      tuile.element.setAttribute("aria-pressed", String(actif));
    });
    ctx.signalerPret(true);
  }

  function auClic(evenement) {
    const cibleClic = evenement.target instanceof Element ? evenement.target.closest(".tuile") : null;
    if (!cibleClic || !grille.contains(cibleClic)) {
      return;
    }
    const trouve = tuiles.find(function (tuile) {
      return tuile.element === cibleClic;
    });
    if (trouve) {
      selectionner(trouve.rang);
    }
  }

  grille.addEventListener("click", auClic);

  if (blocCible) {
    ctx.zone.appendChild(blocCible);
  }
  ctx.zone.appendChild(grille);

  return {
    verifier: function () {
      return choisi === bonne;
    },
    figer: function (juste) {
      fige = true;
      tuiles.forEach(function (tuile) {
        tuile.element.setAttribute("aria-disabled", "true");
        tuile.element.classList.remove("est-choisie");
        if (tuile.rang === choisi) {
          tuile.element.classList.add(juste ? "est-juste" : "est-faux");
          tuile.element.classList.add(juste ? "tuile-juste" : "tuile-faux");
        } else if (tuile.rang === bonne && !juste) {
          tuile.element.classList.add("est-juste");
        }
      });
    },
    detruire: function () {
      grille.removeEventListener("click", auClic);
    }
  };
}
