// Everything the shops sell, every weapon and every vehicle. Prices are in pounds.
export const WEAPONS = {
  fists: { slot: 1, name: 'Fists', melee: true, dmg: 14, rate: 0.42, range: 1.9 },
  bat: { slot: 2, name: 'Cricket bat', melee: true, dmg: 34, rate: 0.6, range: 2.3 },
  pistol: { slot: 3, name: 'Bulldog 9mm', ammo: '9mm', mag: 12, dmg: 26, rate: 0.22, spread: 0.008, range: 90, reload: 1.1 },
  smg: { slot: 4, name: 'Bexley SMG', ammo: '9mm', mag: 30, dmg: 17, rate: 0.08, spread: 0.022, range: 70, auto: true, reload: 1.6 },
  shotgun: { slot: 5, name: 'Thames 12-bore', ammo: 'shells', mag: 6, dmg: 13, pellets: 8, rate: 0.75, spread: 0.055, range: 34, reload: 2 },
  rifle: { slot: 6, name: 'Regent rifle', ammo: 'rifle', mag: 20, dmg: 40, rate: 0.14, spread: 0.006, range: 160, auto: true, reload: 1.9 },
  spray: { slot: 7, name: 'Spray paint' },
};
export const SLOTS = Object.keys(WEAPONS);

export const ITEMS = {
  pistol: { name: 'Bulldog 9mm', price: 250, weapon: 'pistol', look: 'pistol' },
  smg: { name: 'Bexley SMG', price: 900, weapon: 'smg', look: 'smg' },
  shotgun: { name: 'Thames 12-bore', price: 700, weapon: 'shotgun', look: 'shotgun' },
  rifle: { name: 'Regent rifle', price: 1800, weapon: 'rifle', look: 'rifle' },
  ammo9: { name: '9mm ammo x36', price: 40, ammo: ['9mm', 36], look: 'ammo', col: 0xc9a227 },
  ammoShell: { name: '12-bore shells x18', price: 50, ammo: ['shells', 18], look: 'ammo', col: 0xb3202a },
  ammoRifle: { name: 'Rifle ammo x40', price: 80, ammo: ['rifle', 40], look: 'ammo', col: 0x3f6b3a },
  vest: { name: 'Light vest', price: 200, armour: 50, look: 'vest', col: 0x34495e },
  plate: { name: 'Plate armour', price: 450, armour: 100, look: 'vest', col: 0x1d2126 },
  bandage: { name: 'Bandages', price: 15, med: 'bandage', look: 'med', col: 0xf4efe4 },
  painkillers: { name: 'Painkillers', price: 25, med: 'painkillers', look: 'bottle', col: 0xf28c28 },
  kit: { name: 'Health kit', price: 50, med: 'kit', look: 'kit', col: 0xffffff },
  adrenaline: { name: 'Adrenaline shot', price: 60, boost: 30, look: 'bottle', col: 0x3fa7d6 },
  bat: { name: 'Cricket bat', price: 50, weapon: 'bat', look: 'bat' },
  crowbar: { name: 'Crowbar', price: 60, tool: 'crowbar', look: 'crowbar' },
  drill: { name: 'Vault drill', price: 300, tool: 'drill', look: 'drill' },
  spray: { name: 'Spray paint', price: 10, paint: 500, look: 'spray', col: 0xe5383b },
  sandwich: { name: 'Meal deal', price: 5, food: 15, look: 'food', col: 0xd9a566 },
  tea: { name: 'Cup of tea', price: 2, food: 8, look: 'cup', col: 0xf2f2f2 },
  crisps: { name: 'Crisps', price: 1, food: 5, look: 'food', col: 0x2f8f5b },
  pint: { name: 'Pint', price: 6, food: 10, look: 'cup', col: 0xd98e1f },
  pie: { name: 'Pie and mash', price: 12, food: 35, look: 'food', col: 0xb9752f },
  chips: { name: 'Fish and chips', price: 9, food: 30, look: 'food', col: 0xe8b64c },
  suit: { name: 'Tailored suit', price: 120, outfit: 'suit', look: 'clothes', col: 0x2b2d42 },
  tracksuit: { name: 'Tracksuit', price: 30, outfit: 'tracksuit', look: 'clothes', col: 0x3a6ea5 },
  parka: { name: 'Parka', price: 45, outfit: 'parka', look: 'clothes', col: 0x5b6236 },
};
export const MEDS = { bandage: 25, painkillers: 40, kit: 100 };
export const OUTFITS = { jumpsuit: 0xe8731a, suit: 0x2b2d42, tracksuit: 0x3a6ea5, parka: 0x5b6236 };
export const SPRAY_COLOURS = [0xe5383b, 0x1d9bf0, 0xffd60a, 0x2dc653, 0xff5fa2, 0xffffff, 0x111111];

export const SHOPS = {
  guns: { label: 'GUNS & AMMO', names: ['Crown & Barrel', 'Eastgate Arms', 'Hound & Hammer'], col: 0x31473a, sells: ['pistol', 'smg', 'shotgun', 'rifle', 'bat', 'ammo9', 'ammoShell', 'ammoRifle', 'vest', 'plate'], till: 320 },
  pharmacy: { label: 'PHARMACY', names: ['Pillbox Pharmacy', 'Greencross Chemist', 'Wellspring Pharmacy'], col: 0x1f7a4d, sells: ['bandage', 'painkillers', 'kit', 'adrenaline', 'bandage', 'kit'], till: 180 },
  corner: { label: 'OFF LICENCE', names: ['Bob\'s Corner Shop', 'Late & Local', 'Mile End Minimart', 'Pennywise News'], col: 0x8c2f39, sells: ['sandwich', 'crisps', 'tea', 'spray', 'bandage', 'spray'], till: 120 },
  hardware: { label: 'HARDWARE', names: ['Nuts & Bolts', 'Tooley\'s Tools'], col: 0x9a5b13, sells: ['crowbar', 'drill', 'spray', 'bat', 'spray', 'spray'], till: 160 },
  clothes: { label: 'TAILOR', names: ['Savoy Threads', 'Second Row Clothing'], col: 0x35305c, sells: ['suit', 'tracksuit', 'parka'], till: 200 },
  pub: { label: 'PUB', names: ['The Drunken Raven', 'The Crooked Crown', 'The Lamplighter'], col: 0x223b2c, sells: ['pint', 'pie', 'crisps'], till: 210 },
  chippy: { label: 'FISH & CHIPS', names: ['The Codfather\'s Rest', 'Salt & Battery'], col: 0x1e5f8a, sells: ['chips', 'pie', 'tea'], till: 130 },
  cafe: { label: 'CAFE', names: ['Builder\'s Brew', 'The Greasy Spoon'], col: 0x7a4b2a, sells: ['tea', 'sandwich', 'pie'], till: 110 },
  jeweller: { label: 'JEWELLERS', names: ['Hatton & Sparkle', 'Regent Gems'], col: 0x14213d, sells: [], till: 260 },
  pawn: { label: 'PAWNBROKER', names: ['Uncle Ron\'s Pawn', 'Three Brass Balls'], col: 0x7a5c00, sells: [], till: 150 },
  garage: { label: 'MOTORS', names: ['Diamond Geezer Motors', 'Arches Autos'], col: 0x4a4e57, sells: [], till: 140 },
  tube: { label: 'TUBE', names: ['Marlow Road', 'Foxglove Lane', 'Old Dock'], col: 0x123c8c, sells: [] },
  police: { label: 'POLICE', names: ['Ravenscourt Police Station'], col: 0x0b2a5b, sells: [] },
  bank: { label: 'BANK', names: ['Sterling & Sons Bank'], col: 0x1b2a41, sells: [] },
  tower: { label: 'CLOCK TOWER', names: ['The Clock Tower'], col: 0x8a7443, sells: ['spray', 'tea'] },
  office: { label: '', names: ['Offices'], col: 0x59616e, sells: [] },
  house: { label: '', names: ['Townhouse'], col: 0x2b2b2b, sells: [] },
};

// All fictional models in a British style: right-hand drive, white front plate, yellow rear plate.
export const VEHICLES = {
  cab: { name: 'Black cab', len: 4.6, wid: 1.9, hgt: 1.85, max: 22, acc: 7, turn: 1.9, hp: 160, cols: [0x15171a] },
  hatch: { name: 'Pip hatchback', len: 3.7, wid: 1.7, hgt: 1.45, max: 24, acc: 9, turn: 2.4, hp: 110, cols: [0x9b2226, 0x2a6f4e, 0xe9d8a6, 0x3d5a80, 0xe0e0e0] },
  saloon: { name: 'Ashdown saloon', len: 4.7, wid: 1.85, hgt: 1.45, max: 28, acc: 10, turn: 2, hp: 130, cols: [0x4a5759, 0x1b263b, 0x8d99ae, 0x5c1a1b] },
  sport: { name: 'Halcyon GT', len: 4.5, wid: 1.95, hgt: 1.22, max: 37, acc: 16, turn: 2.2, hp: 120, cols: [0x0b4f3a, 0xd9dde2] },
  van: { name: 'White van', len: 5.3, wid: 2, hgt: 2.35, max: 22, acc: 6.5, turn: 1.7, hp: 190, cols: [0xf1f1ee] },
  bus: { name: 'Double-decker', len: 10.2, wid: 2.5, hgt: 4.3, max: 16, acc: 4, turn: 1.15, hp: 420, cols: [0xc1121f] },
  police: { name: 'Police car', len: 4.6, wid: 1.9, hgt: 1.5, max: 31, acc: 13, turn: 2.2, hp: 170, cols: [0xf4f4f4] },
  moped: { name: 'Delivery moped', len: 1.9, wid: 0.8, hgt: 1.15, max: 20, acc: 9, turn: 2.8, hp: 60, cols: [0x2ec4b6, 0xff9f1c] },
};
