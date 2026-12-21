/* Données de base : palettes, modèles, valeurs par défaut, textes au hasard. */
window.APD = (function () {
  const PALETTES = {
    braise:   { name: "Braise",   frame: "#2A0F0A", paper: "#F0D9B5", panel: "#F7E7CC", metal: "#A8642A", metal2: "#C2844A", accent: "#8E2A12", muted: "#5C3416", ink: "#2A140C", aura: "#FF9B4A" },
    rubis:    { name: "Rubis",    frame: "#2E1A26", paper: "#EFDFB8", panel: "#F6EBCF", metal: "#B8913E", metal2: "#C9A85E", accent: "#7B1E3A", muted: "#5A3A1E", ink: "#2A1A12", aura: "#FF7A95" },
    emeraude: { name: "Émeraude", frame: "#12261F", paper: "#E8E4C6", panel: "#F2EED8", metal: "#A8923F", metal2: "#BFA95E", accent: "#1D5A47", muted: "#3E4A2C", ink: "#1C2418", aura: "#7FE0B0" },
    arcane:   { name: "Arcane",   frame: "#1B1530", paper: "#E7E2EE", panel: "#F2EFF7", metal: "#8E89AE", metal2: "#A9A4C6", accent: "#4B2A7B", muted: "#45405E", ink: "#1E1A2C", aura: "#C49BFF" },
    abysses:  { name: "Abysses",  frame: "#0F1E2E", paper: "#E2E6DE", panel: "#EEF1EA", metal: "#9C8A55", metal2: "#B3A372", accent: "#1E4A6E", muted: "#34495A", ink: "#14202A", aura: "#7FD3FF" },
    herbier:  { name: "Herbier",  frame: "#5B3A24", paper: "#F1E6CC", panel: "#F7EED9", metal: "#8C6A45", metal2: "#A88763", accent: "#3F4A24", muted: "#5B3A24", ink: "#2E1F14", aura: "#F2C98A" },
    givre:    { name: "Givre",    frame: "#263544", paper: "#EEF3F6", panel: "#FFFFFF", metal: "#8FA6B8", metal2: "#B5C6D3", accent: "#2C5875", muted: "#4A5D6C", ink: "#17232D", aura: "#BFE8FF" },
    nuit:     { name: "Nuit d'or", frame: "#121212", paper: "#1E1B18", panel: "#2A2622", metal: "#C9A44C", metal2: "#8E7537", accent: "#E2C277", muted: "#BFAE8E", ink: "#F1E7D2", aura: "#FFD27A" }
  };
  const COLOR_KEYS = [
    ["frame", "Cadre"], ["paper", "Parchemin"], ["panel", "Encarts"], ["metal", "Filets"], ["metal2", "Filets clairs"],
    ["accent", "Accent"], ["muted", "Texte secondaire"], ["ink", "Texte"], ["aura", "Lueur de la fiole"]
  ];
  const LAYOUTS = [
    { id: "grimoire", name: "Grimoire", sub: "Arche et cadre doré" },
    { id: "apothicaire", name: "Apothicaire", sub: "Médaillon et ruban" },
    { id: "tarot", name: "Tarot", sub: "Grande image, bandeau" },
    { id: "epure", name: "Épuré", sub: "Moderne, sans cadre" }
  ];
  const RARITY_COLORS = [
    [/^commune?$/i, "#6E6A64"], [/peu commune?/i, "#2F7D3A"], [/^tr[eè]s rare/i, "#6B2FA3"],
    [/^rare/i, "#245EA8"], [/l[ée]gendaire/i, "#B4570B"], [/artefact/i, "#A0281E"]
  ];
  const EFFETS = [
    "Le buveur gagne +2 en Charisme et une envie irrésistible de danser pendant 1 heure.",
    "Pendant 10 minutes, le buveur ne peut s'exprimer qu'en rimes.",
    "Le buveur obtient l'avantage aux jets de Persuasion, mais rit à chaque phrase qu'il prononce.",
    "Une douce lueur émane de la peau du buveur pendant 1 heure, comme une bougie.",
    "Le buveur se souvient soudain de toutes les paroles de la chanson qui passe.",
    "Résistance aux dégâts de froid et aux remarques désobligeantes pendant 1 heure.",
    "Le buveur devient l'ami de la créature la plus proche, qu'elle le veuille ou non.",
    "Vitesse de déplacement +3 m en direction du bar uniquement.",
    "Le buveur voit dans le noir, mais confond les chats et les sacs à main.",
    "Les trois prochains jets de dés du buveur se font avec avantage s'il porte un toast.",
    "Le buveur raconte la même anecdote avec un enthousiasme intact, trois fois de suite.",
    "Le buveur récupère 1d4 points de vie et 2d6 points de bonne humeur."
  ];
  const JETS = [
    "Constitution DD 12. Chaque verre en plus augmente le DD de 2.",
    "Sagesse DD 10, sinon le buveur commande la même chose.",
    "Dextérité DD 13 pour porter le verre sans en renverser.",
    "Charisme DD 11 pour convaincre le barman d'en servir un autre.",
    "Constitution DD 8. Aucun aventurier n'a jamais échoué, dit la légende.",
    "Intelligence DD 14 pour se rappeler le nom de la potion après le troisième verre."
  ];
  const DEFAULT_DESIGN = {
    layout: "grimoire", palette: "braise", colors: Object.assign({}, PALETTES.braise),
    titleFont: "Cinzel", bodyFont: "Crimson Text", titleScale: 1, textScale: 1,
    corners: true, wood: false, rarityColor: false
  };
  const DEFAULT_LABELS = {
    verso: "Formule alchimique", ingredients: "Réactifs", steps: "Rituel",
    jet: "Jet de sauvegarde", effet: "Effet", completer: "compléter"
  };
  const DEFAULT_ART = {
    mode: "illustration", vessel: "ronde", scene: "taverne",
    liquid: ["#F8AE72", "#E8616A", "#9C1438"], ice: true, bubbles: true, candle: true, sparkles: true,
    flower: true, flowerColor: "#C2264B", slice: true, sliceColor: "#F4A261",
    imageId: null, iw: 0, ih: 0, x: 0, y: 0, scale: 1, rot: 0, flip: false, filter: "none", brightness: 1
  };
  function sampleCard() {
    return {
      rarete: "Peu commune", typeLabel: "Potion · objet merveilleux", nom: "Pêche Rubis",
      description: "Élixir de vigueur fruitée",
      effet: EFFETS[0], jet: JETS[0], sansAlcool: false,
      ingredients: [
        { nom: "Nectar de pêche", note: "sirop", dose: "grand", qte: 1, texte: "" },
        { nom: "Sève d'hibiscus", note: "sirop", dose: "petit", qte: 1, texte: "" },
        { nom: "Eau-de-feu", note: "vodka", dose: "grand", qte: 1, texte: "" },
        { nom: "Bulles pétillantes", note: "limonade", dose: "completer", qte: 1, texte: "" }
      ],
      etapes: [
        "Verser les deux sirops et la vodka dans le shaker rempli de glaçons.",
        "Frapper énergiquement une dizaine de secondes.",
        "Filtrer dans un verre rempli de glaçons.",
        "Compléter avec la limonade et servir."
      ],
      labels: Object.assign({}, DEFAULT_LABELS),
      art: JSON.parse(JSON.stringify(DEFAULT_ART)),
      design: JSON.parse(JSON.stringify(DEFAULT_DESIGN))
    };
  }
  return { PALETTES, COLOR_KEYS, LAYOUTS, RARITY_COLORS, EFFETS, JETS, DEFAULT_DESIGN, DEFAULT_LABELS, DEFAULT_ART, sampleCard };
})();
