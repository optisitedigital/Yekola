const ESPACE_SVG = "http://www.w3.org/2000/svg";
const SON_MOTIF = /^[a-z0-9_-]{1,40}$/;
const CHOIX_MIN = 2;
const CHOIX_MAX = 4;
const TEXTE_TUILE_MAX = 40;
const TEXTE_VOIX_MAX = 60;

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

function iconeAudio() {
  const svg = document.createElementNS(ESPACE_SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(ESPACE_SVG, "use");
  use.setAttribute("href", "#i-audio");
  svg.appendChild(use);
  return svg;
}

export function creer(ctx) {
  const donnees = ctx.donnees;
  if (typeof donnees.son !== "string" || !SON_MOTIF.test(donnees.son)) {
    throw new Error("ecoute.son");
  }
  const brut = Array.isArray(donnees.choix) ? donnees.choix : [];
  if (brut.length < CHOIX_MIN || brut.length > CHOIX_MAX) {
    throw new Error("ecoute.choix");
  }
  const bonne = ctx.entierBorne(donnees.reponse, 0, brut.length - 1, -1);
  if (bonne === -1) {
    throw new Error("ecoute.reponse");
  }
  const secours = typeof donnees.texte === "string" ? donnees.texte.slice(0, TEXTE_VOIX_MAX) : "";

  const choix = brut.map(function (element, rang) {
    if (!element || typeof element !== "object" || Array.isArray(element)) {
      throw new Error("ecoute.element");
    }
    const texte = typeof element.texte === "string" ? element.texte.slice(0, TEXTE_TUILE_MAX) : "";
    const image = typeof element.image === "string" ? ctx.cheminImage(element.image) : null;
    if (!texte && !image) {
      throw new Error("ecoute.vide");
    }
    return { rang: rang, texte: texte, image: image };
  });

  const ordre = donnees.melanger === false ? choix.slice() : melanger(choix);
  const tuiles = [];
  let fige = false;
  let choisi = -1;

  const boutonSon = ctx.creerElement("button", {
    classe: "btn btn-grand btn-audio tuile-entree",
    attrs: {
      type: "button",
      "aria-pressed": "false",
      "aria-label": ctx.t("ecoute.jouer") || "Écouter le son"
    }
  });
  boutonSon.appendChild(iconeAudio());
  boutonSon.appendChild(ctx.creerElement("span", { texte: ctx.t("ecoute.bouton") || "Écouter" }));

  const grille = ctx.creerElement("div", {
    classe: ordre.length === 3 ? "tuiles est-trois" : "tuiles",
    attrs: { role: "group", "aria-label": ctx.t("ecoute.groupe") || "Les réponses" }
  });

  ordre.forEach(function (element, position) {
    const etiquette = element.texte || ctx.t("ecoute.choix", { n: position + 1 }) || "Choix " + (position + 1);
    const tuile = ctx.creerElement("button", {
      classe: "tuile tuile-entree",
      attrs: {
        type: "button",
        "aria-label": etiquette
      }
    });
    tuile.style.setProperty("--i", String(position + 1));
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

  function auClicSon() {
    if (!fige) {
      ctx.lire(donnees.son, secours, boutonSon);
    }
  }

  function auClic(evenement) {
    if (fige) {
      return;
    }
    const cible = evenement.target instanceof Element ? evenement.target.closest(".tuile") : null;
    if (!cible || !grille.contains(cible)) {
      return;
    }
    const trouve = tuiles.find(function (tuile) {
      return tuile.element === cible;
    });
    if (!trouve) {
      return;
    }
    fige = true;
    choisi = trouve.rang;
    ctx.terminer(choisi === bonne);
  }

  boutonSon.addEventListener("click", auClicSon);
  grille.addEventListener("click", auClic);

  ctx.zone.appendChild(boutonSon);
  ctx.zone.appendChild(grille);

  return {
    auto: true,
    figer: function (juste) {
      fige = true;
      tuiles.forEach(function (tuile) {
        tuile.element.setAttribute("aria-disabled", "true");
        if (tuile.rang === choisi) {
          tuile.element.classList.add(juste ? "est-juste" : "est-faux");
          tuile.element.classList.add(juste ? "tuile-juste" : "tuile-faux");
        } else if (tuile.rang === bonne && !juste) {
          tuile.element.classList.add("est-juste");
        }
      });
    },
    detruire: function () {
      fige = true;
      boutonSon.removeEventListener("click", auClicSon);
      grille.removeEventListener("click", auClic);
    }
  };
}
