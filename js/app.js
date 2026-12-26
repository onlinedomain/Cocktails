/* Atelier des Potions : éditeur, sauvegarde locale, planche d'impression, exports. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const STORE_KEY = "atelier-potions-v1";
  const CARD_W = 378, CARD_H = 454; // 10 × 12 cm à 96 dpi
  const MM_W = 100, MM_H = 120;

  /* ---------------- Images (IndexedDB) ---------------- */
  const images = new Map();
  const idb = (() => {
    let dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise((res, rej) => {
        if (!("indexedDB" in window)) return rej(new Error("IndexedDB indisponible"));
        const r = indexedDB.open("atelier-potions-images", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("img");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      return dbp;
    }
    const tx = (mode, fn) => open().then((db) => new Promise((res, rej) => {
      const t = db.transaction("img", mode); const st = t.objectStore("img");
      const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error);
    }));
    return {
      put: (k, v) => tx("readwrite", (s) => s.put(v, k)),
      get: (k) => tx("readonly", (s) => s.get(k)),
      del: (k) => tx("readwrite", (s) => s.delete(k)),
      clear: () => tx("readwrite", (s) => s.clear())
    };
  })();
  async function getImage(id) {
    if (!id) return null;
    if (images.has(id)) return images.get(id);
    try { const v = await idb.get(id); if (v) images.set(id, v); return v || null; } catch (e) { return null; }
  }

  /* ---------------- État ---------------- */
  let state;
  function defaultPrefs() { return { printMode: "duplex", gap: 2, cutMarks: true, fillPage: false, view: "both", defaultDesign: null }; }
  function migrateCard(c) {
    const base = APD.sampleCard();
    const out = Object.assign({}, base, c);
    out.labels = Object.assign({}, APD.DEFAULT_LABELS, c.labels || {});
    out.art = Object.assign({}, APD.DEFAULT_ART, c.art || {});
    if (!Array.isArray(out.art.liquid) || out.art.liquid.length !== 3) out.art.liquid = clone(APD.DEFAULT_ART.liquid);
    out.design = Object.assign({}, APD.DEFAULT_DESIGN, c.design || {});
    out.design.colors = Object.assign({}, APD.PALETTES.braise, (c.design && c.design.colors) || {});
    out.ingredients = Array.isArray(c.ingredients) ? c.ingredients.map((i) => Object.assign({ nom: "", note: "", dose: "grand", qte: 1, texte: "", cl: "" }, i)) : base.ingredients;
    out.etapes = Array.isArray(c.etapes) ? c.etapes.map(String) : base.etapes;
    out.id = c.id || uid();
    return out;
  }
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { s = null; }
    if (!s || !Array.isArray(s.cards) || !s.cards.length) {
      const c = migrateCard(APD.sampleCard());
      s = { cards: [c], currentId: c.id, sheet: [], prefs: defaultPrefs() };
    }
    s.cards = s.cards.map(migrateCard);
    s.prefs = Object.assign(defaultPrefs(), s.prefs || {});
    s.sheet = (s.sheet || []).filter((e) => s.cards.some((c) => c.id === e.id));
    if (!s.cards.some((c) => c.id === s.currentId)) s.currentId = s.cards[0].id;
    return s;
  }
  let saveTimer = null;
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast("Impossible d'enregistrer dans ce navigateur (stockage plein ou désactivé)."); }
  }
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300); }
  const cur = () => state.cards.find((c) => c.id === state.currentId);

  /* ---------------- Utilitaires ---------------- */
  function getPath(o, p) { return p.split(".").reduce((a, k) => (a == null ? a : a[k]), o); }
  function setPath(o, p, v) { const ks = p.split("."); const last = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[last] = v; }
  function askConfirm(msg, okLabel) {
    return new Promise((res) => {
      const d = $("#dlg-confirm");
      $("#confirm-text").textContent = msg;
      $("#confirm-ok").textContent = okLabel || "Confirmer";
      const done = (v) => { d.close(); $("#confirm-ok").onclick = $("#confirm-cancel").onclick = null; d.onclose = null; res(v); };
      $("#confirm-ok").onclick = () => done(true);
      $("#confirm-cancel").onclick = () => done(false);
      d.onclose = () => res(false);
      d.showModal();
    });
  }
  let toastTimer;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600); }
  function busy(on, text) { $("#busy").hidden = !on; if (text) $("#busy-text").textContent = text; }
  const slug = (s) => (String(s || "carte").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "carte");
  async function download(dataURLorBlob, name) {
    const blob = dataURLorBlob instanceof Blob ? dataURLorBlob : await (await fetch(dataURLorBlob)).blob();
    // Dans l'aperçu Claude, les téléchargements passent par la plateforme.
    if (window.claude && typeof window.claude.use === "function") {
      try {
        const dl = await window.claude.use("downloads");
        if (dl) { await dl.save({ filename: name, data: blob }); return true; }
      } catch (e) { if (e && e.code === "declined") return false; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------------- Aperçu ---------------- */
  let renderQueued = false;
  function queueRender() { if (renderQueued) return; renderQueued = true; requestAnimationFrame(() => { renderQueued = false; renderPreview(); }); }

  async function renderPreview() {
    const card = cur();
    const imgURL = card.art.mode === "image" ? await getImage(card.art.imageId) : null;
    const pv = $("#preview");
    pv.innerHTML = "";
    const view = state.prefs.view;
    const sides = view === "both" ? ["recto", "verso"] : [view];
    sides.forEach((side) => pv.appendChild(CardRender.render(card, side, imgURL)));
    const els = $$(".card", pv);
    for (const el of els) {
      const img = el.querySelector(".art img");
      if (img && !img.complete) await img.decode().catch(() => {});
      CardRender.placeImage(el, card);
      CardRender.fit(el);
    }
    scalePreview();
    setupCrop();
    updateMeta();
  }
  function scalePreview() {
    const wrap = $(".preview-wrap"), pv = $("#preview");
    const n = pv.children.length || 1;
    const w = n * CARD_W + (n - 1) * 16;
    const avail = wrap.clientWidth || w;
    let k = Math.min(1.35, avail / w);
    if (isCompact()) k = Math.min(k, (window.innerHeight * 0.3) / CARD_H);
    pv.style.transform = `scale(${k})`;
    wrap.style.height = CARD_H * k + "px";
  }
  const isMobile = () => window.matchMedia("(max-width: 760px)").matches;
  const isCompact = () => isMobile() && state.prefs.compact !== false;
  function applyCompact() {
    const c = isCompact();
    $(".preview-pane").classList.toggle("compact", c);
    const b = $("#btn-compact");
    b.textContent = c ? "Agrandir" : "Réduire et épingler";
    b.setAttribute("aria-pressed", String(!c));
    scalePreview();
  }
  function updateMeta() {
    const card = cur();
    const recto = $("#preview .side-recto");
    const m = $("#desc-meta");
    const len = (card.description || "").length;
    let txt = `${len} caractères`;
    m.classList.remove("warn");
    if (recto) {
      const k = parseFloat(recto.style.getPropertyValue("--dfit") || "1");
      if (k < 0.985) { txt += ` · police réduite à ${Math.round(k * 100)} % pour tenir sur une ligne`; if (k < 0.7) m.classList.add("warn"); }
    }
    m.textContent = txt;
    const a = card.art;
    $("#zoom-val").textContent = Math.round((a.scale || 1) * 100) + " %";
    $("#rot-val").textContent = Math.round(a.rot || 0) + "°";
    $("#img-status").textContent = a.imageId ? (images.has(a.imageId) ? "Photo chargée. Glisse-la dans l'aperçu pour la placer." : "Photo introuvable dans ce navigateur : importe-la à nouveau.") : "Aucune photo pour cette carte.";
    $("#crop-hint").hidden = !(a.mode === "image" && a.imageId);
    $("#count-cards").textContent = state.cards.length;
    $("#count-sheet").textContent = state.sheet.reduce((s, e) => s + e.qty, 0);
  }

  /* ---------------- Recadrage à la souris / au doigt ---------------- */
  function setupCrop() {
    const card = cur();
    const art = $("#preview .side-recto .art.has-img");
    if (!art) return;
    art.classList.add("croppable");
    const pts = new Map();
    let start = null;
    const el = art.closest(".card");
    const apply = () => { CardRender.placeImage(el, card); updateMeta(); };
    art.addEventListener("pointerdown", (e) => {
      art.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      start = { pts: new Map(pts), x: card.art.x, y: card.art.y, scale: card.art.scale };
    });
    art.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = art.getBoundingClientRect();
      const now = Array.from(pts.values()), was = Array.from(start.pts.values());
      if (now.length === 1 && was.length >= 1) {
        card.art.x = start.x + (now[0].x - was[0].x) / r.width * 100;
        card.art.y = start.y + (now[0].y - was[0].y) / r.height * 100;
      } else if (now.length >= 2 && was.length >= 2) {
        const d0 = Math.hypot(was[0].x - was[1].x, was[0].y - was[1].y) || 1;
        const d1 = Math.hypot(now[0].x - now[1].x, now[0].y - now[1].y);
        card.art.scale = Math.min(5, Math.max(0.2, start.scale * d1 / d0));
        const c0 = { x: (was[0].x + was[1].x) / 2, y: (was[0].y + was[1].y) / 2 }, c1 = { x: (now[0].x + now[1].x) / 2, y: (now[0].y + now[1].y) / 2 };
        card.art.x = start.x + (c1.x - c0.x) / r.width * 100;
        card.art.y = start.y + (c1.y - c0.y) / r.height * 100;
      }
      apply();
    });
    const end = (e) => {
      pts.delete(e.pointerId);
      start = pts.size ? { pts: new Map(pts), x: card.art.x, y: card.art.y, scale: card.art.scale } : null;
      syncForm(); save();
    };
    art.addEventListener("pointerup", end);
    art.addEventListener("pointercancel", end);
    art.addEventListener("wheel", (e) => {
      e.preventDefault();
      card.art.scale = Math.min(5, Math.max(0.2, (card.art.scale || 1) * Math.exp(-e.deltaY * 0.0015)));
      apply(); syncForm(); save();
    }, { passive: false });
  }

  /* ---------------- Formulaire ---------------- */
  function syncForm() {
    const card = cur();
    $$("[data-bind]").forEach((inp) => {
      const v = getPath(card, inp.dataset.bind);
      if (inp.type === "checkbox") inp.checked = !!v;
      else if (inp.type === "radio") inp.checked = inp.value === v;
      else if (document.activeElement !== inp || inp.type === "range") inp.value = v ?? "";
    });
    $$("[data-show]").forEach((el) => { const [p, val] = el.dataset.show.split("="); el.hidden = String(getPath(card, p)) !== val; });
    renderLayouts(); renderPalettes(); renderCustomColors();
  }
  function bindForm() {
    document.addEventListener("input", onInput);
    document.addEventListener("change", onInput);
  }
  function onInput(e) {
    const inp = e.target;
    if (inp.dataset.bind) {
      const card = cur();
      let v;
      if (inp.type === "checkbox") v = inp.checked;
      else if (inp.type === "radio") { if (!inp.checked) return; v = inp.value; }
      else if (inp.dataset.num !== undefined) v = Number(inp.value);
      else v = inp.value;
      setPath(card, inp.dataset.bind, v);
      if (inp.dataset.bind.startsWith("design.colors.")) card.design.palette = "perso";
      if (inp.dataset.bind === "art.mode" || inp.dataset.bind.startsWith("design.")) syncForm();
      else $$("[data-show]").forEach((el) => { const [p, val] = el.dataset.show.split("="); el.hidden = String(getPath(card, p)) !== val; });
      queueRender(); save();
    } else if (inp.dataset.pref) {
      const p = inp.dataset.pref;
      state.prefs[p] = inp.type === "checkbox" ? inp.checked : inp.type === "number" ? Math.max(0, Math.min(8, Number(inp.value) || 0)) : inp.value;
      renderSheet(); save();
    }
  }

  /* Ingrédients */
  const DOSES = [["grand", "Grand côté"], ["petit", "Petit côté"], ["completer", "Compléter"], ["trait", "Trait / goutte"], ["piece", "Garniture"], ["libre", "Texte libre"], ["cl", "Dose (cl)"]];
  function renderIngredients() {
    const card = cur(), box = $("#ingredients");
    box.innerHTML = card.ingredients.map((i, k) => `
      <div class="ing" data-k="${k}">
        <input type="text" data-ing="nom" value="${CardRender.esc(i.nom)}" placeholder="Ingrédient (ex : Eau-de-feu)" aria-label="Ingrédient ${k + 1}">
        <input type="text" data-ing="note" value="${CardRender.esc(i.note)}" placeholder="Précision (ex : vodka)" aria-label="Précision ${k + 1}">
        <select data-ing="dose" aria-label="Dose ${k + 1}">${DOSES.map(([v, l]) => `<option value="${v}"${i.dose === v ? " selected" : ""}>${l}</option>`).join("")}</select>
        ${i.dose === "cl"
          ? `<label class="cl-in"><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" data-ing="cl" value="${CardRender.esc(i.cl)}" placeholder="0" aria-label="Dose en centilitres ${k + 1}"><span>cl</span></label>`
          : `<select data-ing="qte" aria-label="Nombre de doses ${k + 1}"${i.dose === "completer" || i.dose === "libre" ? " disabled" : ""}>${[1, 2, 3, 4].map((n) => `<option value="${n}"${Number(i.qte) === n ? " selected" : ""}>× ${n}</option>`).join("")}</select>`}
        <div class="mini"><button type="button" data-act="up" aria-label="Monter">↑</button><button type="button" data-act="down" aria-label="Descendre">↓</button><button type="button" data-act="del" aria-label="Supprimer">✕</button></div>
        ${i.dose === "libre" ? `<input class="libre" type="text" data-ing="texte" value="${CardRender.esc(i.texte)}" placeholder="Quantité écrite à droite (ex : 2 feuilles)" aria-label="Texte libre ${k + 1}">` : ""}
      </div>`).join("");
  }
  function bindIngredients() {
    const box = $("#ingredients");
    box.addEventListener("input", (e) => {
      const row = e.target.closest(".ing"); if (!row || !e.target.dataset.ing) return;
      const i = cur().ingredients[Number(row.dataset.k)];
      const f = e.target.dataset.ing;
      if (f === "cl") { const v = e.target.value.replace(/\D/g, "").slice(0, 2); if (v !== e.target.value) e.target.value = v; i.cl = v; }
      else i[f] = f === "qte" ? Number(e.target.value) : e.target.value;
      if (f === "dose") renderIngredients();
      queueRender(); save();
    });
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act]"); if (!b) return;
      const k = Number(b.closest(".ing").dataset.k), list = cur().ingredients;
      move(list, k, b.dataset.act); renderIngredients(); queueRender(); save();
    });
    $("#add-ingredient").addEventListener("click", () => { cur().ingredients.push({ nom: "", note: "", dose: "grand", qte: 1, texte: "", cl: "" }); renderIngredients(); queueRender(); save(); const last = $$("#ingredients .ing input")[$$("#ingredients .ing").length * 2 - 2]; last && last.focus(); });
  }
  function move(list, k, act) {
    if (act === "del") list.splice(k, 1);
    else if (act === "up" && k > 0) [list[k - 1], list[k]] = [list[k], list[k - 1]];
    else if (act === "down" && k < list.length - 1) [list[k + 1], list[k]] = [list[k], list[k + 1]];
  }
  /* Étapes */
  function renderSteps() {
    const card = cur();
    $("#steps").innerHTML = card.etapes.map((s, k) => `
      <div class="step" data-k="${k}"><span class="num">${k + 1}.</span>
        <textarea rows="2" data-step aria-label="Étape ${k + 1}" placeholder="Décris l'étape">${CardRender.esc(s)}</textarea>
        <div class="mini"><button type="button" data-act="up" aria-label="Monter">↑</button><button type="button" data-act="down" aria-label="Descendre">↓</button><button type="button" data-act="del" aria-label="Supprimer">✕</button></div>
      </div>`).join("");
  }
  function bindSteps() {
    const box = $("#steps");
    box.addEventListener("input", (e) => { const row = e.target.closest(".step"); if (!row || !e.target.hasAttribute("data-step")) return; cur().etapes[Number(row.dataset.k)] = e.target.value; queueRender(); save(); });
    box.addEventListener("click", (e) => { const b = e.target.closest("button[data-act]"); if (!b) return; move(cur().etapes, Number(b.closest(".step").dataset.k), b.dataset.act); renderSteps(); queueRender(); save(); });
    $("#add-step").addEventListener("click", () => { cur().etapes.push(""); renderSteps(); queueRender(); save(); const t = $$("#steps textarea"); t.length && t[t.length - 1].focus(); });
  }

  /* Design : modèles, palettes, couleurs */
  function renderLayouts() {
    const d = cur().design;
    $("#layouts").innerHTML = APD.LAYOUTS.map((l) => `<button type="button" data-layout="${l.id}" aria-pressed="${d.layout === l.id}"><b>${l.name}</b><span>${l.sub}</span></button>`).join("");
  }
  function renderPalettes() {
    const d = cur().design;
    const sw = (p) => `<span class="swatch"><i style="background:${p.frame}"></i><i style="background:${p.paper}"></i><i style="background:${p.metal}"></i><i style="background:${p.accent}"></i></span>`;
    let h = Object.entries(APD.PALETTES).map(([id, p]) => `<button type="button" data-palette="${id}" aria-pressed="${d.palette === id}">${sw(p)}${p.name}</button>`).join("");
    if (d.palette === "perso") h += `<button type="button" aria-pressed="true" disabled>${sw(d.colors)}Personnalisée</button>`;
    $("#palettes").innerHTML = h;
  }
  function renderCustomColors() {
    const box = $("#custom-colors");
    if (!box.dataset.built) {
      box.innerHTML = APD.COLOR_KEYS.map(([k, l]) => `<label>${l} <input type="color" data-bind="design.colors.${k}"></label>`).join("");
      box.dataset.built = "1";
    }
    const c = cur().design.colors;
    $$("input", box).forEach((i) => { i.value = getPath(cur(), i.dataset.bind) || "#000000"; });
    void c;
  }
  function bindDesign() {
    $("#layouts").addEventListener("click", (e) => { const b = e.target.closest("[data-layout]"); if (!b) return; cur().design.layout = b.dataset.layout; renderLayouts(); queueRender(); save(); });
    $("#palettes").addEventListener("click", (e) => {
      const b = e.target.closest("[data-palette]"); if (!b) return;
      const d = cur().design; d.palette = b.dataset.palette; d.colors = Object.assign({}, APD.PALETTES[d.palette]); delete d.colors.name;
      syncForm(); queueRender(); save();
    });
    $("#apply-all").addEventListener("click", async () => {
      if (!(await askConfirm("Appliquer le modèle, la palette et les polices de cette carte à toutes tes cartes ?", "Appliquer"))) return;
      const d = cur().design;
      state.cards.forEach((c) => { c.design = clone(d); });
      save(); toast("Design appliqué à " + state.cards.length + " cartes.");
    });
    $("#set-default").addEventListener("click", () => { state.prefs.defaultDesign = clone(cur().design); save(); toast("Les nouvelles cartes utiliseront ce design."); });
  }

  /* Hasard */
  function bindRandom() {
    $$("[data-random]").forEach((b) => b.addEventListener("click", () => {
      const f = b.dataset.random, list = f === "effet" ? APD.EFFETS : APD.JETS;
      const card = cur(); let v;
      do { v = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && v === card[f]);
      card[f] = v; syncForm(); queueRender(); save();
    }));
  }

  /* ---------------- Photo ---------------- */
  function readFileAsImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => res({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Image illisible")); };
      img.src = url;
    });
  }
  async function importImage(file) {
    if (!file) return;
    busy(true, "Import de la photo…");
    try {
      const { img, url } = await readFileAsImage(file);
      const max = 2200;
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      const keepPng = /png|webp|gif/.test(file.type) && hasAlpha(cv);
      const data = cv.toDataURL(keepPng ? "image/png" : "image/jpeg", 0.9);
      const id = "img_" + uid();
      images.set(id, data);
      try { await idb.put(id, data); } catch (e) { toast("Photo utilisable, mais impossible de l'enregistrer dans ce navigateur."); }
      const card = cur(); const old = card.art.imageId;
      Object.assign(card.art, { mode: "image", imageId: id, iw: w, ih: h, x: 0, y: 0, scale: 1, rot: 0, flip: false });
      await cleanupImage(old);
      syncForm(); queueRender(); save();
      toast("Photo importée. Glisse-la dans l'aperçu pour la placer.");
    } catch (e) { toast("Cette image n'a pas pu être lue."); }
    finally { busy(false); }
  }
  function hasAlpha(cv) {
    try {
      const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      for (let i = 3; i < d.length; i += 4 * 97) if (d[i] < 250) return true;
    } catch (e) { /* ignore */ }
    return false;
  }
  async function cleanupImage(id) {
    if (!id) return;
    if (state.cards.some((c) => c.art.imageId === id)) return;
    images.delete(id); try { await idb.del(id); } catch (e) { /* ignore */ }
  }
  function bindImage() {
    $("#image-input").addEventListener("change", (e) => { importImage(e.target.files[0]); e.target.value = ""; });
    $("#img-remove").addEventListener("click", async () => { const card = cur(); const old = card.art.imageId; card.art.imageId = null; card.art.mode = "illustration"; await cleanupImage(old); syncForm(); queueRender(); save(); });
    const art = () => cur().art;
    const artBox = () => { const el = $("#preview .side-recto .art"); return el ? { w: el.clientWidth, h: el.clientHeight } : { w: 334, h: 200 }; };
    $("#img-fill").addEventListener("click", () => { Object.assign(art(), { scale: 1 }); syncForm(); queueRender(); save(); });
    $("#img-fit").addEventListener("click", () => {
      const a = art(); if (!a.iw) return; const b = artBox();
      const cover = Math.max(b.w / a.iw, b.h / a.ih), contain = Math.min(b.w / a.iw, b.h / a.ih);
      Object.assign(a, { scale: contain / cover, x: 0, y: 0 }); syncForm(); queueRender(); save();
    });
    $("#img-center").addEventListener("click", () => { Object.assign(art(), { x: 0, y: 0 }); syncForm(); queueRender(); save(); });
    $("#img-flip").addEventListener("click", () => { art().flip = !art().flip; queueRender(); save(); });
    // Glisser-déposer une image sur l'aperçu
    const pane = $(".preview-pane");
    pane.addEventListener("dragover", (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.items || []).some((i) => i.kind === "file")) e.preventDefault(); });
    pane.addEventListener("drop", (e) => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f && f.type.startsWith("image/")) { e.preventDefault(); importImage(f); } });
    // Coller une image
    document.addEventListener("paste", (e) => {
      const it = Array.from((e.clipboardData && e.clipboardData.items) || []).find((i) => i.type.startsWith("image/"));
      if (it && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); importImage(it.getAsFile()); }
    });
  }

  /* ---------------- Bibliothèque ---------------- */
  function newCardFromDefaults() {
    const base = APD.sampleCard();
    const design = clone(state.prefs.defaultDesign || cur().design);
    return migrateCard({
      id: uid(), rarete: "Commune", typeLabel: base.typeLabel, nom: "Nouvelle potion", description: "Breuvage mystérieux",
      effet: APD.EFFETS[Math.floor(Math.random() * APD.EFFETS.length)], jet: APD.JETS[0], sansAlcool: false,
      ingredients: [{ nom: "", note: "", dose: "grand", qte: 1, texte: "", cl: "" }], etapes: [""],
      labels: clone(cur().labels), art: clone(APD.DEFAULT_ART), design
    });
  }
  function openCard(id) { state.currentId = id; renderIngredients(); renderSteps(); syncForm(); queueRender(); save(); }
  function renderLibrary() {
    const q = ($("#lib-search").value || "").toLowerCase();
    const list = state.cards.filter((c) => !q || (c.nom + " " + c.rarete + " " + c.description).toLowerCase().includes(q));
    const canMove = !q && state.cards.length > 1;
    $("#lib-hint").hidden = !(q && state.cards.length > 1);
    $("#lib-list").innerHTML = list.length ? list.map((c, k) => {
      const col = CardRender.colorsOf(c);
      const mv = canMove ? `<div class="lib-move">
          <span class="handle" title="Glisser pour déplacer" aria-hidden="true"><svg viewBox="0 0 12 20" width="12" height="20"><g fill="currentColor"><circle cx="3" cy="4" r="1.6"/><circle cx="9" cy="4" r="1.6"/><circle cx="3" cy="10" r="1.6"/><circle cx="9" cy="10" r="1.6"/><circle cx="3" cy="16" r="1.6"/><circle cx="9" cy="16" r="1.6"/></g></svg></span>
          <span class="mini"><button type="button" data-lib="up" aria-label="Monter « ${CardRender.esc(c.nom)} »"${k === 0 ? " disabled" : ""}>↑</button><button type="button" data-lib="down" aria-label="Descendre « ${CardRender.esc(c.nom)} »"${k === list.length - 1 ? " disabled" : ""}>↓</button></span>
        </div>` : "";
      return `<li class="${c.id === state.currentId ? "current" : ""}" data-id="${c.id}">${mv}
        <span class="thumb" style="background:${col.paper};border-color:${col.frame}"><svg width="14" height="18" viewBox="0 0 24 32" aria-hidden="true"><path d="M9 2h6v8l6 12a5 5 0 0 1-4.5 8h-9A5 5 0 0 1 3 22L9 10z" fill="${c.art.liquid[1]}" stroke="${col.accent}" stroke-width="2"/></svg></span>
        <span class="info"><b>${CardRender.esc(c.nom || "Sans nom")}</b><small>${CardRender.esc(c.rarete)} · ${CardRender.esc((APD.LAYOUTS.find((l) => l.id === c.design.layout) || {}).name || "")}</small></span><span class="lib-break" aria-hidden="true"></span>
        <button type="button" class="btn small" data-lib="open">Ouvrir</button>
        <button type="button" class="btn small" data-lib="sheet">+ Planche</button>
        <button type="button" class="btn small" data-lib="dup">Dupliquer</button>
        <button type="button" class="btn small danger" data-lib="del">Supprimer</button></li>`;
    }).join("") : `<li class="empty">Aucune carte ne correspond.</li>`;
  }
  function duplicate(id) {
    const src = state.cards.find((c) => c.id === id); if (!src) return;
    const c = clone(src); c.id = uid(); c.nom = (c.nom || "Carte") + " (copie)";
    state.cards.splice(state.cards.indexOf(src) + 1, 0, c);
    return c;
  }
  function bindLibrary() {
    $("#btn-library").addEventListener("click", () => { renderLibrary(); $("#dlg-library").showModal(); });
    $("#lib-search").addEventListener("input", renderLibrary);
    $("#new-card").addEventListener("click", () => { const c = newCardFromDefaults(); state.cards.push(c); openCard(c.id); $("#dlg-library").close(); toast("Nouvelle carte créée."); });
    $("#dup-card").addEventListener("click", () => { const c = duplicate(state.currentId); openCard(c.id); renderLibrary(); toast("Carte dupliquée."); });
    $("#lib-list").addEventListener("click", async (e) => {
      const b = e.target.closest("[data-lib]"); if (!b) return;
      const id = b.closest("li").dataset.id, act = b.dataset.lib;
      if (act === "up" || act === "down") {
        const k = state.cards.findIndex((x) => x.id === id);
        move(state.cards, k, act); save(); renderLibrary();
        const nb = $(`#lib-list li[data-id="${id}"] [data-lib="${act}"]`);
        const other = $(`#lib-list li[data-id="${id}"] [data-lib="${act === "up" ? "down" : "up"}"]`);
        const f = nb && !nb.disabled ? nb : other;
        if (f) f.focus();
        return;
      }
      if (act === "open") { openCard(id); $("#dlg-library").close(); }
      if (act === "sheet") { addToSheet(id); renderLibrary(); }
      if (act === "dup") { duplicate(id); save(); renderLibrary(); updateMeta(); }
      if (act === "del") {
        const c = state.cards.find((x) => x.id === id);
        if (!(await askConfirm(`Supprimer « ${c.nom} » ? Cette action est définitive.`, "Supprimer"))) return;
        state.cards = state.cards.filter((x) => x.id !== id);
        state.sheet = state.sheet.filter((x) => x.id !== id);
        await cleanupImage(c.art.imageId);
        if (!state.cards.length) state.cards.push(migrateCard(APD.sampleCard()));
        if (state.currentId === id) openCard(state.cards[0].id); else { save(); updateMeta(); }
        renderLibrary();
      }
    });
  }

  /* Glisser-déposer des cartes dans « Mes cartes » (souris ou doigt, avec la poignée) */
  function bindLibraryDrag() {
    const list = $("#lib-list"), dlg = $("#dlg-library");
    let drag = null;
    list.addEventListener("pointerdown", (e) => {
      const h = e.target.closest(".handle"); if (!h || e.button > 0) return;
      e.preventDefault();
      const li = h.closest("li");
      h.setPointerCapture(e.pointerId);
      drag = { li, y0: e.clientY, s0: dlg.scrollTop, top0: li.offsetTop, raf: 0, lastY: e.clientY };
      li.classList.add("dragging");
    });
    const place = () => {
      if (!drag) return;
      const li = drag.li;
      const dy = drag.lastY - drag.y0 + (dlg.scrollTop - drag.s0);
      const mid = drag.top0 + dy + li.offsetHeight / 2;
      const others = $$("li[data-id]", list).filter((x) => x !== li);
      const before = others.find((x) => mid < x.offsetTop + x.offsetHeight / 2);
      if (before) { if (li.nextElementSibling !== before) list.insertBefore(li, before); }
      else if (list.lastElementChild !== li) list.appendChild(li);
      li.style.transform = `translateY(${drag.top0 + dy - li.offsetTop}px)`;
    };
    const autoScroll = () => {
      if (!drag) return;
      const r = dlg.getBoundingClientRect(), edge = 60;
      let v = 0;
      if (drag.lastY < r.top + edge) v = -Math.ceil((r.top + edge - drag.lastY) / 6);
      else if (drag.lastY > r.bottom - edge) v = Math.ceil((drag.lastY - (r.bottom - edge)) / 6);
      if (v) { dlg.scrollTop += v; place(); }
      drag.raf = requestAnimationFrame(autoScroll);
    };
    list.addEventListener("pointermove", (e) => {
      if (!drag) return;
      drag.lastY = e.clientY;
      if (!drag.raf) drag.raf = requestAnimationFrame(autoScroll);
      place();
    });
    const end = () => {
      if (!drag) return;
      cancelAnimationFrame(drag.raf);
      const li = drag.li; drag = null;
      li.classList.remove("dragging"); li.style.transform = "";
      const order = $$("li[data-id]", list).map((x) => x.dataset.id);
      const avant = state.cards.map((c) => c.id).join();
      state.cards.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      if (state.cards.map((c) => c.id).join() !== avant) save();
      renderLibrary();
    };
    list.addEventListener("pointerup", end);
    list.addEventListener("pointercancel", end);
  }

  /* ---------------- Planche d'impression ---------------- */
  function addToSheet(id, n = 1) {
    const e = state.sheet.find((x) => x.id === id);
    if (e) e.qty += n; else state.sheet.push({ id, qty: n });
    save(); updateMeta();
    const c = state.cards.find((x) => x.id === id);
    toast(`« ${c.nom} » ajoutée à la planche (${state.sheet.find((x) => x.id === id).qty} ex.).`);
  }
  function sheetSequence() {
    const seq = [];
    state.sheet.forEach((e) => { const c = state.cards.find((x) => x.id === e.id); if (c) for (let i = 0; i < e.qty; i++) seq.push(c); });
    return seq;
  }
  function renderSheet() {
    $$("[data-pref]").forEach((i) => { const v = state.prefs[i.dataset.pref]; if (i.type === "checkbox") i.checked = !!v; else i.value = v; });
    const list = $("#sheet-list");
    list.innerHTML = state.sheet.length ? state.sheet.map((e) => {
      const c = state.cards.find((x) => x.id === e.id); const col = CardRender.colorsOf(c);
      return `<li data-id="${e.id}"><span class="thumb" style="background:${col.paper};border-color:${col.frame}"></span>
        <span class="info"><b>${CardRender.esc(c.nom)}</b><small>${CardRender.esc(c.rarete)}</small></span>
        <span class="qty"><button type="button" class="btn small icon" data-q="-1" aria-label="Un exemplaire de moins">−</button><output aria-label="Quantité">${e.qty}</output><button type="button" class="btn small icon" data-q="1" aria-label="Un exemplaire de plus">+</button></span>
        <button type="button" class="btn small danger" data-q="0">Retirer</button></li>`;
    }).join("") : `<li class="empty">La planche est vide. Ajoute des cartes avec « Ajouter à la planche ».</li>`;
    const total = sheetSequence().length;
    const per = state.prefs.printMode === "pairs" ? 2 : 4;
    const sheets = Math.ceil(total / per);
    const pages = state.prefs.printMode === "duplex" ? sheets * 2 : sheets;
    $("#sheet-summary").textContent = total ? `${total} carte${total > 1 ? "s" : ""} · ${pages} page${pages > 1 ? "s" : ""} A4${state.prefs.printMode === "duplex" ? " (rectos et versos alternés)" : ""}` : "";
    $("#sheet-pdf").disabled = !total;
    updateMeta();
  }
  function bindSheet() {
    $("#btn-sheet").addEventListener("click", () => { renderSheet(); $("#dlg-sheet").showModal(); });
    $("#btn-add-sheet").addEventListener("click", () => addToSheet(state.currentId));
    $("#sheet-list").addEventListener("click", (e) => {
      const b = e.target.closest("[data-q]"); if (!b) return;
      const id = b.closest("li").dataset.id, q = Number(b.dataset.q), en = state.sheet.find((x) => x.id === id);
      if (q === 0) state.sheet = state.sheet.filter((x) => x.id !== id);
      else { en.qty = Math.max(1, Math.min(99, en.qty + q)); }
      save(); renderSheet();
    });
    $("#sheet-clear").addEventListener("click", async () => { if (!state.sheet.length || await askConfirm("Vider la planche ?", "Vider")) { state.sheet = []; save(); renderSheet(); } });
    $("#sheet-add-all").addEventListener("click", () => { state.cards.forEach((c) => { if (!state.sheet.some((x) => x.id === c.id)) state.sheet.push({ id: c.id, qty: 1 }); }); save(); renderSheet(); });
    $("#sheet-pdf").addEventListener("click", () => exportPDF(sheetSequence(), state.prefs, "planche-potions.pdf"));
  }

  /* ---------------- Exports ---------------- */
  async function renderSide(card, side, kind, pixelRatio) {
    const stage = $("#render-stage");
    const imgURL = card.art.mode === "image" ? await getImage(card.art.imageId) : null;
    const el = CardRender.render(card, side, imgURL);
    stage.appendChild(el);
    try {
      const img = el.querySelector(".art img");
      if (img) await img.decode().catch(() => {});
      await document.fonts.ready;
      CardRender.placeImage(el, card);
      CardRender.fit(el);
      const opts = { pixelRatio, width: CARD_W, height: CARD_H, cacheBust: false, backgroundColor: CardRender.colorsOf(card).frame };
      // Safari (iPhone, iPad, Mac) dessine parfois l'image sans polices ni photo au premier passage : on fait un passage d'échauffement.
      if (IS_SAFARI) { try { await htmlToImage.toCanvas(el, Object.assign({}, opts, { pixelRatio: 1 })); } catch (e) { /* ignore */ } }
      return kind === "jpeg" ? await htmlToImage.toJpeg(el, Object.assign({ quality: 0.93 }, opts)) : await htmlToImage.toPng(el, opts);
    } finally { el.remove(); }
  }
  const PR300 = 300 / 96;
  const IS_SAFARI = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent) || /iPad|iPhone|iPod/.test(navigator.userAgent);
  async function exportPNG(which) {
    const card = cur();
    busy(true, "Création de l'image…");
    try {
      if (which === "both") {
        const [a, b] = await Promise.all([renderSide(card, "recto", "png", PR300), renderSide(card, "verso", "png", PR300)]);
        const ia = await loadImg(a), ib = await loadImg(b);
        const gap = Math.round(40 * PR300 / 3);
        const cv = document.createElement("canvas"); cv.width = ia.width + ib.width + gap; cv.height = Math.max(ia.height, ib.height);
        const ctx = cv.getContext("2d"); ctx.drawImage(ia, 0, 0); ctx.drawImage(ib, ia.width + gap, 0);
        await download(cv.toDataURL("image/png"), `${slug(card.nom)}-recto-verso.png`);
      } else {
        await download(await renderSide(card, which, "png", PR300), `${slug(card.nom)}-${which}.png`);
      }
      toast("Image enregistrée (300 dpi).");
    } catch (e) { console.error(e); toast("L'export a échoué. Réessaie, ou utilise un autre navigateur."); }
    finally { busy(false); }
  }
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

  async function exportPDF(seq, prefs, filename, single) {
    if (!seq.length) return;
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
    const gap = Number(prefs.gap) || 0;
    const mode = single ? "single" : prefs.printMode;
    const cache = new Map();
    let done = 0;
    const totalImgs = new Set(seq.map((c) => c.id)).size * (mode === "recto" || mode === "verso" ? 1 : 2);
    async function img(card, side) {
      const k = card.id + side;
      if (!cache.has(k)) { busy(true, `Préparation des cartes… ${++done}/${totalImgs}`); cache.set(k, await renderSide(card, side, "jpeg", PR300)); }
      return cache.get(k);
    }
    const PW = 210, PH = 297;
    const grid = (cols, rows) => ({ x0: (PW - (cols * MM_W + (cols - 1) * gap)) / 2, y0: (PH - (rows * MM_H + (rows - 1) * gap)) / 2, cols, rows });
    function slot(g, col, row) { return { x: g.x0 + col * (MM_W + gap), y: g.y0 + row * (MM_H + gap) }; }
    function marks(g) {
      if (!prefs.cutMarks) return;
      pdf.setDrawColor(150); pdf.setLineWidth(0.15);
      const gw = g.cols * MM_W + (g.cols - 1) * gap, gh = g.rows * MM_H + (g.rows - 1) * gap;
      const len = (m) => Math.max(0, Math.min(6, m - 1.5));
      const lx = len(g.x0), ly = len(g.y0);
      for (let c = 0; c < g.cols; c++) for (const x of [g.x0 + c * (MM_W + gap), g.x0 + c * (MM_W + gap) + MM_W]) {
        if (ly > 0) { pdf.line(x, g.y0 - 1 - ly, x, g.y0 - 1); pdf.line(x, g.y0 + gh + 1, x, g.y0 + gh + 1 + ly); }
      }
      for (let r = 0; r < g.rows; r++) for (const y of [g.y0 + r * (MM_H + gap), g.y0 + r * (MM_H + gap) + MM_H]) {
        if (lx > 0) { pdf.line(g.x0 - 1 - lx, y, g.x0 - 1, y); pdf.line(g.x0 + gw + 1, y, g.x0 + gw + 1 + lx, y); }
      }
    }
    let first = true;
    const newPage = () => { if (!first) pdf.addPage(); first = false; };
    const items = seq.slice();
    const per = mode === "pairs" ? 2 : mode === "single" ? 1 : 4;
    if (prefs.fillPage && !single && items.length % per) { const last = items[items.length - 1]; while (items.length % per) items.push(last); }
    busy(true, "Préparation des cartes…");
    try {
      if (mode === "single") {
        const g = grid(1, 1);
        for (const side of ["recto", "verso"]) { newPage(); const p = slot(g, 0, 0); pdf.addImage(await img(items[0], side), "JPEG", p.x, p.y, MM_W, MM_H); marks(g); }
      } else if (mode === "pairs") {
        const g = grid(2, 2);
        for (let i = 0; i < items.length; i += 2) {
          newPage();
          for (let r = 0; r < 2 && i + r < items.length; r++) {
            const c = items[i + r];
            const p0 = slot(g, 0, r), p1 = slot(g, 1, r);
            pdf.addImage(await img(c, "recto"), "JPEG", p0.x, p0.y, MM_W, MM_H);
            pdf.addImage(await img(c, "verso"), "JPEG", p1.x, p1.y, MM_W, MM_H);
          }
          marks(g);
        }
      } else {
        const g = grid(2, 2);
        for (let i = 0; i < items.length; i += 4) {
          const chunk = items.slice(i, i + 4);
          const sides = mode === "duplex" ? ["recto", "verso"] : [mode];
          for (const side of sides) {
            newPage();
            for (let k = 0; k < chunk.length; k++) {
              let col = k % 2; const row = Math.floor(k / 2);
              if (side === "verso" && mode === "duplex") col = 1 - col; // miroir pour l'impression recto-verso (bord long)
              const p = slot(g, col, row);
              pdf.addImage(await img(chunk[k], side), "JPEG", p.x, p.y, MM_W, MM_H);
            }
            marks(g);
          }
        }
      }
      busy(true, "Assemblage du PDF…");
      await download(pdf.output("blob"), filename);
      toast("PDF prêt. Imprime-le à 100 % (taille réelle).");
    } catch (e) { console.error(e); toast("La création du PDF a échoué. Réessaie avec moins de cartes."); }
    finally { busy(false); }
  }
  function bindExport() {
    const btn = $("#btn-export"), menu = $("#menu-export");
    btn.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute("aria-expanded", String(!menu.hidden)); });
    document.addEventListener("click", (e) => { if (!menu.hidden && !menu.contains(e.target)) { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
    menu.addEventListener("click", (e) => {
      const b = e.target.closest("[data-export]"); if (!b) return;
      menu.hidden = true; btn.setAttribute("aria-expanded", "false");
      const k = b.dataset.export;
      if (k === "png-recto") exportPNG("recto");
      if (k === "png-verso") exportPNG("verso");
      if (k === "png-both") exportPNG("both");
      if (k === "pdf-card") exportPDF([cur()], state.prefs, `${slug(cur().nom)}.pdf`, true);
    });
  }

  /* ---------------- Sauvegarde fichier ---------------- */
  function bindBackup() {
    $("#btn-backup").addEventListener("click", () => $("#dlg-backup").showModal());
    $("#bk-export").addEventListener("click", async () => {
      const imgs = {};
      for (const c of state.cards) if (c.art.imageId) { const d = await getImage(c.art.imageId); if (d) imgs[c.art.imageId] = d; }
      const data = { app: "atelier-des-potions", version: 1, savedAt: new Date().toISOString(), cards: state.cards, sheet: state.sheet, prefs: state.prefs, images: imgs };
      const d = new Date(); const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      await download(new Blob([JSON.stringify(data)], { type: "application/json" }), `cartes-potions-${stamp}.json`);
      toast("Sauvegarde téléchargée.");
    });
    $("#bk-import").addEventListener("change", async (e) => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!data || !Array.isArray(data.cards)) throw new Error("format");
        const replace = $("#bk-replace").checked;
        for (const [id, v] of Object.entries(data.images || {})) { if (typeof v === "string" && v.startsWith("data:image/")) { images.set(id, v); try { await idb.put(id, v); } catch (er) { /* ignore */ } } }
        const incoming = data.cards.map(migrateCard);
        if (replace) {
          state.cards = incoming; state.sheet = (data.sheet || []).filter((s) => incoming.some((c) => c.id === s.id));
          if (data.prefs) state.prefs = Object.assign(defaultPrefs(), data.prefs);
        } else {
          incoming.forEach((c) => { if (state.cards.some((x) => x.id === c.id)) c.id = uid(); state.cards.push(c); });
        }
        openCard(state.cards[0].id);
        saveNow(); $("#dlg-backup").close();
        toast(`${incoming.length} carte${incoming.length > 1 ? "s" : ""} importée${incoming.length > 1 ? "s" : ""}.`);
      } catch (er) { toast("Ce fichier n'est pas une sauvegarde valide."); }
    });
    $("#bk-reset").addEventListener("click", async () => {
      if (!(await askConfirm("Effacer toutes les cartes, photos et réglages enregistrés dans ce navigateur ?", "Tout effacer"))) return;
      localStorage.removeItem(STORE_KEY); images.clear(); try { await idb.clear(); } catch (e) { /* ignore */ }
      state = load(); openCard(state.currentId); $("#dlg-backup").close(); toast("Tout a été effacé.");
    });
  }

  /* ---------------- Onglets & démarrage ---------------- */
  function bindTabs() {
    $$(".tabs [data-view]").forEach((b) => b.addEventListener("click", () => {
      state.prefs.view = b.dataset.view;
      $$(".tabs [data-view]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      queueRender(); save();
    }));
    $$(".tabs [data-view]").forEach((x) => x.setAttribute("aria-selected", String(x.dataset.view === state.prefs.view)));
  }
  function bindDialogs() {
    $$("dialog").forEach((d) => {
      d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
      $$("[data-close]", d).forEach((b) => b.addEventListener("click", () => d.close()));
    });
  }

  async function init() {
    state = load();
    if (window.innerWidth < 760 && state.prefs.view === "both") state.prefs.view = "recto";
    bindForm(); bindIngredients(); bindSteps(); bindDesign(); bindRandom(); bindImage();
    bindLibrary(); bindLibraryDrag(); bindSheet(); bindExport(); bindBackup(); bindTabs(); bindDialogs();
    renderIngredients(); renderSteps(); syncForm();
    await Promise.all(state.cards.filter((c) => c.art.imageId).map((c) => getImage(c.art.imageId)));
    await renderPreview();
    document.fonts && document.fonts.ready.then(() => queueRender());
    window.addEventListener("resize", () => scalePreview());
    const fab = $("#fab-preview"), pane = $(".preview-pane");
    const onScroll = () => { const r = pane.getBoundingClientRect(); fab.classList.toggle("show", !isCompact() && r.bottom < 0); };
    $("#btn-compact").addEventListener("click", () => {
      state.prefs.compact = !isCompact();
      applyCompact(); save();
      if (!isCompact()) pane.scrollIntoView({ block: "start" });
    });
    window.matchMedia("(max-width: 760px)").addEventListener("change", applyCompact);
    applyCompact();
    window.addEventListener("scroll", onScroll, { passive: true });
    fab.addEventListener("click", () => pane.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && saveTimer) saveNow(); });
    window.addEventListener("beforeunload", () => { if (saveTimer) saveNow(); });
  }
  init();
})();
