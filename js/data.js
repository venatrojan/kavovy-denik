'use strict';

// ==================== 3. CONSTANTS & PRELOADED DATA ====================
const STORAGE_KEY = 'kavovy_denik_v7';
const DEFAULT_MODEL = 'gemini-3.5-flash';
const GEMINI_MODELS = [
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (doporučeno)' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (rychlý, slabší)' }
];

// Konkrétní chuťové tóny (z nich se počítá profil u baristy)
const TONE_TAGS = ['Peckoviny', 'Bobuloviny', 'Citrus', 'Tropické', 'Květinové', 'Čajové', 'Karamel', 'Čokoládové', 'Ořechy', 'Kvašené', 'Ovocné'];
// Celkový dojem
const FEEL_TAGS = ['Sladké', 'Šťavnaté', 'Čisté', 'Ploché', 'Svíravé'];
const TASTE_TAGS = [...TONE_TAGS, ...FEEL_TAGS];

const BALANCE_MAP = {
  '-2': { label: 'Moc kyselé', advice: 'Podextrahované. Uber 1–2 kliky na Timemore C3S PRO nebo zvedni teplotu vody.' },
  '-1': { label: 'Mírně kyselé', advice: 'Lehce podextrahované. Uber 1 klik nebo prodluž bloom.' },
  '0':  { label: 'Vyvážené', advice: 'Ideální extrakce. Recept si můžeš označit jako vítězný.' },
  '1':  { label: 'Mírně hořké', advice: 'Lehce přeextrahované. Přidej 1 klik nebo sniž teplotu o 2 °C.' },
  '2':  { label: 'Moc hořké', advice: 'Přeextrahované. Přidej 2 kliky, sniž teplotu a omez kroužení.' }
};

const EQUIPMENT_DATA = {
  grinder: 'Timemore C3S PRO (1 celá otáčka = 12 kliků)',
  ranges: [
    { label: 'Malá V60 (16 g)', value: '16–18 kl. (5nálev: 20 kl.)' },
    { label: 'Termoska (30 g)', value: '19–21 kliků' },
    { label: 'Cold brew', value: '20–24 kliků' }
  ],
  accessories: 'Hario V60 (velikost 02), klasické Hario filtry, termoska (filtrování rovnou do ní).',
  preferences: 'Výraznější, sladké, šťavnaté a dobře pitelné profily (kofermenty, naturálky, ovocno-čajové). Promyté kávy fungují nejlépe na velký batch do termosky.',
  principles: [
    'Termoska: Po dotečení lehce zakroužit a před zašroubováním nechat 2–3 minuty otevřenou.',
    'Konec extrakce: Stopky zastavit po zmizení hladiny vody a odkrytí mokrého lůžka.',
    'Kofein: 30g dávka světlé arabiky do termosky má cca 250–350 mg kofeinu (~10 mg/g).'
  ]
};

// Žádné kávy v kódu: nový uživatel začíná prázdný, tvoje kávy jsou v cloudu
const DEFAULT_COFFEES = [];

// Dva obecné startovní recepty pro nové uživatele (tvoje vlastní jsou v cloudu)
const DEFAULT_RECIPES = [
  {
    id: 'rec-v60-3pour',
    name: 'Malá V60 – 3nálevový recept',
    shortName: 'V60 3nálev',
    method: 'V60',
    dose: 16,
    water: 250,
    temp: 94,
    clicks: 17,
    targetTime: '2:20',
    isThermos: false,
    steps: [
      { timeSec: 0, targetG: 50, text: '0:00 Bloom 50 g + spin' },
      { timeSec: 40, targetG: 150, text: '0:40 Dolít do 150 g' },
      { timeSec: 80, targetG: 250, text: '1:20 Dolít do 250 g + spin' }
    ]
  },
  {
    id: 'rec-thermos-4pour',
    name: 'Termoska – 4nálevový recept 1:15',
    shortName: 'Termoska 1:15',
    method: 'Termoska',
    dose: 30,
    water: 450,
    temp: 95,
    clicks: 19,
    targetTime: '3:00',
    isThermos: true,
    steps: [
      { timeSec: 0, targetG: 80, text: '0:00 Bloom 80 g + lžička' },
      { timeSec: 40, targetG: 180, text: '0:40 Dolít do 180 g' },
      { timeSec: 90, targetG: 300, text: '1:30 Dolít do 300 g' },
      { timeSec: 130, targetG: 450, text: '2:10 Dolít do 450 g' }
    ]
  }
];
