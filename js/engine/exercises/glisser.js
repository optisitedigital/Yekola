const ESPACE_SVG = "http://www.w3.org/2000/svg";
const MOT_MOTIF = /^[A-Za-zÀ-ÖØ-öø-ÿ]{2,8}$/;
const LETTRE_MOTIF = /^[A-Za-zÀ-ÖØ-öø-ÿ]$/;
const SON_MOTIF = /^[a-z0-9_-]{1,40}$/;
const DISTRACTEURS_MAX = 4;
const TUILES_MAX = 12;
const SEUIL_GLISSE_PX = 8;
const DELAI_CLIC_MS = 80;

function majuscule(texte) {
  return texte.toLocaleUpperCase("fr");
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
  if (typeof donnees.mot !== "string" || !MOT_MOTIF.test(donnees.mot)) {
    throw new Error("glisser.mot");
  }
  const lettres = Array.from(majuscule(donnees.mot));
  if (lettres.length !== donnees.mot.length) {
    throw new Error("glisser.longueur");
  }
  const brut = donnees.distracteurs === undefined ? [] : donnees.distracteurs;
  if (!Array.isArray(brut) || brut.length > DISTRACTEURS_MAX) {
    throw new Error("glisser.distracteurs");
  }
  const extras = brut.map(function (valeur) {
    if (typeof valeur !== "string" || !LETTRE_MOTIF.test(valeur)) {
      throw new Error("glisser.distracteur");
    }
    return majuscule(valeur);
  });
  if (lettres.length + extras.length > TUILES_MAX) {
    throw new Error("glisser.tuiles");
  }

  const motFinal = lettres.join("");
  const total = lettres.length;
  const image = typeof donnees.image === "string" ? ctx.cheminImage(donnees.image) : null;
  const son = typeof donnees.son === "string" && SON_MOTIF.test(donnees.son) ? donnees.son : "";

  let ordreTuiles = melanger(lettres.concat(extras));
  for (let essai = 0; essai < 10 && extras.length === 0 && ordreTuiles.join("") === motFinal; essai += 1) {
    ordreTuiles = melanger(ordreTuiles);
  }

  const contenu = [];
  for (let i = 0; i < total; i += 1) {
    contenu.push(-1);
  }
  const tuiles = [];
  const emplacements = [];
  let fige = false;
  let glisse = null;
  let survol = null;
  let supprimerClic = false;
  let minuterieClic = null;

  const haut = ctx.creerElement("div", { classe: "rangee centre" });
  if (image) {
    const img = ctx.creerElement("img", { attrs: { src: image, alt: "", width: 240, height: 240 } });
    img.addEventListener("error", function () {
      img.remove();
    });
    haut.appendChild(ctx.creerElement("div", { classe: "cible-image" }, [img]));
  }
  if (son || image) {
    const bouton = ctx.creerElement("button", {
      classe: "btn btn-icone btn-audio",
      attrs: {
        type: "button",
        "aria-pressed": "false",
        "aria-label": ctx.t("audio.ecouter") || "Écouter"
      }
    });
    bouton.appendChild(iconeAudio());
    bouton.addEventListener("click", function () {
      ctx.lire(son, motFinal.toLocaleLowerCase("fr"), bouton);
    });
    haut.appendChild(bouton);
  }

  const zoneEmplacements = ctx.creerElement("div", {
    classe: "emplacements",
    attrs: { role: "group", "aria-label": ctx.t("glisser.emplacements") || "Ton mot" }
  });
  for (let i = 0; i < total; i += 1) {
    const emplacement = ctx.creerElement("button", {
      classe: "emplacement tuile-entree",
      attrs: {
        type: "button",
        "aria-label": ctx.t("glisser.emplacement", { n: i + 1 }) || "Case " + (i + 1)
      }
    });
    emplacement.style.setProperty("--i", String(i));
    emplacements.push(emplacement);
    zoneEmplacements.appendChild(emplacement);
  }

  const zoneLettres = ctx.creerElement("div", {
    classe: "lettres-glisser",
    attrs: { role: "group", "aria-label": ctx.t("glisser.lettres") || "Les lettres" }
  });
  ordreTuiles.forEach(function (lettre, position) {
    const element = ctx.creerElement("button", {
      classe: "lettre-glisse tuile-entree",
      texte: lettre,
      attrs: { type: "button", "aria-label": lettre }
    });
    element.style.setProperty("--i", String(position + total));
    tuiles.push({ lettre: lettre, element: element });
    zoneLettres.appendChild(element);
  });

  function afficher() {
    emplacements.forEach(function (emplacement, rang) {
      const index = contenu[rang];
      const rempli = index !== -1;
      emplacement.textContent = rempli ? tuiles[index].lettre : "";
      emplacement.classList.toggle("est-rempli", rempli);
    });
    tuiles.forEach(function (tuile, rang) {
      const utilisee = contenu.indexOf(rang) !== -1;
      tuile.element.classList.toggle("est-utilisee", utilisee);
      tuile.element.setAttribute("aria-disabled", utilisee ? "true" : "false");
    });
    ctx.signalerPret(contenu.every(function (index) {
      return index !== -1;
    }));
  }

  function placer(rangTuile, rangEmplacement) {
    if (fige || contenu[rangEmplacement] !== -1 || contenu.indexOf(rangTuile) !== -1) {
      return false;
    }
    contenu[rangEmplacement] = rangTuile;
    ctx.jouerSon("compte");
    afficher();
    return true;
  }

  function placerPremierLibre(rangTuile) {
    const libre = contenu.indexOf(-1);
    if (libre !== -1) {
      placer(rangTuile, libre);
    }
  }

  function retirer(rangEmplacement) {
    if (fige || contenu[rangEmplacement] === -1) {
      return;
    }
    contenu[rangEmplacement] = -1;
    afficher();
  }

  function marquerSurvol(emplacement) {
    if (survol === emplacement) {
      return;
    }
    if (survol) {
      survol.classList.remove("est-survol");
    }
    survol = emplacement;
    if (survol) {
      survol.classList.add("est-survol");
    }
  }

  function emplacementSous(x, y) {
    const element = document.elementFromPoint(x, y);
    const cible = element instanceof Element ? element.closest(".emplacement") : null;
    return cible && emplacements.indexOf(cible) !== -1 ? cible : null;
  }

  function positionner(x, y) {
    if (!glisse || !glisse.fantome) {
      return;
    }
    glisse.fantome.style.setProperty("left", Math.round(x - glisse.decalX) + "px");
    glisse.fantome.style.setProperty("top", Math.round(y - glisse.decalY) + "px");
  }

  function demarrerGlisse(x, y) {
    const zone = glisse.element.getBoundingClientRect();
    glisse.decalX = x - zone.left;
    glisse.decalY = y - zone.top;
    const fantome = ctx.creerElement("div", {
      classe: "lettre-glisse est-en-glisse",
      texte: tuiles[glisse.rang].lettre,
      attrs: { "aria-hidden": "true" }
    });
    fantome.style.setProperty("width", Math.round(zone.width) + "px");
    fantome.style.setProperty("height", Math.round(zone.height) + "px");
    document.body.appendChild(fantome);
    glisse.fantome = fantome;
    glisse.actif = true;
    glisse.element.style.setProperty("opacity", "0.35");
    positionner(x, y);
  }

  function terminerGlisse() {
    if (!glisse) {
      return;
    }
    if (glisse.fantome) {
      glisse.fantome.remove();
    }
    glisse.element.style.removeProperty("opacity");
    try {
      glisse.element.releasePointerCapture(glisse.pointerId);
    } catch (erreur) {
      void erreur;
    }
    marquerSurvol(null);
    glisse = null;
  }

  function armerSuppressionClic() {
    supprimerClic = true;
    window.clearTimeout(minuterieClic);
    minuterieClic = window.setTimeout(function () {
      supprimerClic = false;
    }, DELAI_CLIC_MS);
  }

  function auAppui(evenement) {
    if (fige || glisse || (evenement.pointerType === "mouse" && evenement.button !== 0)) {
      return;
    }
    const cible = evenement.target instanceof Element ? evenement.target.closest(".lettre-glisse") : null;
    if (!cible) {
      return;
    }
    const rang = tuiles.findIndex(function (tuile) {
      return tuile.element === cible;
    });
    if (rang === -1 || contenu.indexOf(rang) !== -1) {
      return;
    }
    glisse = {
      rang: rang,
      element: cible,
      pointerId: evenement.pointerId,
      departX: evenement.clientX,
      departY: evenement.clientY,
      decalX: 0,
      decalY: 0,
      actif: false,
      fantome: null
    };
    try {
      cible.setPointerCapture(evenement.pointerId);
    } catch (erreur) {
      void erreur;
    }
  }

  function auMouvement(evenement) {
    if (!glisse || evenement.pointerId !== glisse.pointerId) {
      return;
    }
    if (!glisse.actif) {
      const dx = evenement.clientX - glisse.departX;
      const dy = evenement.clientY - glisse.departY;
      if (Math.hypot(dx, dy) < SEUIL_GLISSE_PX) {
        return;
      }
      demarrerGlisse(evenement.clientX, evenement.clientY);
    }
    positionner(evenement.clientX, evenement.clientY);
    marquerSurvol(emplacementSous(evenement.clientX, evenement.clientY));
  }

  function auRelache(evenement) {
    if (!glisse || evenement.pointerId !== glisse.pointerId) {
      return;
    }
    if (glisse.actif) {
      const emplacement = evenement.type === "pointerup" ? emplacementSous(evenement.clientX, evenement.clientY) : null;
      const rangTuile = glisse.rang;
      armerSuppressionClic();
      terminerGlisse();
      if (emplacement) {
        placer(rangTuile, emplacements.indexOf(emplacement));
      }
      return;
    }
    terminerGlisse();
  }

  function clicLettres(evenement) {
    if (supprimerClic) {
      return;
    }
    const cible = evenement.target instanceof Element ? evenement.target.closest(".lettre-glisse") : null;
    if (!cible) {
      return;
    }
    const rang = tuiles.findIndex(function (tuile) {
      return tuile.element === cible;
    });
    if (rang !== -1) {
      placerPremierLibre(rang);
    }
  }

  function clicEmplacements(evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest(".emplacement") : null;
    if (!cible) {
      return;
    }
    const rang = emplacements.indexOf(cible);
    if (rang !== -1) {
      retirer(rang);
    }
  }

  function auBlur() {
    terminerGlisse();
  }

  zoneLettres.addEventListener("pointerdown", auAppui);
  zoneLettres.addEventListener("pointermove", auMouvement);
  zoneLettres.addEventListener("pointerup", auRelache);
  zoneLettres.addEventListener("pointercancel", auRelache);
  zoneLettres.addEventListener("click", clicLettres);
  zoneEmplacements.addEventListener("click", clicEmplacements);
  window.addEventListener("blur", auBlur);

  if (haut.childElementCount > 0) {
    ctx.zone.appendChild(haut);
  }
  ctx.zone.appendChild(zoneEmplacements);
  ctx.zone.appendChild(zoneLettres);

  return {
    verifier: function () {
      return contenu.every(function (index) {
        return index !== -1;
      }) && contenu.map(function (index) {
        return tuiles[index].lettre;
      }).join("") === motFinal;
    },
    figer: function (juste) {
      fige = true;
      terminerGlisse();
      emplacements.forEach(function (emplacement, rang) {
        emplacement.setAttribute("aria-disabled", "true");
        emplacement.classList.add(juste ? "tuile-juste" : "tuile-faux");
        if (!juste) {
          emplacement.textContent = lettres[rang];
          emplacement.classList.add("est-rempli");
        }
      });
      tuiles.forEach(function (tuile) {
        tuile.element.setAttribute("aria-disabled", "true");
      });
    },
    detruire: function () {
      terminerGlisse();
      window.clearTimeout(minuterieClic);
      zoneLettres.removeEventListener("pointerdown", auAppui);
      zoneLettres.removeEventListener("pointermove", auMouvement);
      zoneLettres.removeEventListener("pointerup", auRelache);
      zoneLettres.removeEventListener("pointercancel", auRelache);
      zoneLettres.removeEventListener("click", clicLettres);
      zoneEmplacements.removeEventListener("click", clicEmplacements);
      window.removeEventListener("blur", auBlur);
    }
  };
}
