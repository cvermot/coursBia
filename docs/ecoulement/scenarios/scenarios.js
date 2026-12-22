(function (root) {
  const SCENARIOS = [
    {
      id: "naca2412",
      nom: { fr: "Un profil asymétrique (NACA 2412)", en: "One cambered airfoil (NACA 2412)" },
      description: {
        fr: "Profil classique d'avion léger. Augmentez l'incidence jusqu'à ~14° et observez le décollement de la couche limite à l'extrados.",
        en: "Typical light-aircraft airfoil. Increase the angle of attack to about 14° and watch the boundary layer separate from the upper surface.",
      },
      liens: [],
      zoom: 1.5,
      ailes: [{ profil: "naca2412", alpha: 4, vitesse: 150, surface: 16 }],
    },
    {
      id: "naca0012",
      nom: { fr: "Un profil symétrique (NACA 0012)", en: "One symmetrical airfoil (NACA 0012)" },
      description: {
        fr: "Profil symétrique : portance nulle à incidence nulle. Essayez aussi des incidences négatives.",
        en: "Symmetrical airfoil: zero lift at zero angle of attack. Try negative angles too.",
      },
      liens: [],
      zoom: 1.5,
      ailes: [{ profil: "naca0012", alpha: 4, vitesse: 150, surface: 16 }],
    },
    {
      id: "plaque",
      nom: { fr: "Une plaque plane", en: "One flat plate" },
      description: {
        fr: "Une plaque mince décroche très tôt et brutalement : le décollement part du bord d'attaque.",
        en: "A thin flat plate stalls early and abruptly: separation starts at the leading edge.",
      },
      liens: [],
      zoom: 1.5,
      ailes: [{ profil: "plaque", alpha: 3, vitesse: 150, surface: 16 }],
    },
    {
      id: "planche",
      nom: { fr: "Une planche épaisse (profil très mauvais)", en: "A thick board (a very poor airfoil)" },
      description: {
        fr: "Une simple planche épaisse aux bords arrondis : elle décroche presque tout de suite, porte peu et traîne énormément. La forme du profil compte !",
        en: "A plain thick board with rounded edges: it stalls almost immediately, lifts poorly and drags enormously. Airfoil shape matters!",
      },
      liens: [],
      zoom: 1.5,
      ailes: [{ profil: "planche", alpha: 3, vitesse: 150, surface: 16 }],
    },
    {
      id: "deux-profils",
      nom: { fr: "Comparaison de 2 profils : symétrique et cambré", en: "Compare 2 airfoils: symmetrical and cambered" },
      description: {
        fr: "Même incidence, même vitesse, même surface : seule la forme change. Le profil cambré (bleu : NACA 0012 ; rouge : NACA 4412) porte plus à incidence égale, mais traîne davantage.",
        en: "Same angle, speed and area: only the shape changes. The cambered airfoil (blue: NACA 0012; red: NACA 4412) lifts more at equal angle but also drags more.",
      },
      liens: ["alpha", "vitesse", "surface"],
      ailes: [
        { profil: "naca0012", alpha: 4, vitesse: 150, surface: 16 },
        { profil: "naca4412", alpha: 4, vitesse: 150, surface: 16 },
      ],
    },
    {
      id: "trois-profils",
      nom: { fr: "Comparaison de 3 profils : mince, normal, épais", en: "Compare 3 airfoils: thin, regular, thick" },
      description: {
        fr: "Trois profils symétriques d'épaisseur 6 %, 12 % et 21 %. Le profil mince décroche tôt et brutalement, le profil épais décroche progressivement mais traîne plus.",
        en: "Three symmetrical airfoils, 6 %, 12 % and 21 % thick. The thin one stalls early and abruptly; the thick one stalls gradually but drags more.",
      },
      liens: ["alpha", "vitesse", "surface"],
      ailes: [
        { profil: "naca0006", alpha: 6, vitesse: 150, surface: 16 },
        { profil: "naca0012", alpha: 6, vitesse: 150, surface: 16 },
        { profil: "naca0021", alpha: 6, vitesse: 150, surface: 16 },
      ],
    },
    {
      id: "deux-ailes",
      nom: { fr: "Comparaison de 2 ailes : surfaces différentes", en: "Compare 2 wings: different areas" },
      description: {
        fr: "Même profil (NACA 2412), même incidence et même vitesse, mais une aile deux fois plus grande : la portance et la traînée doublent. Cochez « Figer la portance » sur les deux ailes puis changez l'incidence : la plus petite aile doit voler plus vite pour porter autant.",
        en: "Same airfoil (NACA 2412), same angle and speed, but one wing twice as large: lift and drag double. Tick “Freeze lift” on both wings then change the angle: the smaller wing must fly faster to lift as much.",
      },
      liens: ["alpha", "vitesse"],
      ailes: [
        { profil: "naca2412", alpha: 4, vitesse: 130, surface: 8 },
        { profil: "naca2412", alpha: 4, vitesse: 130, surface: 16 },
      ],
    },
  ];
  if (typeof module !== "undefined" && module.exports) module.exports = SCENARIOS;
  else root.ECOULEMENT_SCENARIOS = SCENARIOS;
})(typeof window !== "undefined" ? window : globalThis);
