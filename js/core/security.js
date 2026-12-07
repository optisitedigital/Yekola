const PSEUDO_MOTIF = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 _.-]{2,20}$/;
const CARACTERES_INVISIBLES = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const CARACTERES_INVISIBLES_TEST = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;
const DOMAINE_MOTIF = /^[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$/;
const ATTRIBUT_SPECIAL_MOTIF = /^(?:aria|data)-[a-z0-9-]{1,40}$/;
const CLASSE_MOTIF = /^[A-Za-z0-9_\- ]{1,120}$/;
const ATTRIBUTS_AUTORISES = new Set([
  "id", "role", "type", "alt", "width", "height", "tabindex",
  "hidden", "lang", "for", "title", "name", "href", "src"
]);
const ATTRIBUTS_URL = new Set(["href", "src"]);
const BALISES_AUTORISEES = new Set([
  "div", "span", "p", "a", "button", "img", "ul", "ol", "li", "section",
  "article", "h1", "h2", "h3", "h4", "label", "strong", "em", "figure",
  "figcaption", "svg", "use", "canvas", "audio"
]);
const MOTS_DE_PASSE_FAIBLES = new Set([
  "123456", "1234567", "12345678", "123456789", "000000", "111111",
  "654321", "password", "motdepasse", "azerty", "qwerty", "abcdef",
  "yekola", "kinshasa", "congo"
]);
const ALPHABET_ID = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
const PREFIXE_LIMITEUR = "yk_lim_";

export function echapperHtml(valeur) {
  return String(valeur ?? "").replace(/[&<>"'`/]/g, function (c) {
    switch (c) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      case "`": return "&#96;";
      default: return "&#47;";
    }
  });
}

export function nettoyerTexte(valeur, longueurMax) {
  if (typeof valeur !== "string") {
    return "";
  }
  const max = Number.isInteger(longueurMax) && longueurMax > 0 ? longueurMax : 200;
  return valeur
    .normalize("NFC")
    .replace(CARACTERES_INVISIBLES, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function entierBorne(valeur, min, max, defaut) {
  const n = typeof valeur === "number" ? valeur : Number(valeur);
  if (!Number.isInteger(n)) {
    return defaut;
  }
  if (n < min || n > max) {
    return defaut;
  }
  return n;
}

export function pseudoNormalise(pseudo) {
  if (typeof pseudo !== "string") {
    return "";
  }
  return pseudo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function pseudoVersEmail(pseudo, domaine) {
  const local = pseudoNormalise(pseudo);
  if (local.length < 2 || local.length > 40) {
    return null;
  }
  if (typeof domaine !== "string" || !DOMAINE_MOTIF.test(domaine)) {
    return null;
  }
  return local + "@" + domaine;
}

export function validerPseudo(brut) {
  const texte = nettoyerTexte(brut, 200);
  if (texte.length < 2) {
    return { ok: false, code: "pseudo.court", valeur: "" };
  }
  if (texte.length > 20) {
    return { ok: false, code: "pseudo.long", valeur: "" };
  }
  if (!PSEUDO_MOTIF.test(texte)) {
    return { ok: false, code: "pseudo.caracteres", valeur: "" };
  }
  if (pseudoNormalise(texte).length < 2) {
    return { ok: false, code: "pseudo.caracteres", valeur: "" };
  }
  return { ok: true, code: "", valeur: texte };
}

export function validerMotDePasse(brut, pseudo, options) {
  const strict = !options || options.strict !== false;
  if (typeof brut !== "string") {
    return { ok: false, code: "mdp.court" };
  }
  if (brut.length < 6) {
    return { ok: false, code: "mdp.court" };
  }
  if (brut.length > 64) {
    return { ok: false, code: "mdp.long" };
  }
  if (CARACTERES_INVISIBLES_TEST.test(brut)) {
    return { ok: false, code: "mdp.caracteres" };
  }
  if (strict) {
    const minuscule = brut.toLowerCase();
    if (/^(.)\1+$/.test(brut)) {
      return { ok: false, code: "mdp.faible" };
    }
    if (MOTS_DE_PASSE_FAIBLES.has(minuscule)) {
      return { ok: false, code: "mdp.faible" };
    }
    if (typeof pseudo === "string" && pseudoNormalise(pseudo) === pseudoNormalise(brut)) {
      return { ok: false, code: "mdp.faible" };
    }
  }
  return { ok: true, code: "" };
}

export function validerAge(brut) {
  if (brut === null || brut === undefined || brut === "") {
    return { ok: true, code: "", valeur: null };
  }
  const texte = typeof brut === "number" ? String(brut) : brut;
  if (typeof texte !== "string" || !/^[0-9]{1,2}$/.test(texte.trim())) {
    return { ok: false, code: "age.invalide", valeur: null };
  }
  const n = Number(texte.trim());
  if (n < 3 || n > 99) {
    return { ok: false, code: "age.invalide", valeur: null };
  }
  return { ok: true, code: "", valeur: n };
}

export function idAleatoire(longueur) {
  const n = entierBorne(longueur, 16, 64, 24);
  const octets = new Uint8Array(n);
  crypto.getRandomValues(octets);
  let id = "";
  for (let i = 0; i < n; i += 1) {
    id += ALPHABET_ID.charAt(octets[i] & 63);
  }
  return id;
}

export function urlSure(valeur) {
  if (typeof valeur !== "string" || valeur.length > 2048) {
    return null;
  }
  try {
    const u = new URL(valeur, window.location.href);
    if (u.protocol === "https:") {
      return u.href;
    }
    if (u.protocol === "http:" && u.origin === window.location.origin) {
      return u.href;
    }
    return null;
  } catch (erreur) {
    return null;
  }
}

export function definirTexte(element, texte) {
  if (element instanceof Element) {
    element.textContent = typeof texte === "string" ? texte : String(texte ?? "");
  }
}

export function viderElement(element) {
  if (element instanceof Element) {
    element.replaceChildren();
  }
}

export function creerElement(balise, options, enfants) {
  if (!BALISES_AUTORISEES.has(balise)) {
    throw new Error("balise.interdite");
  }
  const element = document.createElement(balise);
  const opts = options && typeof options === "object" ? options : {};
  if (typeof opts.classe === "string" && CLASSE_MOTIF.test(opts.classe)) {
    element.className = opts.classe;
  }
  if (typeof opts.texte === "string") {
    element.textContent = opts.texte;
  }
  const attributs = opts.attrs && typeof opts.attrs === "object" ? opts.attrs : {};
  Object.keys(attributs).forEach(function (nom) {
    const valeur = attributs[nom];
    if (valeur === null || valeur === undefined || valeur === false) {
      return;
    }
    const autorise = ATTRIBUTS_AUTORISES.has(nom) || ATTRIBUT_SPECIAL_MOTIF.test(nom);
    if (!autorise) {
      return;
    }
    if (ATTRIBUTS_URL.has(nom)) {
      const url = urlSure(String(valeur));
      if (url) {
        element.setAttribute(nom, url);
      }
      return;
    }
    element.setAttribute(nom, valeur === true ? "" : String(valeur));
  });
  const liste = Array.isArray(enfants) ? enfants : [];
  liste.forEach(function (enfant) {
    if (typeof enfant === "string") {
      element.appendChild(document.createTextNode(enfant));
    } else if (enfant instanceof Node) {
      element.appendChild(enfant);
    }
  });
  return element;
}

function lireEtatLimiteur(cle) {
  const defaut = { echecs: 0, niveau: 0, verrouJusqua: 0 };
  try {
    const brut = window.localStorage.getItem(PREFIXE_LIMITEUR + cle);
    if (!brut) {
      return defaut;
    }
    const donnees = JSON.parse(brut);
    if (!donnees || typeof donnees !== "object") {
      return defaut;
    }
    return {
      echecs: entierBorne(donnees.echecs, 0, 100, 0),
      niveau: entierBorne(donnees.niveau, 0, 20, 0),
      verrouJusqua: entierBorne(donnees.verrouJusqua, 0, 8640000000000000, 0)
    };
  } catch (erreur) {
    return defaut;
  }
}

function ecrireEtatLimiteur(cle, etat) {
  try {
    window.localStorage.setItem(PREFIXE_LIMITEUR + cle, JSON.stringify(etat));
  } catch (erreur) {
    return;
  }
}

export function creerLimiteur(cle, options) {
  const nom = typeof cle === "string" && /^[a-z0-9_-]{1,30}$/.test(cle) ? cle : "defaut";
  const opts = options && typeof options === "object" ? options : {};
  const max = entierBorne(opts.max, 2, 20, 5);
  const baseMs = entierBorne(opts.baseMs, 1000, 600000, 30000);
  const plafondMs = entierBorne(opts.plafondMs, baseMs, 3600000, 300000);
  let etat = lireEtatLimiteur(nom);

  function verifier() {
    const maintenant = Date.now();
    if (etat.verrouJusqua > maintenant + plafondMs) {
      etat.verrouJusqua = maintenant + plafondMs;
      ecrireEtatLimiteur(nom, etat);
    }
    if (etat.verrouJusqua > maintenant) {
      return {
        autorise: false,
        attenteSecondes: Math.ceil((etat.verrouJusqua - maintenant) / 1000)
      };
    }
    return { autorise: true, attenteSecondes: 0 };
  }

  function echec() {
    etat.echecs += 1;
    if (etat.echecs >= max) {
      etat.niveau = Math.min(etat.niveau + 1, 20);
      const duree = Math.min(baseMs * Math.pow(2, etat.niveau - 1), plafondMs);
      etat.verrouJusqua = Date.now() + duree;
      etat.echecs = 0;
    }
    ecrireEtatLimiteur(nom, etat);
    return verifier();
  }

  function reussite() {
    etat = { echecs: 0, niveau: 0, verrouJusqua: 0 };
    ecrireEtatLimiteur(nom, etat);
  }

  return Object.freeze({ verifier, echec, reussite });
}
