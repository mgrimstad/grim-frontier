// Vesper, the second star system: every number and name. Rules: claude/vesper-rules.md; numbers: claude/vesper-numbers.md
// (tuned in step 1: Perpetua glass x1.4, worlds x1.4, colony buildings x1.25, Heart and Engine 60K ring metal, against the real economy in vsim.js with tools/test/vbot.mjs). No DOM here: the playtime bot runs it in Node.
export const SYSTEM = 'vesper';
export const START = { glass: 400, science: 0, awake: 7, sleepers: 400 };
export const STORAGE = { base: 3, perCist: 0.15 };            // hours things keep running while away
export const DAY_HOURS = 2;                                     // Solace turns once every 2 hours (looks only)
export const CAP_RES = ['basic'];
// Solace's buildings. cost x growth^(level-1) (^level for Workshop and Commons, which start at 0)
export const BUILD = {
  home:   { name: 'First Dome', max: 20, cost: 55, growth: 1.5, homes: 20, basic: 1, desc: 'Homes for the sleepers, and a faster waking.' },
  glass:  { name: 'Glassworks', max: 20, cost: 35, growth: 1.46, glass: 39, scale: 1.12, power: 3, crew: 5, basic: 1, desc: 'Melts Solace sand into glass. Glass pays for almost everything.' },
  grow:   { name: 'Grow Dome', max: 20, cost: 42, growth: 1.45, feeds: 39, power: 2, crew: 4, basic: 1, desc: 'Crop racks under glass. Food for the people of Solace.' },
  cist:   { name: 'Cisterns', max: 20, cost: 48, growth: 1.45, feeds: 39, power: 2, basic: 1, desc: 'Water from the deep ice, and storage that keeps things running while you are away.' },
  hearth: { name: 'Hearth', max: 20, cost: 48, growth: 1.45, makes: 8, basic: 1, desc: 'The Ark\'s small reactor, now the city\'s power plant.' },
  field:  { name: 'Landing Field', max: 4, cost: 340, growth: 14, desc: 'Pads for the Dropships. One pad is one launch at a time.' },
  beacon: { name: 'Beacon', max: 10, cost: 280, growth: 2.2, base: 2, per: 1, desc: 'Flight control. Each level lets one more Hauler fly.' },
  work:   { name: 'Workshop', max: 10, cost: 670, growth: 2.3, cheaper: 0.03, half: 1, desc: 'Better tools: upgrades cost less.' },
  park:   { name: 'Commons', max: 10, cost: 550, growth: 2.3, boost: 0.05, half: 1, desc: 'A park and a market under glass. Everything made on every world goes up.' },
};
export const BUILD_ORDER = ['home', 'glass', 'grow', 'cist', 'hearth', 'field', 'beacon', 'work', 'park'];
export const ARK_PIECES = ['home', 'hearth', 'cist', 'beacon'];   // landed by Dropship from Skydock, free (the mirror and Skydock stay up)
export const WAKE = { perHourPerDome: 0.37, births: 0.03 };
export const PEOPLE = { aboard: 40000, staying: 5000 };
export const SHIPS = {
  drop: { padMin: 25, sleepers: 25 },
  scout: { cost: 250, growth: 1.75, max: 10, science: 78, deep: 1.175 },
  hauler: { cost: 4400, growth: 1.5, max: 12, perWorld: 3 },
  mirror: { cost: 48000, growth: 1.12, max: 10 },
};
// main research: [name, path, act, does, fx]
export const RESEARCH = [
  ['Sand Sorting', 'City', 1, 'Glassworks +15%', { glass: 0.15 }], ['Scout Surveys', 'Worlds', 1, 'Scouts can orbit Solace (2)', { scouts: 2 }],
  ['Soil Tests', 'Life', 1, 'Grow Dome +15%', { food: 0.15 }], ['Second Pad', 'Flight', 1, 'Landing Field to level 2', { pads: 2 }],
  ['Glass Frames', 'City', 1, 'Buildings to level 10', { cap: 10 }], ['Air Tests', 'Life', 1, 'See weather coming a day ahead', { airtest: 1 }],
  ['Long Eyes', 'Worlds', 1, 'Scout science +20%', { sci: 0.2 }], ['Reusable Drops', 'Flight', 1, 'Everything you launch costs 5% less', { ship: 0.05 }],
  ['Warm Sleep', 'Life', 2, 'Sleepers wake 30% faster', { wake: 0.3 }], ['Second Furnace', 'City', 2, 'Glassworks +20%', { glass: 0.2 }],
  ['Haulers', 'Flight', 2, 'Hauler ships', { haul: 1 }], ['World Landings', 'Worlds', 2, 'Land on Fornax', { world: 1 }],
  ['Deep Wells', 'Life', 2, 'Cisterns make 20% more water', { water: 0.2 }], ['Taller Domes', 'City', 2, 'Buildings to level 15', { cap: 15 }],
  ['Field Trips', 'Worlds', 2, 'Expeditions: long jobs for Scouts', { exp: 1 }], ['Flight Deck', 'Flight', 2, 'Beacon to level 5', { beacon: 5 }],
  ['Light Farms', 'City', 2, 'Grow Dome +20%', { food: 0.2 }], ['Floating Cities', 'Worlds', 2, 'Land on Nerea', { world: 2 }],
  ['Storm Shutters', 'Life', 2, 'Dust storms cost half as much', { shutters: 1 }], ['Bigger Holds', 'Flight', 2, 'Haulers carry 2 loads', { loads: 2 }],
  ['Standing Routes', 'Flight', 3, 'Haulers repeat trips by themselves', { route: 1 }], ['Cloud Cities', 'Worlds', 3, 'Land on Halcyon', { world: 3 }],
  ['Smart Glass', 'City', 3, 'Buildings use 15% less power', { power: 0.15 }], ['Third Pad', 'Flight', 3, 'Landing Field to level 3', { pads: 3 }],
  ['Hanging Gardens', 'City', 3, 'Families grow 20% faster', { birth: 0.2 }], ['Ice Cities', 'Worlds', 3, 'Land on Umbra', { world: 4 }],
  ['Grand Domes', 'City', 3, 'Buildings to level 20', { cap: 20 }], ['Busy Skies', 'Flight', 3, 'Beacon to level 10', { beacon: 10 }],
  ['Long Haulers', 'Flight', 4, 'Haulers carry 4 loads', { loads: 4 }], ['Night Shift', 'City', 4, 'Glassworks +20%', { glass: 0.2 }],
  ['Night Markets', 'City', 4, 'Commons works 50% better', { park: 0.5 }], ['Far Scouts', 'Worlds', 4, 'Scout science +25%', { sci: 0.25 }],
  ['First Forests', 'Life', 4, 'All four bars fill 25% faster', { bars: 0.25 }], ['Quick Pads', 'Flight', 4, 'Pads are free again 20% sooner', { padfast: 0.2 }],
  ['Parts Line', 'Flight', 4, 'Half the pads keep lifting parts while you\u2019re away', { line: 1 }], ['Weather Watch', 'Life', 4, 'Storms no longer cut power, and ring light lasts 2 hours longer', { watch: 1 }],
  ['Glass Down', 'Life', 4, 'Cranes take the glass off Solace', { lift: 1 }], ['Open-air Town', 'City', 4, 'The First Dome grows on as New Town', { town: 1 }],
  ['Hull Frames', 'Life', 5, 'Perpetua: the Frame', { stage: 2 }], ['Heavy Frames', 'Flight', 5, 'Perpetua parts cost 10% less', { part: 0.1 }],
  ['Fourth Pad', 'Flight', 5, 'Landing Field to level 4', { pads: 4 }], ['Long Windows', 'City', 5, 'Perpetua: the Glass', { stage: 3 }],
  ['Clear Casting', 'City', 5, 'Glassworks +25%', { glass: 0.25 }], ['Deep Survey', 'Worlds', 5, 'Scout science +25%', { sci: 0.25 }],
  ['Sealed Weather', 'Worlds', 5, 'Perpetua: Sea and Sky', { stage: 4 }], ['Fast Haulers', 'Flight', 5, 'Hauler trips 20% shorter', { fast: 0.2 }],
  ['Fitted Decks', 'City', 5, 'Work inside Perpetua costs 15% less', { live: 0.15 }], ['Living Soil', 'Worlds', 5, 'Perpetua: Land and City', { stage: 5 }],
  ['Family Housing', 'Life', 5, 'Families grow 30% faster', { birth: 0.3 }], ['Algae Walls', 'Life', 5, 'Air works and Water works +10%', { algae: 0.1 }],
  ['Star Drive', 'Flight', 5, 'Perpetua: Heart and Engine', { stage: 6 }], ['Sunline', 'City', 5, 'Fields +10%', { sunline: 0.1 }],
  ['Closed Loops', 'Life', 5, 'Cut the cord', { cord: 1 }], ['Star Charts', 'Worlds', 5, 'Picks the next star. Needed to leave', { charts: 1 }],
].map(([name, path, act, does, fx], i) => ({ id: 'r' + i, name, path, act, does, fx }));
export const ADD_FX = new Set(['glass', 'food', 'water', 'sci', 'wake', 'birth', 'power', 'ship', 'park', 'bars', 'live', 'part', 'padfast', 'fast', 'algae', 'sunline']);
export const RES_PRICE = { first: 59, growth: 1.1, act4: [12000, 1.1], act5: [13000, 1.15] };
export const ACTS = ['Arrive', 'Settle', 'Reach out', 'Open the sky', 'Perpetua'];
export const EXPEDITIONS = {
  hours: 8, boost: 0.03, list: [
    ['solace', 'The Old Shoreline', 'A beach with no sea, 900 km long'], ['solace', 'The Glass Field', 'Sand melted flat by one ancient impact'],
    ['fornax', 'The Long Rift', 'Molten rock runs 300 km without cooling'], ['fornax', 'The Cold Side', 'The only ground here a boot could stand on'],
    ['nerea', 'The Storm Wall', 'A storm that has not moved in a century'], ['nerea', 'The Deep Shelf', 'Eleven kilometres down, and still not the bottom'],
    ['halcyon', 'The Ring Gap', 'A clean lane swept through the rings by one small moon'], ['halcyon', 'The Cloud Floor', 'How deep the clouds go before they turn solid'],
    ['umbra', 'The Ice Cliffs', 'Four kilometres high, and creeping a metre a day'], ['umbra', 'The Black Lake', 'A lake under 4 km of ice'],
  ],
};
export const ORDER = ['fornax', 'nerea', 'halcyon', 'umbra'];
// the four worlds. out: what the output building makes; globe: one load; trip: minutes there and back
export const WORLDS = {
  fornax:  { name: 'Fornax', cost: 91000, people: 330, out: 'glass', rate: 1200, globe: 2200, trip: 40, research: 1, tag: 'Molten world', give: 'Glass, and sun mirrors',
    names: ['Shade House', 'Crucible', 'Mirror Foundry', 'Heat Tap'], place: 14600, first: 420,
    wr: [['Heat Taps', 'Opens the Heat Tap', { open: 3 }], ['Basalt Forms', 'Fornax buildings to level 3', { cap: 3 }], ['Mirror Casting', 'Opens the Mirror Foundry: sun mirrors', { open: 2 }], ['Deep Crucible', 'Fornax glass +25%', { out: 0.25 }], ['Twin Furnaces', 'Fornax buildings to level 5', { cap: 5 }], ['Long Pour', 'The proof: cast a window 100 m long', { proof: 1 }]],
    proof: { name: 'Long Pour', what: 'One window cast 100 m long', glass: 160000, ring: 0, fuel: 0, opens: 3 } },
  nerea:   { name: 'Nerea', cost: 182000, people: 440, out: 'food', rate: 420, globe: 1200, trip: 50, research: 2, tag: 'Ocean world', give: 'Food, and the Life bar',
    names: ['Float City', 'Kelp Farm', 'Reef Lab', 'Tide Turbines'], place: 21400, first: 620,
    wr: [['Tide Locks', 'Opens the Tide Turbines', { open: 3 }], ['Deep Moorings', 'Nerea buildings to level 3', { cap: 3 }], ['Seed Banks', 'Opens the Reef Lab: the Life bar', { open: 2 }], ['Cold Currents', 'Nerea food +25%', { out: 0.25 }], ['Storm Hulls', 'Nerea buildings to level 5', { cap: 5 }], ['Sealed Sea', 'The proof: a closed tank that feeds itself', { proof: 1 }]],
    proof: { name: 'Sealed Sea', what: 'A closed tank that feeds itself', glass: 200000, ring: 400, fuel: 0, opens: 4 } },
  halcyon: { name: 'Halcyon', cost: 322000, people: 580, out: 'ring', rate: 70, globe: 260, trip: 75, research: 3, tag: 'Ringed giant', give: 'Ring metal, and the Air bar',
    names: ['Drift City', 'Ring Miner', 'Air Siphon', 'Storm Masts'], place: 30400, first: 900,
    wr: [['Lightning Rods', 'Opens the Storm Masts', { open: 3 }], ['Stronger Cells', 'Halcyon buildings to level 3', { cap: 3 }], ['Cloud Seeding', 'Opens the Air Siphon: the Air bar', { open: 2 }], ['Ring Nets', 'Ring metal +25%', { out: 0.25 }], ['High Moorings', 'Halcyon buildings to level 5', { cap: 5 }], ['Spin Test', 'The proof: spin a full-size hull frame', { proof: 1 }]],
    proof: { name: 'Spin Test', what: 'A full-size hull ring, spun until it carries its own weight', glass: 240000, ring: 1500, fuel: 0, opens: 2 } },
  umbra:   { name: 'Umbra', cost: 532000, people: 760, out: 'fuel', rate: 40, globe: 200, trip: 100, water: 420, research: 4, tag: 'Frozen world', give: 'Star fuel, water, and the Seas bar',
    names: ['Ice City', 'Deep Drill', 'Melt Shaft', 'Quiet Array'], place: 40500, first: 1300,
    wr: [['Quiet Skies', 'Opens the Quiet Array', { open: 3 }], ['Warm Footings', 'Umbra buildings to level 3', { cap: 3 }], ['Ice Runs', 'Opens the Melt Shaft: the Seas bar', { open: 2 }], ['Deep Bores', 'Star fuel +25%', { out: 0.25 }], ['Cold Steel', 'Umbra buildings to level 5', { cap: 5 }], ['First Light', 'The proof: run a star fuel reactor', { proof: 1 }]],
    proof: { name: 'First Light', what: 'A star fuel reactor run without a stop', glass: 300000, ring: 1000, fuel: 300, opens: 6 } },
};
export const PLACE_TEXT = ['Homes for 80 people a level', 'Makes this world\u2019s goods', '', '+8% output a level'];
export const PLACES = { levels: 5, start: 2, growth: 1.62, helper: 0.08, homes: 80, ringFrom: 4, ringShare: 0.04, crew: 5 };
export const RANKS = [[2, 'Outpost'], [7, 'Settlement'], [13, 'Colony'], [18, 'City']];
export const WORLD_RES_GROWTH = 1.55;
export const PROOF_HOURS = 12;
export const BARS = { need: 1150, perHour: 2.4, keys: ['warmth', 'seas', 'air', 'life'], names: { warmth: 'Warmth', seas: 'Seas', air: 'Air', life: 'Life' },
  from: { seas: 'umbra', air: 'halcyon', life: 'nerea' }, glassDownHours: 2 };
export const NEW_TOWN = { levels: 10, cost: 44000, growth: 1.3, homes: 450 };
export const SKYDOCK = [
  { name: 'Dock', does: 'Ships load here' },
  { name: 'Depot', does: 'Holds ring metal and star fuel; Haulers turn round 15% faster', glass: 60000, ring: 0, fuel: 0, needs: 'fornax' },
  { name: 'Fuel Farm', does: 'Haulers burn star fuel: trips 25% shorter', glass: 180000, ring: 1800, fuel: 300, needs: 'umbra' },
  { name: 'Slipway', does: 'Perpetua can be started. Two parts in the air at once', glass: 210000, ring: 3000, fuel: 900, needs: 'umbra' },
  { name: 'Great Yard', does: 'Four parts in the air at once', glass: 500000, ring: 20000, fuel: 4000, needs: 'umbra' },
];
export const LANES = [0, 0, 0, 2, 4], SET_MIN = 25;
export const PERPETUA = [
  { name: 'The Yard', parts: 8, glass: 245000, ring: 18000, fuel: 0, proof: null, dock: 4, homes: 0, look: 'The dock belt itself, with a gold yard ring each side' },
  { name: 'The Frame', parts: 12, glass: 574000, ring: 63000, fuel: 0, proof: 'halcyon', dock: 4, homes: 0, look: 'Ribs and beams run out both ways from the belt, 8 km in all' },
  { name: 'The Glass', parts: 12, free: 4, glass: 679000, ring: 40500, fuel: 0, proof: 'fornax', dock: 4, homes: 0, open: 1, look: 'Thick hull, windows and glass bow closed. Dark inside' },
  { name: 'Sea and Sky', parts: 14, glass: 770000, ring: 45000, fuel: 6000, proof: 'nerea', dock: 5, homes: 0, look: 'The light line comes on over bare soil and the first water' },
  { name: 'Land and City', parts: 14, glass: 910000, ring: 45000, fuel: 9000, proof: null, dock: 5, homes: 6000, look: 'Green land inside, blocks on the hull' },
  { name: 'Heart and Engine', parts: 12, glass: 1120000, ring: 60000, fuel: 60000, proof: 'umbra', dock: 5, homes: 0, look: 'Stern and seven engines. The last yard ring leaves' },
];
export const INSIDE = {
  order: ['Power core', 'Ice store', 'Air works', 'Water works', 'Fields', 'Streets'],
  after: { 'Power core': 1, 'Ice store': 2, 'Air works': 4, 'Water works': 4, 'Fields': 5, 'Streets': 5 },
  makes: { 'Power core': { power: 10000 }, 'Ice store': { water: 6000 }, 'Air works': { air: 6000 }, 'Water works': { food: 4000, water: 4000 }, 'Fields': { food: 6000, air: 4000 }, 'Streets': { homes: 10000 } },
  levels: 5, need: 4, cost: 19350, growth: 1.351, full: 40000, keys: ['power', 'water', 'air', 'food', 'homes'],
};
export const CORD_HOURS = 24;
export const TRIP = { hours: 24, devMin: 2, surveyHours: 2, surveyFrom: 3, sci: 50, all: 250, burns: [6, 18], turn: 12, worlds: ['solace', 'fornax', 'nerea', 'halcyon', 'umbra'], sites: ['plain', 'mountain', 'canyon'] };
export const SITE_NAMES = { plain: 'Open plain', mountain: 'Mountain foot', canyon: 'Canyon' };
export const WEATHER = { dust: [48, 72], meteor: [72, 96], light: [96, 96], free: 48 };
// missions: [id, group, text]. Checks live in vsim.js
export const MISSIONS = [
  ['wake', 'Arrive', 'Wake up'], ['dock', 'Arrive', 'Open Skydock'], ['dome', 'Arrive', 'Land the First Dome'], ['hearth', 'Arrive', 'Light the Hearth'], ['g500', 'Arrive', 'Make 500 glass'], ['harvest', 'Arrive', 'First harvest'], ['scout', 'Arrive', 'Launch a Scout'], ['p50', 'Arrive', '50 awake'],
  ['alldown', 'Settle', 'Everyone down from the Ark'], ['pad2', 'Settle', 'Second pad'], ['p200', 'Settle', '200 awake'], ['g5k', 'Settle', 'Make 5,000 glass'], ['hauler', 'Settle', 'First Hauler'], ['exp1', 'Settle', 'First expedition'], ['p400', 'Settle', '400 awake'], ['depot', 'Settle', 'Build the Depot'],
  ['route', 'Reach out', 'Set a standing route'], ['p600', 'Reach out', '600 people'], ['mir2', 'Reach out', 'Two mirrors up'], ['h5', 'Reach out', '5 Haulers flying'], ['park5', 'Reach out', 'Commons level 5'], ['fuelfarm', 'Reach out', 'Build the Fuel Farm'], ['worlds4', 'Reach out', 'All four worlds settled'], ['p1500', 'Reach out', '1,500 people'], ['slip', 'Reach out', 'Build the Slipway'],
  ['mir10', 'Open the sky', 'Ten mirrors up'], ['rain', 'Open the sky', 'First rain'], ['bars', 'Open the sky', 'All four bars full'], ['down', 'Open the sky', 'Glass down'], ['town', 'Open the sky', 'New Town'], ['p2500', 'Open the sky', '2,500 people'], ['exp10', 'Open the sky', 'All ten expeditions'], ['yard', 'Open the sky', 'Build the Great Yard'],
  ['st1', 'Perpetua', 'The Yard'], ['st2', 'Perpetua', 'The Frame'], ['st3', 'Perpetua', 'The Glass'], ['inside1', 'Perpetua', 'First work inside'], ['st4', 'Perpetua', 'Sea and Sky'], ['st5', 'Perpetua', 'Land and City'], ['p10k', 'Perpetua', '10,000 people'], ['st6', 'Perpetua', 'Heart and Engine'], ['p45k', 'Perpetua', '45,000 people'], ['cord', 'Perpetua', 'Cut the cord'], ['leave', 'Perpetua', 'Leave Vesper'],
  ['f1', 'fornax', 'Land on Fornax'], ['f2', 'fornax', 'Open the Heat Tap'], ['f3', 'fornax', 'Become a Settlement'], ['f4', 'fornax', 'Cast the first mirror'], ['f5', 'fornax', 'Become a Colony'], ['f6', 'fornax', 'The Long Pour'], ['f7', 'fornax', 'Become a City'],
  ['n1', 'nerea', 'Land on Nerea'], ['n2', 'nerea', 'Start the Tide Turbines'], ['n3', 'nerea', 'Feed 1,000 people'], ['n4', 'nerea', 'Open the Reef Lab'], ['n5', 'nerea', 'Become a Colony'], ['n6', 'nerea', 'The Sealed Sea'], ['n7', 'nerea', 'Become a City'],
  ['h1', 'halcyon', 'Hang the first platform'], ['h2', 'halcyon', 'Raise the Storm Masts'], ['h3', 'halcyon', '5,000 ring metal home'], ['h4', 'halcyon', 'Start the Air Siphon'], ['h5c', 'halcyon', 'Become a Colony'], ['h6', 'halcyon', 'The Spin Test'], ['h7', 'halcyon', 'Become a City'],
  ['u1', 'umbra', 'Land on Umbra'], ['u2', 'umbra', 'Open the Quiet Array'], ['u3', 'umbra', 'First 500 star fuel'], ['u4', 'umbra', 'Open the Melt Shaft'], ['u5', 'umbra', 'Become a Colony'], ['u6', 'umbra', 'First Light'], ['u7', 'umbra', 'Become a City'],
];
export const BIG_MISSIONS = new Set(['f3', 'f5', 'f7', 'n5', 'n7', 'h5c', 'h7', 'u5', 'u7', 'f6', 'n6', 'h6', 'u6', 'st1', 'st2', 'st3', 'st4', 'st5', 'st6', 'rain', 'down', 'cord']);
export const COLORS = { glass: '#c4dde2', science: '#8fa8d0', people: '#dcbca4', food: '#a3b878', water: '#8fc0d8', ring: '#d0ccc0', fuel: '#d8a44a', power: '#e8c070' };
export const RES_NAME = { glass: 'glass', science: 'science', ring: 'ring metal', fuel: 'star fuel' };
