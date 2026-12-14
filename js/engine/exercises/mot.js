const ESPACE_SVG = "http://www.w3.org/2000/svg";
const MOT_MOTIF = /^[A-Za-zÀ-ÖØ-öø-ÿ]{2,8}$/;
const LETTRE_MOTIF = /^[A-Za-zÀ-ÖØ-öø-ÿ]$/;
const DISTRACTEURS_MAX = 4;
const TUILES_MAX = 12;
const SON_MOTIF = /^[a-z0-9_-]{1,40}$/;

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
    throw new Error("mot.mot");
  }
  const lettres = Array.from(majuscule(donnees.mot));
  if (lettres.length !== donnees.mot.length) {
    throw new Error("mot.longueur");
  }
  const brut = donnees.distracteurs === undefined ? [] : donnees.distracteurs;
  if (!Array.isArray(brut) || brut.length > DISTRACTEURS_MAX) {
    throw new Error("mot.distracteurs");
  }
  const extras = brut.map(function (valeur) {
    if (typeof valeur !== "string" || !LETTRE_MOTIF.test(valeur)) {
      throw new Error("mot.distracteur");
    }
    return majuscule(valeur);
  });
  if (lettres.length + extras.length > TUILES_MAX) {
    throw new Error("mot.tuiles");
  }

  const motFinal = lettres.join("");
  const total = lettres.length;
  const image = typeof donnees.image === "string" ? ctx.cheminImage(donnees.image) : null;
  const son = typeof donnees.son === "string" && SON_MOTIF.test(donnees.son) ? donnees.son : "";

  let ordreTuiles = melanger(lettres.concat(extras));
  for (let essai = 0; essai < 10 && extras.length === 0 && ordreTuiles.join("") === motFinal; essai += 1) {
    ordreTuiles = melanger(ordreTuiles);
  }

  const placees = [];
  const tuiles = [];
  const emplacements = [];
  let fige = false;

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
    attrs: { role: "group", "aria-label": ctx.t("mot.emplacements") || "Ton mot" }
  });
  for (let i = 0; i < total; i += 1) {
    const emplacement = ctx.creerElement("button", {
      classe: "emplacement tuile-entree",
      attrs: {
        type: "button",
        "aria-label": ctx.t("mot.emplacement", { n: i + 1 }) || "Case " + (i + 1)
      }
    });
    emplacement.style.setProperty("--i", String(i));
    emplacements.push(emplacement);
    zoneEmplacements.appendChild(emplacement);
  }

  const zoneLettres = ctx.creerElement("div", {
    classe: "lettres-glisser",
    attrs: { role: "group", "aria-label": ctx.t("mot.lettres") || "Les lettres" }
  });
  ordreTuiles.forEach(function (lettre, position) {
    const element = ctx.creerElement("button", {
      classe: "lettre-glisse tuile-entree",
      texte: lettre,
      attrs: { type: "button", "aria-label": lettre }
    });
    element.style.setProperty("--i", String(position + total));
    tuiles.push({ lettre: lettre, element: element, utilisee: false });
    zoneLettres.appendChild(element);
  });

  function afficher() {
    emplacements.forEach(function (emplacement, rang) {
      const index = placees[rang];
      const rempli = index !== undefined;
      emplacement.textContent = rempli ? tuiles[index].lettre : "";
      emplacement.classList.toggle("est-rempli", rempli);
    });
    tuiles.forEach(function (tuile, rang) {
      const utilisee = placees.indexOf(rang) !== -1;
      tuile.utilisee = utilisee;
      tuile.element.classList.toggle("est-utilisee", utilisee);
      tuile.element.setAttribute("aria-disabled", utilisee ? "true" : "false");
    });
    ctx.signalerPret(placees.length === total);
  }

  function ajouter(rang) {
    if (fige || placees.length >= total || tuiles[rang].utilisee) {
      return;
    }
    placees.push(rang);
    ctx.jouerSon("compte");
    afficher();
  }

  function retirer(position) {
    if (fige || position >= placees.length) {
      return;
    }
    placees.splice(position, 1);
    afficher();
  }

  function clicLettres(evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest(".lettre-glisse") : null;
    if (!cible) {
      return;
    }
    const rang = tuiles.findIndex(function (tuile) {
      return tuile.element === cible;
    });
    if (rang !== -1) {
      ajouter(rang);
    }
  }

  function clicEmplacements(evenement) {
    const cible = evenement.target instanceof Element ? evenement.target.closest(".emplacement") : null;
    if (!cible) {
      return;
    }
    const position = emplacements.indexOf(cible);
    if (position !== -1) {
      retirer(position);
    }
  }

  zoneLettres.addEventListener("click", clicLettres);
  zoneEmplacements.addEventListener("click", clicEmplacements);

  if (haut.childElementCount > 0) {
    ctx.zone.appendChild(haut);
  }
  ctx.zone.appendChild(zoneEmplacements);
  ctx.zone.appendChild(zoneLettres);

  return {
    verifier: function () {
      return placees.length === total && placees.map(function (rang) {
        return tuiles[rang].lettre;
      }).join("") === motFinal;
    },
    figer: function (juste) {
      fige = true;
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
      zoneLettres.removeEventListener("click", clicLettres);
      zoneEmplacements.removeEventListener("click", clicEmplacements);
    }
  };
}
