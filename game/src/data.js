// SWARMWARD data: the Auric Steppe, its wheat towns and strips, the nine
// sorties of one locust season, the three swarm fronts, the refit catalog
// entries and the feats. Every count in the title is a length from here.

export const GAME_TITLE =
  "SWARMWARD: 9 sorties, 18 stages, 3 locust fronts, 16 refits, 20 feats — " +
  "spraying the Auric Steppe's wheat towns ahead of the swarm";

export const STEPPE = {
  name: "the Auric Steppe",
  widthM: 26000,
  depthM: 26000,
  riverName: "River Sarn",
  seasonName: "Locust Season, Year of the Amber Wing",
};

// Nine strips. x/z are metres east/north of the steppe centre. headingDeg is
// the runway direction you land on. Each town grows the wheat you protect.
export const AIRFIELDS = [
  { id: "vellum",   name: "Vellum Flats",  town: "Vellum",   x: -8200, z: -7600, headingDeg: 40,  lengthM: 900,  fuel: true,  depot: true },
  { id: "ostrel",   name: "Ostrel Strip",  town: "Ostrel",   x: -2600, z: -8800, headingDeg: 95,  lengthM: 760,  fuel: true,  depot: false },
  { id: "harra",    name: "Harra Field",   town: "Harra",    x: 3400,  z: -7200, headingDeg: 160, lengthM: 820,  fuel: false, depot: false },
  { id: "tessig",   name: "Tessig Down",   town: "Tessig",   x: 8600,  z: -4600, headingDeg: 75,  lengthM: 700,  fuel: true,  depot: false },
  { id: "brannock", name: "Brannock",      town: "Brannock", x: -6800, z: -1200, headingDeg: 20,  lengthM: 980,  fuel: true,  depot: true },
  { id: "sarnmouth",name: "Sarnmouth",     town: "Sarnmouth",x: 400,   z: -600,  headingDeg: 110, lengthM: 860,  fuel: true,  depot: false },
  { id: "kellmar",  name: "Kellmar",       town: "Kellmar",  x: 7200,  z: 1800,  headingDeg: 55,  lengthM: 780,  fuel: false, depot: false },
  { id: "highcombe",name: "Highcombe",     town: "Highcombe",x: -1800, z: 6800,  headingDeg: 130, lengthM: 1040, fuel: true,  depot: true },
  { id: "farwatch", name: "Farwatch",      town: "Farwatch", x: 5600,  z: 7600,  headingDeg: 85,  lengthM: 720,  fuel: false, depot: false },
];

export const airfieldById = (id) => AIRFIELDS.find((a) => a.id === id);

// Three swarm fronts roll south-to-north across the season. Each front is a
// wall of locusts: strips it has passed are closed, strips near it are at
// risk, and flying through it chews the aircraft up (see weather-front.js).
export const SWARM_FRONTS = [
  { id: "front1", name: "First Amber Front",  speedMps: 26, widthM: 2600, density: 0.55, startZ: -12500,
    brief: "A thin amber wall out of the southern pans. It will swallow the low strips first." },
  { id: "front2", name: "The Brannock Wall",  speedMps: 34, widthM: 3400, density: 0.75, startZ: -12800,
    brief: "Thicker, faster, hungry. Brannock's silos are already netted." },
  { id: "front3", name: "The Harvest Eater",  speedMps: 42, widthM: 4200, density: 0.95, startZ: -13000,
    brief: "The big one. Every strip south of the Sarn will close behind it." },
];

// Nine sorties, two stages each: spray a marked wheat block low with the boom
// on, then put the aircraft down at the destination strip before the front
// closes it. pay is scrip, the steppe's harvest currency.
export const SORTIES = [
  { id: "s1", front: "front1", from: "vellum", to: "ostrel", pay: 420, title: "First Dust over Vellum",
    stages: [
      { kind: "spray", label: "Spray the Vellum wheat block", x: -5600, z: -8200, radiusM: 650, coverPct: 70 },
      { kind: "land", label: "Land at Ostrel Strip", airfield: "ostrel" },
    ] },
  { id: "s2", front: "front1", from: "ostrel", to: "harra", pay: 480, title: "Ostrel's Green Circles",
    stages: [
      { kind: "spray", label: "Spray the Ostrel pivot circles", x: 600, z: -8600, radiusM: 700, coverPct: 70 },
      { kind: "land", label: "Land at Harra Field", airfield: "harra" },
    ] },
  { id: "s3", front: "front1", from: "harra", to: "brannock", pay: 560, title: "Run for Brannock",
    stages: [
      { kind: "spray", label: "Spray the Harra headland", x: 1200, z: -4200, radiusM: 650, coverPct: 75 },
      { kind: "land", label: "Land at Brannock before the front", airfield: "brannock" },
    ] },
  { id: "s4", front: "front2", from: "brannock", to: "sarnmouth", pay: 640, title: "Drums for Sarnmouth",
    stages: [
      { kind: "spray", label: "Spray the Sarn south bank", x: -2600, z: -2600, radiusM: 750, coverPct: 75 },
      { kind: "land", label: "Land at Sarnmouth", airfield: "sarnmouth" },
    ] },
  { id: "s5", front: "front2", from: "sarnmouth", to: "tessig", pay: 700, title: "Tessig in the Haze",
    stages: [
      { kind: "spray", label: "Spray the Tessig terraces", x: 5200, z: -5600, radiusM: 700, coverPct: 80 },
      { kind: "land", label: "Land at Tessig Down", airfield: "tessig" },
    ] },
  { id: "s6", front: "front2", from: "tessig", to: "kellmar", pay: 780, title: "The Kellmar Gamble",
    stages: [
      { kind: "spray", label: "Spray the Kellmar long fields", x: 8200, z: -800, radiusM: 750, coverPct: 80 },
      { kind: "land", label: "Land at Kellmar", airfield: "kellmar" },
    ] },
  { id: "s7", front: "front3", from: "kellmar", to: "highcombe", pay: 880, title: "North to Highcombe",
    stages: [
      { kind: "spray", label: "Spray the Highcombe slopes", x: 1800, z: 4200, radiusM: 800, coverPct: 80 },
      { kind: "land", label: "Land at Highcombe", airfield: "highcombe" },
    ] },
  { id: "s8", front: "front3", from: "highcombe", to: "farwatch", pay: 960, title: "Farwatch Perimeter",
    stages: [
      { kind: "spray", label: "Spray the Farwatch perimeter", x: 2600, z: 7600, radiusM: 800, coverPct: 85 },
      { kind: "land", label: "Land at Farwatch", airfield: "farwatch" },
    ] },
  { id: "s9", front: "front3", from: "farwatch", to: "highcombe", pay: 1200, title: "Last Light over the Sarn",
    stages: [
      { kind: "spray", label: "Spray the last standing wheat", x: 800, z: 5600, radiusM: 850, coverPct: 85 },
      { kind: "land", label: "Bring her home to Highcombe", airfield: "highcombe" },
    ] },
];

export const totalStages = () => SORTIES.reduce((n, s) => n + s.stages.length, 0);

// Sixteen refits bought with scrip between sorties. effect keys are read by
// the flight model, damage model and fuel plan, so every line is real.
export const REFITS = [
  { id: "engineTune",   name: "Engine tune",        cost: 300, slot: "engine",   effect: { power: 1.12 },        blurb: "+12% power for the climb out" },
  { id: "turbocharger", name: "Turbocharger",       cost: 750, slot: "engine",   effect: { power: 1.25 },        blurb: "+25% power, thirstier at full throttle" },
  { id: "intakeScreens",name: "Intake screens",     cost: 260, slot: "engine",   effect: { swarmEngine: 0.4 },   blurb: "Locusts clog the intake 60% slower" },
  { id: "bigHopper",    name: "Oversize hopper",    cost: 380, slot: "spray",    effect: { chemical: 1.6 },      blurb: "60% more spray chemical aboard" },
  { id: "fineNozzles",  name: "Fine-mist nozzles",  cost: 340, slot: "spray",    effect: { coverage: 1.35 },     blurb: "Each pass covers 35% more wheat" },
  { id: "boomGuards",   name: "Spray-boom guards",  cost: 220, slot: "spray",    effect: { swarmBoom: 0.35 },    blurb: "The boom shrugs off swarm strikes" },
  { id: "reinforcedGear",name: "Reinforced gear",   cost: 320, slot: "gear",     effect: { gearStrength: 1.8 },  blurb: "Firm arrivals stop bending the legs" },
  { id: "tundraTyres",  name: "Tundra tyres",       cost: 240, slot: "gear",     effect: { roughField: 0.5 },    blurb: "Half the damage from rough ground" },
  { id: "wingFences",   name: "Wing fences",        cost: 280, slot: "wing",     effect: { rollAuthority: 1.3 }, blurb: "Sharper roll, steadier in the murk" },
  { id: "leadingEdge",  name: "Armoured leading edge", cost: 420, slot: "wing", effect: { swarmWing: 0.4 },     blurb: "Wings take 60% less swarm chewing" },
  { id: "flapKit",      name: "Slotted flap kit",   cost: 360, slot: "flaps",    effect: { flapLift: 1.45 },     blurb: "Slower, shorter approaches" },
  { id: "bigTank",      name: "Long-range tank",    cost: 460, slot: "fuel",     effect: { fuel: 1.5 },          blurb: "50% more fuel for long diverts" },
  { id: "leanMixture",  name: "Lean-mixture kit",   cost: 300, slot: "fuel",     effect: { burn: 0.78 },         blurb: "Burns 22% less at cruise" },
  { id: "armouredScreen",name: "Armoured windscreen",cost: 350, slot: "screen",  effect: { swarmScreen: 0.3 },   blurb: "Keeps the glass clear in the swarm" },
  { id: "gpsGuide",     name: "GPS spray guide",    cost: 520, slot: "avionics", effect: { guide: true },        blurb: "Paints the spray line on the HUD" },
  { id: "recorderPro",  name: "Recorder pro",       cost: 200, slot: "avionics", effect: { recorder: 2 },        blurb: "Double-rate flight recorder trace" },
];

// Twenty feats: the season remembers how you flew, not just that you landed.
export const FEATS = [
  { id: "firstSpray",   name: "First Dust",        hint: "Complete your first spray stage" },
  { id: "fullCover",    name: "Wall to Wall",      hint: "Reach 100% coverage on a spray block" },
  { id: "lowPass",      name: "Crop Height",       hint: "Spray below 25 m for a full pass" },
  { id: "greased",      name: "Greased It",        hint: "Land with a sink rate under 0.6 m/s" },
  { id: "centreline",   name: "On the Numbers",    hint: "Touch down within 3 m of the centreline" },
  { id: "shortField",   name: "Short Field Artist",hint: "Stop in the first third of the strip" },
  { id: "pushThrough",  name: "Through the Amber", hint: "Push through a swarm front and land" },
  { id: "wiseDivert",   name: "The Wise Divert",   hint: "Divert around a closed strip and land" },
  { id: "dryTanks",     name: "On Fumes",          hint: "Land with under 8% fuel remaining" },
  { id: "fullTanks",    name: "Plenty in Hand",    hint: "Land with over 60% fuel remaining" },
  { id: "noDamage",     name: "Not a Scratch",     hint: "Finish a sortie with no part damage" },
  { id: "limpHome",     name: "Limped Home",       hint: "Land with a part below 35% health" },
  { id: "front1Done",   name: "First Front Beaten",hint: "Finish all three sorties of front one" },
  { id: "front2Done",   name: "Wall Climber",      hint: "Finish all three sorties of front two" },
  { id: "seasonDone",   name: "Harvest Saved",     hint: "Finish all nine sorties of the season" },
  { id: "richSeason",   name: "Scrip Baron",       hint: "Hold 2,000 scrip at once" },
  { id: "fullyRefit",   name: "Ship of Theseus",   hint: "Own eight refits at once" },
  { id: "gradeA",       name: "Textbook",          hint: "Earn an A landing grade" },
  { id: "threeA",       name: "Check Pilot",       hint: "Earn three A landing grades" },
  { id: "nightOwl",     name: "Last Light",        hint: "Finish the final sortie" },
];

export const AIRCRAFT = {
  name: "Amberwing Duster",
  registration: "SW-9",
  cruiseKts: 118,
  stallKts: 52,
  maxKts: 168,
  fuelCapacityL: 320,
  chemicalCapacityL: 420,
};
