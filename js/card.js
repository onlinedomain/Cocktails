/* Rendu d'une carte (recto ou verso) en éléments HTML, sans dépendance. */
window.CardRender = (function () {
  let uidCounter = 0;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

  function cornerSVG(c) {
    return `<svg viewBox="0 0 26 26" aria-hidden="true"><path d="M13 1 L25 13 L13 25 L1 13 Z" fill="${c.metal}"/><path d="M13 7 L19 13 L13 19 L7 13 Z" fill="${c.accent}"/></svg>`;
  }

  function doseIcon(kind, c) {
    const on = c.accent, off = c.muted;
    if (kind === "grand" || kind === "petit") {
      const top = kind === "grand";
      return `<svg viewBox="0 0 24 40" aria-hidden="true"><polygon points="2,2 22,2 14,18 10,18" fill="${top ? on : "none"}" stroke="${top ? on : off}" stroke-width="2" stroke-linejoin="round"/><polygon points="10,22 14,22 18,34 6,34" fill="${top ? "none" : on}" stroke="${top ? off : on}" stroke-width="2" stroke-linejoin="round"/></svg>`;
    }
    if (kind === "completer") {
      return `<svg viewBox="0 0 24 40" aria-hidden="true"><rect x="5" y="6" width="14" height="30" rx="3" fill="none" stroke="${off}" stroke-width="2"/><circle cx="10" cy="26" r="2" fill="${off}"/><circle cx="14" cy="17" r="1.6" fill="${off}"/><circle cx="11" cy="11" r="1.2" fill="${off}"/></svg>`;
    }
    if (kind === "trait") {
      return `<svg viewBox="0 0 24 40" aria-hidden="true"><path d="M12 6 C 6 16, 5 22, 5 26 a7 7 0 0 0 14 0 C 19 22, 18 16, 12 6 Z" fill="${on}"/></svg>`;
    }
    if (kind === "piece") {
      return `<svg viewBox="0 0 24 40" aria-hidden="true"><path d="M4 30 L12 10 L20 30 Z" fill="none" stroke="${on}" stroke-width="2" stroke-linejoin="round"/><path d="M7 25 H17" stroke="${on}" stroke-width="2"/></svg>`;
    }
    return `<svg viewBox="0 0 24 40" aria-hidden="true"><circle cx="12" cy="20" r="5" fill="${on}"/></svg>`;
  }

  /* ---------- Illustration de la potion ---------- */
  const VESSELS = {
    ronde: { neck: [222, 250], top: 222, clip: `<circle cx="236" cy="258" r="58"/><rect x="222" y="150" width="28" height="72"/>`,
      outline: `<circle cx="236" cy="258" r="58" fill-opacity="0.06" fill="#fff" stroke="#F2EEE6" stroke-opacity="0.78" stroke-width="3"/><path d="M222 150 V204 M250 150 V204" stroke="#F2EEE6" stroke-opacity="0.78" stroke-width="3"/>`,
      shine: `<path d="M196 232 Q190 258 200 286" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="5" stroke-linecap="round"/><path d="M228 160 V196" stroke="#fff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>`, bottom: 316, width: 120 },
    conique: { neck: [222, 250], top: 238, clip: `<path d="M222 146 V202 L176 308 Q171 318 184 318 H288 Q301 318 296 308 L250 202 V146 Z"/>`,
      outline: `<path d="M222 146 V202 L176 308 Q171 318 184 318 H288 Q301 318 296 308 L250 202 V146" fill="#fff" fill-opacity="0.06" stroke="#F2EEE6" stroke-opacity="0.78" stroke-width="3" stroke-linejoin="round"/>`,
      shine: `<path d="M214 224 L190 286" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="5" stroke-linecap="round"/><path d="M228 160 V196" stroke="#fff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>`, bottom: 318, width: 130 },
    tube: { neck: [212, 260], top: 196, clip: `<path d="M212 146 V292 A24 24 0 0 0 260 292 V146 Z"/>`,
      outline: `<path d="M212 146 V292 A24 24 0 0 0 260 292 V146" fill="#fff" fill-opacity="0.06" stroke="#F2EEE6" stroke-opacity="0.78" stroke-width="3"/>`,
      shine: `<path d="M220 172 V286" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="5" stroke-linecap="round"/>`, bottom: 316, width: 56 },
    bouteille: { neck: [224, 248], top: 230, clip: `<path d="M224 146 V180 Q224 196 200 206 Q186 212 186 232 V306 Q186 318 198 318 H274 Q286 318 286 306 V232 Q286 212 262 206 Q248 196 248 180 V146 Z"/>`,
      outline: `<path d="M224 146 V180 Q224 196 200 206 Q186 212 186 232 V306 Q186 318 198 318 H274 Q286 318 286 306 V232 Q286 212 262 206 Q248 196 248 180 V146" fill="#fff" fill-opacity="0.06" stroke="#F2EEE6" stroke-opacity="0.78" stroke-width="3" stroke-linejoin="round"/>`,
      shine: `<path d="M198 236 V296" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="5" stroke-linecap="round"/><path d="M230 156 V186" stroke="#fff" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"/>`, bottom: 318, width: 100 }
  };

  function sceneSVG(scene, c, id) {
    if (scene === "cave") {
      let s = `<rect width="460" height="434" fill="#38332E"/>`;
      for (let r = 0; r < 7; r++) {
        const off = r % 2 ? -40 : 0;
        for (let k = 0; k < 7; k++) {
          const x = off + k * 82 + 3, y = r * 46 + 3, sh = ["#4A443D", "#433E38", "#504942", "#3F3A35"][(r * 3 + k) % 4];
          s += `<rect x="${x}" y="${y}" width="76" height="40" rx="9" fill="${sh}"/>`;
        }
      }
      s += `<rect width="460" height="434" fill="url(#${id}g)"/>`;
      s += `<rect x="0" y="318" width="460" height="14" fill="#6E665E"/><rect x="0" y="332" width="460" height="102" fill="#57504A"/><path d="M40 352 L120 350 M260 384 L380 380" stroke="#4A443E" stroke-width="2"/>`;
      return s;
    }
    if (scene === "cercle") {
      return `<rect width="460" height="434" fill="${c.frame}"/><rect width="460" height="434" fill="url(#${id}a)" opacity="0.9"/>
        <ellipse cx="236" cy="322" rx="190" ry="40" fill="none" stroke="${c.aura}" stroke-opacity="0.55" stroke-width="2"/>
        <ellipse cx="236" cy="322" rx="150" ry="30" fill="none" stroke="${c.aura}" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="6 5"/>
        <ellipse cx="236" cy="322" rx="110" ry="21" fill="${c.aura}" fill-opacity="0.08" stroke="${c.aura}" stroke-opacity="0.5" stroke-width="1.5"/>
        <path d="M70 120 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 Z M390 90 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z M120 60 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z M360 210 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill="${c.aura}" fill-opacity="0.6"/>`;
    }
    if (scene === "uni") {
      return `<rect width="460" height="434" fill="${c.panel}"/><rect width="460" height="434" fill="url(#${id}u)"/><ellipse cx="236" cy="322" rx="140" ry="16" fill="${c.metal2}" fill-opacity="0.35"/>`;
    }
    // taverne
    const planks = ["#4A2C1B", "#43281A", "#4D2F1D", "#45291A", "#4A2C1B", "#42271A", "#4C2E1C", "#45291A"];
    let s = `<rect width="460" height="434" fill="#3B2316"/>`;
    planks.forEach((p, i) => { s += `<rect x="${i * 58}" y="0" width="56" height="330" fill="${p}"/>`; });
    s += `<rect width="460" height="434" fill="url(#${id}g)"/>
      <rect x="280" y="128" width="180" height="10" fill="#24140C"/>
      <path d="M300 128 V96 Q300 86 306 84 V70 H314 V84 Q320 86 320 96 V128 Z" fill="#2F4A2A"/><path d="M336 128 V104 Q336 94 346 92 Q356 94 356 104 V128 Z" fill="#5A1E2A"/><path d="M372 128 V88 Q372 80 378 78 V62 H386 V78 Q392 80 392 88 V128 Z" fill="#24140C"/><path d="M408 128 V100 Q408 92 418 90 Q428 92 428 100 V128 Z" fill="#6B4A1E"/>
      <rect x="0" y="318" width="460" height="14" fill="#8A5530"/><rect x="0" y="332" width="460" height="102" fill="#5B361F"/>
      <line x1="0" y1="360" x2="460" y2="360" stroke="#4A2A17" stroke-width="2"/><line x1="0" y1="396" x2="460" y2="396" stroke="#4A2A17" stroke-width="2"/>
      <path d="M30 346 Q90 342 150 348" fill="none" stroke="#6E4428" stroke-width="2"/><path d="M260 380 Q330 374 420 382" fill="none" stroke="#6E4428" stroke-width="2"/>`;
    return s;
  }

  function illustrationSVG(art, c) {
    const id = "i" + (++uidCounter);
    const v = VESSELS[art.vessel] || VESSELS.ronde;
    const [n1, n2] = v.neck;
    const t = v.top;
    const L = art.liquid || ["#F8AE72", "#E8616A", "#9C1438"];
    let s = `<svg class="illu" viewBox="0 0 460 434" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration de la potion">
      <defs>
        <radialGradient id="${id}g" cx="0.22" cy="0.6" r="0.6"><stop offset="0" stop-color="#FFB866" stop-opacity="${art.candle ? 0.55 : 0.25}"/><stop offset="1" stop-color="#FFB866" stop-opacity="0"/></radialGradient>
        <radialGradient id="${id}a" cx="0.5" cy="0.55" r="0.5"><stop offset="0" stop-color="${c.aura}" stop-opacity="0.45"/><stop offset="1" stop-color="${c.aura}" stop-opacity="0"/></radialGradient>
        <radialGradient id="${id}u" cx="0.5" cy="0.45" r="0.7"><stop offset="0" stop-color="${c.paper}" stop-opacity="0.9"/><stop offset="1" stop-color="${c.metal2}" stop-opacity="0.6"/></radialGradient>
        <linearGradient id="${id}l" x1="0" y1="${t}" x2="0" y2="${v.bottom}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${L[0]}"/><stop offset="0.45" stop-color="${L[1]}"/><stop offset="1" stop-color="${L[2]}"/></linearGradient>
        <clipPath id="${id}c">${v.clip}</clipPath>
      </defs>`;
    s += sceneSVG(art.scene, c, id);
    if (art.candle) {
      s += `<rect x="52" y="312" width="44" height="8" rx="3" fill="#3A2A1E"/><rect x="62" y="250" width="24" height="64" rx="3" fill="#EFE0C0"/><path d="M62 256 Q70 262 72 276 L72 290" fill="none" stroke="#D8C59E" stroke-width="3"/><line x1="74" y1="250" x2="74" y2="242" stroke="#2A1A10" stroke-width="2"/><path d="M74 212 Q86 232 74 244 Q62 232 74 212 Z" fill="#FF9A3C"/><path d="M74 224 Q80 236 74 242 Q68 236 74 224 Z" fill="#FFE29A"/>`;
    }
    s += `<circle cx="236" cy="250" r="115" fill="url(#${id}a)"/>
      <ellipse cx="236" cy="320" rx="${v.width * 0.6}" ry="9" fill="#000" fill-opacity="0.35"/><ellipse cx="236" cy="322" rx="${v.width * 0.72}" ry="8" fill="${c.aura}" fill-opacity="0.3"/>`;
    s += `<g clip-path="url(#${id}c)"><rect x="150" y="${t}" width="180" height="${v.bottom - t + 4}" fill="url(#${id}l)"/><ellipse cx="236" cy="${t}" rx="70" ry="6" fill="${L[0]}" style="filter:brightness(1.15)"/>`;
    if (art.ice) s += `<rect x="${art.vessel === "tube" ? 222 : 202}" y="${t + 6}" width="24" height="22" rx="5" transform="rotate(-14 ${art.vessel === "tube" ? 234 : 214} ${t + 17})" fill="#fff" fill-opacity="0.35"/>${art.vessel === "tube" ? "" : `<rect x="238" y="${t + 12}" width="23" height="21" rx="5" transform="rotate(18 250 ${t + 22})" fill="#fff" fill-opacity="0.3"/>`}`;
    if (art.bubbles) {
      const b = v.bottom;
      [[214, b - 26, 3], [226, b - 44, 2], [254, b - 20, 2.5], [244, b - 58, 1.8], [236, b - 34, 2.2], [258, b - 48, 1.6]].forEach(([x, y, r]) => {
        if (y > t + 8) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity="0.7"/>`;
      });
    }
    s += `</g>${v.outline}`;
    s += `<rect x="${n1 - 6}" y="140" width="${n2 - n1 + 12}" height="9" rx="4" fill="#E9E3D6" fill-opacity="0.88"/>
      <path d="M${n1} 114 H${n2} L${n2 - 3} 142 H${n1 + 3} Z" fill="#B98A55"/><line x1="${n1 + 4}" y1="122" x2="${n2 - 4}" y2="122" stroke="#8C6238" stroke-width="2"/>
      <path d="M${n1 + 8} 136 Q${n1 - 18} 146 ${n1 - 24} 174" fill="none" stroke="#C9A85E" stroke-width="2"/><rect x="${n1 - 38}" y="172" width="28" height="20" rx="2" transform="rotate(-10 ${n1 - 24} 182)" fill="#EFDFB8" stroke="#8C6A3A" stroke-width="1.5"/>`;
    s += v.shine;
    if (art.flower) {
      const fc = art.flowerColor || "#C2264B";
      s += `<g transform="translate(352 314)">${[0, 72, 144, 216, 288].map((r, i) => `<ellipse cx="0" cy="-12" rx="9" ry="14" transform="rotate(${r})" fill="${fc}" ${i % 2 ? 'style="filter:brightness(0.88)"' : ""}/>`).join("")}<circle r="5" fill="#000" fill-opacity="0.35"/><line x1="0" y1="0" x2="6" y2="-16" stroke="#F2C14E" stroke-width="2"/></g>`;
    }
    if (art.slice) {
      const sc = art.sliceColor || "#F4A261";
      s += `<path d="M128 320 A26 26 0 0 1 180 320 Z" fill="${sc}"/><path d="M134 320 A20 20 0 0 1 174 320 Z" fill="#fff" fill-opacity="0.45"/><path d="M150 320 A4 4 0 0 1 158 320 Z" fill="${sc}" style="filter:brightness(0.7)"/>`;
    }
    if (art.sparkles) {
      s += `<path d="M300 196 L303 206 L313 209 L303 212 L300 222 L297 212 L287 209 L297 206 Z M166 214 L168 220 L174 222 L168 224 L166 230 L164 224 L158 222 L164 220 Z M284 150 L285.5 154 L290 155.5 L285.5 157 L284 161 L282.5 157 L278 155.5 L282.5 154 Z" fill="#F2D27A"/>`;
    }
    return s + `</svg>`;
  }

  function filterCSS(art) {
    const f = { none: "", sepia: "sepia(0.75) contrast(1.05)", warm: "sepia(0.3) saturate(1.3) hue-rotate(-10deg)", mono: "grayscale(1) contrast(1.1)", dramatic: "contrast(1.35) saturate(1.2)" }[art.filter || "none"] || "";
    const b = Number(art.brightness ?? 1);
    return (f + (b !== 1 ? ` brightness(${b})` : "")).trim();
  }

  function artHTML(card, c, imageURL) {
    const a = card.art;
    let inner;
    if (a.mode === "image" && imageURL) {
      inner = `<img src="${imageURL}" alt="" draggable="false" style="filter:${filterCSS(a) || "none"}">`;
    } else {
      inner = illustrationSVG(a, c);
    }
    const tag = card.sansAlcool ? `<span class="tag-sa">Sans alcool</span>` : "";
    return `<div class="art${a.mode === "image" && imageURL ? " has-img" : ""}">${inner}${tag}</div>`;
  }

  function rarityColor(r) {
    for (const [re, col] of APD.RARITY_COLORS) if (re.test(String(r || "").trim())) return col;
    return null;
  }

  function colorsOf(card) {
    const d = card.design;
    return Object.assign({}, APD.PALETTES.braise, d.colors || {});
  }

  function rootAttrs(card, side) {
    const d = card.design, c = colorsOf(card);
    const rc = d.rarityColor ? rarityColor(card.rarete) : null;
    const tw = d.titleFont === "Cinzel" ? 900 : d.titleFont === "EB Garamond" ? 600 : 400;
    const vars = Object.entries(c).filter(([k]) => k !== "name").map(([k, v]) => `--${k}:${v}`).join(";");
    const style = `${vars};--badge:${rc || c.accent};--badge-ink:${rc ? "#FFFFFF" : c.paper};--tf:'${d.titleFont}';--bf:'${d.bodyFont}';--tw:${tw};--ts:${d.titleScale || 1};--xs:${d.textScale || 1}`;
    const cls = `card side-${side} l-${d.layout || "grimoire"}${d.wood ? " wood" : ""}${d.corners === false ? " no-corners" : ""}`;
    return { style, cls, c };
  }

  function corners(c) {
    return ["tl", "tr", "bl", "br"].map((p) => `<span class="corner ${p}">${cornerSVG(c)}</span>`).join("");
  }

  function rectoHTML(card, c, imageURL, num) {
    const d = card.design, L = card.labels || APD.DEFAULT_LABELS;
    const head = `<div class="r-head"><span class="type">${esc(card.typeLabel)}</span>${card.rarete ? `<span class="badge">${esc(card.rarete)}</span>` : ""}</div>`;
    const titles = d.layout === "apothicaire"
      ? `<div class="r-titles"><div class="ribbon"><h1 class="title">${esc(card.nom)}</h1></div><p class="desc">${esc(card.description)}</p></div>`
      : `<div class="r-titles"><h1 class="title">${esc(card.nom)}</h1><p class="desc">${esc(card.description)}</p></div>`;
    const effect = card.effet ? `<div class="effect"><div class="lbl">${esc(L.effet)}</div><div class="txt">${esc(card.effet)}</div></div>` : `<div class="effect" style="visibility:hidden"></div>`;
    return `${head}${artHTML(card, c, imageURL)}${titles}${effect}`;
  }

  function versoHTML(card, c) {
    const L = card.labels || APD.DEFAULT_LABELS;
    const rows = (card.ingredients || []).filter((i) => (i.nom || "").trim() || i.dose === "libre");
    const nIcons = (i) => (i.dose === "completer" || i.dose === "libre" || i.dose === "cl") ? 1 : Math.max(1, Math.min(4, Number(i.qte) || 1));
    // Colonne de gauche de largeur fixe : les noms des ingrédients restent alignés d'une ligne à l'autre.
    // Icône : 1.05em de large, écart 0.15em ; « 00 cl » : 2.7em.
    const colW = rows.reduce((w, i) => Math.max(w, i.dose === "cl" ? 2.7 : nIcons(i) * 1.05 + (nIcons(i) - 1) * 0.15), 1.05);
    const ings = rows.map((i) => {
      const n = nIcons(i);
      const icons = i.dose === "cl" ? `<span class="ing-cl"><b>${esc(String(i.cl ?? "").replace(/\D/g, "").slice(0, 2))}</b> cl</span>`
        : i.dose === "completer" || i.dose === "libre" ? doseIcon(i.dose, c) : Array.from({ length: n }, () => doseIcon(i.dose, c)).join("");
      const right = i.dose === "completer" ? `<span class="ing-dose">${esc(L.completer)}</span>` : (i.dose === "libre" && i.texte) ? `<span class="ing-dose">${esc(i.texte)}</span>` : "";
      const note = i.note ? ` <span class="ing-note">(${esc(i.note)})</span>` : "";
      return `<div class="ing-row"><span class="ing-icons">${icons}</span><span class="ing-name">${esc(i.nom)}${note}</span><span class="lead"></span>${right}</div>`;
    }).join("");
    const steps = (card.etapes || []).filter((s) => s.trim()).map((s, k) => `<li><span class="n">${ROMAN[k] || k + 1}</span><span>${esc(s)}</span></li>`).join("");
    return `<div class="v-head"><div class="v-kicker">${esc(L.verso)}</div><h2 class="v-name">${esc(card.nom)}</h2></div>
      <div class="v-body">
        ${ings ? `<section class="v-sec"><h3>${esc(L.ingredients)}</h3><div class="ings" style="--icw:${colW.toFixed(2)}em">${ings}</div></section>` : ""}
        ${steps ? `<section class="v-sec"><h3>${esc(L.steps)}</h3><ol class="steps">${steps}</ol></section>` : ""}
      </div>
      ${card.jet ? `<div class="v-foot"><b>${esc(L.jet)}</b>${esc(card.jet)}</div>` : ""}`;
  }

  function render(card, side, imageURL) {
    const { style, cls, c } = rootAttrs(card, side);
    const el = document.createElement("div");
    el.className = cls;
    el.setAttribute("style", style);
    const body = side === "verso" ? versoHTML(card, c) : rectoHTML(card, c, imageURL);
    el.innerHTML = `<div class="sheet">${corners(c)}${body}</div>`;
    return el;
  }

  /* Mise en place de la photo : taille de base « remplir », puis déplacement, zoom, rotation. */
  function placeImage(el, card) {
    const art = el.querySelector(".art");
    const img = art && art.querySelector("img");
    if (!img) return;
    const a = card.art;
    const bw = art.clientWidth, bh = art.clientHeight;
    const iw = a.iw || img.naturalWidth || 1, ih = a.ih || img.naturalHeight || 1;
    const cover = Math.max(bw / iw, bh / ih);
    img.style.width = iw * cover + "px";
    img.style.height = ih * cover + "px";
    const tx = (a.x || 0) * bw / 100, ty = (a.y || 0) * bh / 100;
    img.style.transform = `translate(-50%,-50%) translate(${tx}px,${ty}px) rotate(${a.rot || 0}deg) scale(${(a.flip ? -1 : 1) * (a.scale || 1)},${a.scale || 1})`;
  }

  /* Ajuste les textes : nom et description sur une ligne, effet et verso dans leur cadre. */
  function availFor(el, node) {
    const sheet = el.querySelector(".sheet");
    const cs = getComputedStyle(sheet);
    let w = sheet.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (node.closest(".ribbon")) w -= 56;
    if (el.classList.contains("l-tarot") && node.closest(".r-titles")) w = w * 0.94 - 34;
    return w;
  }
  function fit(el) {
    const t = el.querySelector(".title, .v-name");
    if (t) {
      t.classList.remove("wrap");
      el.style.setProperty("--tfit", 1);
      const avail = availFor(el, t);
      let k = 1, guard = 0;
      while (t.scrollWidth > avail + 0.5 && k > 0.6 && guard++ < 80) { k -= 0.02; el.style.setProperty("--tfit", k.toFixed(3)); }
      if (t.scrollWidth > avail + 0.5) t.classList.add("wrap");
    }
    const d = el.querySelector(".desc");
    if (d) {
      el.style.setProperty("--dfit", 1);
      const avail = availFor(el, d);
      let k = 1, guard = 0;
      while (d.scrollWidth > avail + 0.5 && guard++ < 120) { k *= 0.97; el.style.setProperty("--dfit", k.toFixed(3)); }
    }
    const box = el.querySelector(".effect, .v-body");
    if (box) {
      el.style.setProperty("--fit", 1);
      let k = 1, guard = 0;
      while (box.scrollHeight > box.clientHeight + 1 && k > 0.55 && guard++ < 60) { k -= 0.025; el.style.setProperty("--fit", k.toFixed(3)); }
    }
  }

  return { render, placeImage, fit, rarityColor, colorsOf, esc, illustrationSVG };
})();
