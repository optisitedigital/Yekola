const ESPACE_SVG = "http://www.w3.org/2000/svg";
const SON_MOTIF = /^[a-z0-9_-]{1,40}$/;
const LETTRE_MOTIF = /^[A-Za-z]$/;
const TRACES_MAX = 12;
const POINTS_MAX = 4000;
const ECART_MIN = 0.8;
const LONGUEUR_MIN = 15;
const PAS_ECHANTILLON = 2;
const TOLERANCE_COUVERTURE = 12;
const TOLERANCE_PRECISION = 14;
const SEUIL_COUVERTURE = 0.8;
const SEUIL_PRECISION = 0.75;
const LARGEUR_GUIDE = 10;
const LARGEUR_TRACE = 7;

function arrondir(valeur) {
  return Math.round(valeur * 100) / 100;
}

function arc(cx, cy, rx, ry, depart, arrivee, pas) {
  const points = [];
  for (let i = 0; i <= pas; i += 1) {
    const angle = ((depart + ((arrivee - depart) * i) / pas) * Math.PI) / 180;
    points.push([arrondir(cx + rx * Math.cos(angle)), arrondir(cy + ry * Math.sin(angle))]);
  }
  return points;
}

function construireModeles() {
  const m = {};
  m.A = [[[25, 85], [50, 15], [75, 85]], [[34, 60], [66, 60]]];
  m.B = [
    [[30, 15], [30, 85]],
    [].concat([[30, 15], [55, 15]], arc(55, 32, 18, 17, -90, 90, 10), [[30, 49]]),
    [].concat([[30, 49], [58, 49]], arc(58, 67, 19, 18, -90, 90, 10), [[30, 85]])
  ];
  m.C = [arc(52, 50, 26, 35, -40, -320, 26)];
  m.D = [[].concat([[30, 15], [48, 15]], arc(48, 50, 27, 35, -90, 90, 16), [[30, 85], [30, 15]])];
  m.E = [[[70, 15], [32, 15], [32, 85], [70, 85]], [[32, 50], [62, 50]]];
  m.F = [[[70, 15], [32, 15], [32, 85]], [[32, 48], [62, 48]]];
  m.G = [[].concat(arc(52, 50, 26, 35, -40, -330, 26), [[74, 52], [54, 52]])];
  m.H = [[[30, 15], [30, 85]], [[70, 15], [70, 85]], [[30, 50], [70, 50]]];
  m.I = [[[50, 15], [50, 85]]];
  m.J = [[].concat([[62, 15], [62, 60]], arc(45, 60, 17, 24, 0, 170, 12))];
  m.K = [[[32, 15], [32, 85]], [[68, 15], [32, 52], [68, 85]]];
  m.L = [[[32, 15], [32, 85], [68, 85]]];
  m.M = [[[25, 85], [25, 15], [50, 55], [75, 15], [75, 85]]];
  m.N = [[[30, 85], [30, 15], [70, 85], [70, 15]]];
  m.O = [arc(50, 50, 26, 35, -90, 270, 36)];
  m.P = [
    [[32, 85], [32, 15]],
    [].concat([[32, 15], [54, 15]], arc(54, 33, 17, 18, -90, 90, 10), [[32, 51]])
  ];
  m.Q = [arc(50, 50, 26, 35, -90, 270, 36), [[56, 64], [74, 86]]];
  m.R = [
    [[32, 85], [32, 15]],
    [].concat([[32, 15], [54, 15]], arc(54, 33, 17, 18, -90, 90, 10), [[32, 51]]),
    [[50, 51], [70, 85]]
  ];
  m.S = [[].concat(arc(50, 33, 20, 17, -30, -270, 16), arc(50, 67, 22, 17, -90, 150, 18))];
  m.T = [[[28, 15], [72, 15]], [[50, 15], [50, 85]]];
  m.U = [[].concat([[30, 15]], arc(50, 60, 20, 25, 180, 0, 16), [[70, 15]])];
  m.V = [[[28, 15], [50, 85], [72, 15]]];
  m.W = [[[20, 15], [35, 85], [50, 35], [65, 85], [80, 15]]];
  m.X = [[[30, 15], [70, 85]], [[70, 15], [30, 85]]];
  m.Y = [[[28, 15], [50, 50], [72, 15]], [[50, 50], [50, 85]]];
  m.Z = [[[30, 15], [70, 15], [30, 85], [70, 85]]];
  m["ligne-horizontale"] = [[[20, 50], [80, 50]]];
  m["ligne-verticale"] = [[[50, 20], [50, 80]]];
  m["ligne-oblique"] = [[[25, 75], [75, 25]]];
  m["ligne-oblique-inverse"] = [[[25, 25], [75, 75]]];
  m.cercle = [arc(50, 50, 30, 30, -90, 270, 40)];
  m.carre = [[[25, 25], [75, 25], [75, 75], [25, 75], [25, 25]]];
  m.triangle = [[[50, 20], [78, 76], [22, 76], [50, 20]]];
  m.croix = [[[50, 20], [50, 80]], [[20, 50], [80, 50]]];
  m.zigzag = [[[15, 65], [32, 35], [50, 65], [68, 35], [85, 65]]];
  const vague = [];
  for (let i = 0; i <= 28; i += 1) {
    vague.push([arrondir(15 + (70 * i) / 28), arrondir(50 + 14 * Math.sin((i / 28) * Math.PI * 4))]);
  }
  m.vague = [vague];
  return Object.freeze(m);
}

const MODELES = construireModeles();

function resoudreModele(brut) {
  if (typeof brut !== "string") {
    return null;
  }
  const cle = LETTRE_MOTIF.test(brut) ? brut.toUpperCase() : brut;
  return Object.prototype.hasOwnProperty.call(MODELES, cle) ? MODELES[cle] : null;
}

function echantillonner(points, pas) {
  const sortie = [];
  if (points.length === 0) {
    return sortie;
  }
  sortie.push(points[0]);
  let reste = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const longueur = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (longueur === 0) {
      continue;
    }
    let suivant = pas - reste;
    let fait = false;
    while (suivant <= longueur) {
      const ratio = suivant / longueur;
      sortie.push([a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio]);
      suivant += pas;
      fait = true;
    }
    reste = fait ? longueur - (suivant - pas) : reste + longueur;
  }
  const dernier = points[points.length - 1];
  const precedent = sortie[sortie.length - 1];
  if (Math.hypot(dernier[0] - precedent[0], dernier[1] - precedent[1]) >= pas / 2) {
    sortie.push(dernier);
  }
  return sortie;
}

function aplatir(traces) {
  let tous = [];
  traces.forEach(function (trace) {
    tous = tous.concat(echantillonner(trace, PAS_ECHANTILLON));
  });
  return tous;
}

function distanceMin(point, liste) {
  let mini = Infinity;
  for (let i = 0; i < liste.length; i += 1) {
    const d = Math.hypot(point[0] - liste[i][0], point[1] - liste[i][1]);
    if (d < mini) {
      mini = d;
    }
  }
  return mini;
}

function iconeSvg(id) {
  const svg = document.createElementNS(ESPACE_SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(ESPACE_SVG, "use");
  use.setAttribute("href", "#" + id);
  svg.appendChild(use);
  return svg;
}

export function creer(ctx) {
  const donnees = ctx.donnees;
  const modele = resoudreModele(donnees.modele);
  if (!modele) {
    throw new Error("trace.modele");
  }
  const estLettre = typeof donnees.modele === "string" && LETTRE_MOTIF.test(donnees.modele);
  const lettre = estLettre ? donnees.modele.toUpperCase() : "";
  const son = typeof donnees.son === "string" && SON_MOTIF.test(donnees.son) ? donnees.son : "";
  const modeleEchantillonne = aplatir(modele);

  const traces = [];
  let total = 0;
  let longueur = 0;
  let actif = null;
  let fige = false;
  let observateur = null;

  const zoneTrace = ctx.creerElement("div", { classe: "zone-trace tuile-entree" });
  const canvas = ctx.creerElement("canvas", {
    attrs: {
      role: "img",
      "aria-label": ctx.t("trace.zone") || "Zone pour tracer avec le doigt"
    }
  });
  zoneTrace.appendChild(canvas);
  const c = canvas.getContext("2d");
  if (!c) {
    throw new Error("trace.canvas");
  }

  const barre = ctx.creerElement("div", { classe: "rangee centre" });
  const boutonEffacer = ctx.creerElement("button", {
    classe: "btn",
    attrs: { type: "button" }
  });
  boutonEffacer.appendChild(iconeSvg("i-rejouer"));
  boutonEffacer.appendChild(ctx.creerElement("span", { texte: ctx.t("trace.effacer") || "Effacer" }));
  barre.appendChild(boutonEffacer);

  let boutonAudio = null;
  if (lettre || son) {
    boutonAudio = ctx.creerElement("button", {
      classe: "btn btn-icone btn-audio",
      attrs: {
        type: "button",
        "aria-pressed": "false",
        "aria-label": ctx.t("audio.ecouter") || "Écouter"
      }
    });
    boutonAudio.appendChild(iconeSvg("i-audio"));
    barre.appendChild(boutonAudio);
  }

  function preparerTrait(couleur, largeur, pointilles) {
    c.strokeStyle = couleur;
    c.lineWidth = largeur;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.setLineDash(pointilles);
  }

  function tracerLigne(points, couleur, largeur, pointilles) {
    if (points.length === 0) {
      return;
    }
    preparerTrait(couleur, largeur, pointilles);
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    if (points.length === 1) {
      c.lineTo(points[0][0], points[0][1]);
    }
    for (let i = 1; i < points.length; i += 1) {
      c.lineTo(points[i][0], points[i][1]);
    }
    c.stroke();
  }

  function tracerSegment(a, b) {
    preparerTrait("#ff0000", LARGEUR_TRACE, []);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }

  function dessiner() {
    c.setTransform(canvas.width / 100, 0, 0, canvas.height / 100, 0, 0);
    c.clearRect(0, 0, 100, 100);
    modele.forEach(function (trace) {
      tracerLigne(trace, "rgba(0, 0, 0, 0.14)", LARGEUR_GUIDE, []);
    });
    if (!fige) {
      modele.forEach(function (trace, rang) {
        c.fillStyle = "#a80000";
        c.beginPath();
        c.arc(trace[0][0], trace[0][1], 4.4, 0, Math.PI * 2);
        c.fill();
        if (modele.length > 1) {
          c.fillStyle = "#ffffff";
          c.font = "700 5.6px Fredoka, sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText(String(rang + 1), trace[0][0], trace[0][1] + 0.3);
        }
      });
    }
    traces.forEach(function (trace) {
      tracerLigne(trace, "#ff0000", LARGEUR_TRACE, []);
    });
  }

  function redimensionner() {
    const zone = canvas.getBoundingClientRect();
    if (zone.width < 10 || zone.height < 10) {
      return;
    }
    const densite = Math.min(window.devicePixelRatio || 1, 2);
    const largeur = Math.round(zone.width * densite);
    const hauteur = Math.round(zone.height * densite);
    if (canvas.width !== largeur || canvas.height !== hauteur) {
      canvas.width = largeur;
      canvas.height = hauteur;
    }
    dessiner();
  }

  function limiter(valeur) {
    return Math.min(100, Math.max(0, Math.round(valeur * 10) / 10));
  }

  function lirePoint(evenement) {
    const zone = canvas.getBoundingClientRect();
    if (zone.width === 0 || zone.height === 0) {
      return null;
    }
    return [
      limiter(((evenement.clientX - zone.left) / zone.width) * 100),
      limiter(((evenement.clientY - zone.top) / zone.height) * 100)
    ];
  }

  function relacherCapture(identifiant) {
    try {
      canvas.releasePointerCapture(identifiant);
    } catch (erreur) {
      void erreur;
    }
  }

  function auAppui(evenement) {
    if (fige || actif || traces.length >= TRACES_MAX || total >= POINTS_MAX) {
      return;
    }
    if (evenement.pointerType === "mouse" && evenement.button !== 0) {
      return;
    }
    const point = lirePoint(evenement);
    if (!point) {
      return;
    }
    evenement.preventDefault();
    try {
      canvas.setPointerCapture(evenement.pointerId);
    } catch (erreur) {
      void erreur;
    }
    const trace = [point];
    traces.push(trace);
    actif = { id: evenement.pointerId, trace: trace };
    total += 1;
    tracerSegment(point, point);
  }

  function auMouvement(evenement) {
    if (fige || !actif || evenement.pointerId !== actif.id || total >= POINTS_MAX) {
      return;
    }
    const point = lirePoint(evenement);
    if (!point) {
      return;
    }
    const dernier = actif.trace[actif.trace.length - 1];
    const ecart = Math.hypot(point[0] - dernier[0], point[1] - dernier[1]);
    if (ecart < ECART_MIN) {
      return;
    }
    actif.trace.push(point);
    total += 1;
    longueur += ecart;
    tracerSegment(dernier, point);
  }

  function auRelache(evenement) {
    if (!actif || evenement.pointerId !== actif.id) {
      return;
    }
    relacherCapture(actif.id);
    actif = null;
    if (!fige) {
      ctx.signalerPret(longueur >= LONGUEUR_MIN);
    }
  }

  function effacer() {
    if (fige) {
      return;
    }
    if (actif) {
      relacherCapture(actif.id);
    }
    actif = null;
    traces.length = 0;
    total = 0;
    longueur = 0;
    dessiner();
    ctx.signalerPret(false);
  }

  function auClicAudio() {
    ctx.lire(son, lettre.toLocaleLowerCase("fr"), boutonAudio);
  }

  function evaluer() {
    const utilisateur = aplatir(traces);
    if (utilisateur.length < 3 || longueur < LONGUEUR_MIN) {
      return false;
    }
    let couverts = 0;
    for (let i = 0; i < modeleEchantillonne.length; i += 1) {
      if (distanceMin(modeleEchantillonne[i], utilisateur) <= TOLERANCE_COUVERTURE) {
        couverts += 1;
      }
    }
    let precis = 0;
    for (let j = 0; j < utilisateur.length; j += 1) {
      if (distanceMin(utilisateur[j], modeleEchantillonne) <= TOLERANCE_PRECISION) {
        precis += 1;
      }
    }
    return (
      couverts / modeleEchantillonne.length >= SEUIL_COUVERTURE &&
      precis / utilisateur.length >= SEUIL_PRECISION
    );
  }

  canvas.addEventListener("pointerdown", auAppui);
  canvas.addEventListener("pointermove", auMouvement);
  canvas.addEventListener("pointerup", auRelache);
  canvas.addEventListener("pointercancel", auRelache);
  boutonEffacer.addEventListener("click", effacer);
  if (boutonAudio) {
    boutonAudio.addEventListener("click", auClicAudio);
  }
  if (typeof ResizeObserver !== "undefined") {
    observateur = new ResizeObserver(redimensionner);
    observateur.observe(zoneTrace);
  } else {
    window.addEventListener("resize", redimensionner);
  }

  ctx.zone.appendChild(zoneTrace);
  ctx.zone.appendChild(barre);

  return {
    monter: function () {
      redimensionner();
    },
    verifier: function () {
      return evaluer();
    },
    figer: function (juste) {
      fige = true;
      if (actif) {
        relacherCapture(actif.id);
        actif = null;
      }
      boutonEffacer.setAttribute("aria-disabled", "true");
      boutonEffacer.disabled = true;
      zoneTrace.classList.add(juste ? "est-juste" : "tuile-faux");
      if (juste) {
        zoneTrace.classList.add("tuile-juste");
      }
      dessiner();
      if (!juste) {
        modele.forEach(function (trace) {
          tracerLigne(trace, "#111111", 2.6, [4, 4]);
        });
      }
    },
    detruire: function () {
      if (actif) {
        relacherCapture(actif.id);
        actif = null;
      }
      canvas.removeEventListener("pointerdown", auAppui);
      canvas.removeEventListener("pointermove", auMouvement);
      canvas.removeEventListener("pointerup", auRelache);
      canvas.removeEventListener("pointercancel", auRelache);
      boutonEffacer.removeEventListener("click", effacer);
      if (boutonAudio) {
        boutonAudio.removeEventListener("click", auClicAudio);
      }
      if (observateur) {
        observateur.disconnect();
        observateur = null;
      } else {
        window.removeEventListener("resize", redimensionner);
      }
    }
  };
}
