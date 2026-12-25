// What turns into what: melting, mixing and the changes that only heat brings.
import { PANTRY } from './pantry.js';
const FLOURS = ['flour', 'bread-flour', 'whole-wheat-flour', 'self-raising-flour', 'cake-flour', 'semolina-flour', 'rye-flour'], SUGARS = ['sugar', 'brown-sugar', 'icing-sugar', 'caster-sugar', 'demerara-sugar'], WET = ['milk', 'water', 'buttermilk', 'coconut-milk'], SOURS = ['lemon-juice', 'lime-juice', 'white-vinegar', 'rice-vinegar', 'balsamic-vinegar'], OILS = ['olive-oil', 'vegetable-oil', 'sesame-oil'], STOCKS = ['chicken-stock', 'beef-stock', 'vegetable-stock'];
const sum = (v, keys) => keys.reduce((a, k) => a + (v.liquid[k] || 0), 0);
const take = (v, keys) => { let g = 0; for (const k of keys) { g += v.liquid[k] || 0; delete v.liquid[k]; } return g; };
const add = (v, k, g) => { v.liquid[k] = (v.liquid[k] || 0) + g; };
const has = (d, tag) => d.tags.includes(tag);

// Butter, chocolate and ice cream run into a puddle. Cheese softens and spreads.
const MELTS = { butter: ['melted-butter', 38], margarine: ['melted-butter', 38], ghee: ['melted-butter', 35], lard: ['vegetable-oil', 45], chocolate: ['chocolate-sauce', 45], 'chocolate-chips': ['chocolate-sauce', 45], 'dark-chocolate': ['chocolate-sauce', 45], 'white-chocolate': ['chocolate-sauce', 42], 'ice-cream': ['cream', 8] };
export function melt(K, f, dt) {
  const d = PANTRY[f.key], v = f.in != null && K.items.get(f.in), heat = v ? v.temp : 20;
  if (has(d, 'cheese') && heat > 70) f.melted = Math.min(1, (f.melted || 0) + dt * (heat - 60) / 900);
  if (has(d, 'cheese') && !v && f.held == null) { const hot = K.foodNear(f, f, 0); if (hot && hot.temp > 65) f.melted = Math.min(1, (f.melted || 0) + dt / 20); }
  const m = MELTS[f.key]; if (!m || f.held != null) return;
  // Sitting on hot food melts it straight into that food.
  const on = [...K.items.values()].find((o) => o !== f && o.kind === 'food' && !MELTS[o.key] && o.temp > 50 && Math.hypot(o.x - f.x, o.z - f.z) < o.r);
  const t = on ? Math.max(heat, on.temp) : heat; if (t <= m[1]) return;
  const g = Math.min(f.mass, dt * Math.max(0.4, (t - m[1]) * 0.028));
  f.mass -= g;
  if (on) { on.buttered = (on.buttered || 0) + (f.key === 'butter' ? g : 0); on.season.fat += g * 0.8; if (f.key !== 'butter') on.season.sugar += g * 0.4; }
  else if (v && v.type !== 'colander' && v.type !== 'board') add(v, m[0], g);
  else K.spill(f, PANTRY[m[0]], g);
  if (f.mass < 0.5) { K.remove(f.id); K.emit('melted', { name: f.name }); }
}

// Stirring brings things together.
export function stirMix(K, v) {
  if (v.mixed < 1.2 || v.temp > 60) return;
  const inside = K.inside(v).filter((c) => c.kind === 'food'), eggs = inside.filter((c) => c.cracked), of = (tag) => inside.filter((c) => has(PANTRY[c.key], tag));
  const flour = sum(v, FLOURS), sugar = sum(v, SUGARS), wet = sum(v, WET), butter = of('butter').reduce((a, c) => a + c.mass, 0) + sum(v, ['melted-butter']), eggG = eggs.reduce((a, c) => a + c.mass, 0) + sum(v, ['beaten-egg']);
  const eatEggs = () => { for (const e of eggs) { if (e.shells) v.shells = true; K.remove(e.id); } take(v, ['beaten-egg']); };
  const eat = (list) => list.forEach((c) => K.remove(c.id));
  const made = (name) => K.emit('made', { name });
  if (flour >= 40) {
    let g = 0;
    if (sugar >= 25 && eggG >= 40 && (v.liquid['baking-powder'] || v.liquid['baking-soda'])) { g = take(v, [...FLOURS, ...SUGARS, ...WET, 'melted-butter', 'baking-powder', 'baking-soda', 'vanilla', 'cocoa-powder']) + eggG + butter; const choc = 0; eatEggs(); eat(of('butter')); add(v, 'cake-batter', g + choc); return made('Cake batter. Bake it in the oven'); }
    if (sugar >= 15 && butter >= 15 && wet < 60) { g = take(v, [...FLOURS, ...SUGARS, 'melted-butter', 'vanilla']) + eggG + butter; eatEggs(); eat(of('butter')); K.create('cookie-dough', v, g); return made('Cookie dough'); }
    if (v.liquid.yeast && wet >= 30) { g = take(v, [...FLOURS, ...SUGARS, ...WET, ...OILS, 'yeast', 'melted-butter']) + eggG; eatEggs(); K.create('bread-dough', v, g); return made('Dough. Bake it for bread, or top it for pizza'); }
    if (eggG >= 40 && wet < 40) { g = take(v, FLOURS) + eggG + take(v, ['water', ...OILS]); eatEggs(); K.create('fresh-pasta', v, g); return made('Fresh pasta dough. Boil it'); }
    if (wet + eggG >= 50) { g = take(v, [...FLOURS, ...SUGARS, ...WET, 'melted-butter', 'vanilla', 'baking-powder']) + eggG; eatEggs(); add(v, 'batter', g); return made('Batter. Pour it into a hot pan'); }
    return;
  }
  const oil = sum(v, OILS), sour = sum(v, SOURS), cream = sum(v, ['cream']);
  if (eggG >= 40 && oil >= 40 && sour >= 3 && v.mixed > 2.5) { const g = take(v, [...OILS, ...SOURS]) + eggG; eatEggs(); add(v, 'mayonnaise', g); return made('Mayonnaise'); }
  if (eggG >= 40 && inside.every((c) => c.cracked || c.cut >= 1) && oil < 40) { let g = eggG + take(v, ['milk', 'cream']); const liquid = sum(v, ['beaten-egg']); g += 0; eatEggs(); add(v, 'beaten-egg', g); if (!liquid) made('Beaten eggs'); return; }
  if (cream >= 60 && v.mixed > 2.2 && !inside.length) { const g = take(v, ['cream', ...SUGARS]); if (v.mixed >= 5.9) { K.create('butter', v, g * 0.4, { name: 'Butter' }); add(v, 'buttermilk', g * 0.6); return made('Whipped too far: it is butter now'); } K.create('whipped-cream', v, g); return made('Whipped cream'); }
  const whip = inside.find((c) => c.key === 'whipped-cream'); if (whip && v.mixed >= 5.9) { const g = whip.mass; K.remove(whip.id); K.create('butter', v, g * 0.4, { name: 'Butter' }); add(v, 'buttermilk', g * 0.6); return made('Whipped too far: it is butter now'); }
  if (oil >= 10 && sour >= 4 && !inside.some((c) => c.cracked)) { const g = take(v, [...OILS, ...SOURS, 'mustard', 'honey']); add(v, 'vinaigrette', g); return made('Vinaigrette'); }
  const potatoes = of('potato').filter((c) => c.key !== 'mash' && c.core >= 0.75);
  if (potatoes.length && v.mixed > 2) { const g = potatoes.reduce((a, c) => a + c.mass, 0) + take(v, ['milk', 'cream']) + of('butter').reduce((a, c) => a + c.mass, 0), salt = potatoes.reduce((a, c) => a + c.season.salt, 0), temp = potatoes[0].temp; eat(potatoes); eat(of('butter')); const m = K.create('mash', v, g, { temp, core: 1 }); m.season.salt = salt; return made('Mashed potato'); }
  const avo = of('avocado').filter((c) => c.key !== 'guacamole');
  if (avo.length && (avo[0].cut >= 1 || v.mixed > 2)) { const g = avo.reduce((a, c) => a + c.mass, 0); eat(avo); K.create('guacamole', v, g); return made('Guacamole'); }
  const fruit = of('fruit'), dairy = sum(v, ['milk', 'orange-juice', 'apple-juice', 'coconut-milk']) + of('yoghurt').reduce((a, c) => a + c.mass, 0);
  if (fruit.length && dairy >= 60 && v.mixed > 4) { const g = fruit.reduce((a, c) => a + c.mass, 0) + take(v, ['milk', 'orange-juice', 'apple-juice', 'coconut-milk']); eat(fruit); eat(of('yoghurt')); add(v, 'smoothie', g); return made('Smoothie'); }
}

// Things that only happen with heat.
export function heatMix(K, v, dt) {
  const stirred = v.stirAt != null && K.time - v.stirAt < 3, inside = () => K.inside(v).filter((c) => c.kind === 'food'), made = (name) => K.emit('made', { name });
  const onHeat = v.held == null && v.temp > 60;
  // Fat left too hot browns and then burns.
  const fat = sum(v, ['melted-butter']); if (fat > 2 && v.temp > 165) v.scorch = Math.min(3, (v.scorch || 0) + dt * (v.temp - 160) / 900); else if (!fat) v.scorch = 0;
  if (!onHeat && !v.oven) return;
  // Sugar melts to caramel, then burns.
  const sugar = sum(v, SUGARS); if (sugar > 5 && v.temp > 165 && sum(v, [...WET, ...FLOURS]) < 20) { const g = Math.min(sugar, dt * 6); let left = g; for (const k of SUGARS) { const x = Math.min(left, v.liquid[k] || 0); if (x) { v.liquid[k] -= x; left -= x; if (v.liquid[k] < 0.2) delete v.liquid[k]; } } if (!v.liquid.caramel) made('Caramel'); add(v, 'caramel', g); }
  if (v.liquid.caramel && v.temp > 210) v.scorch = Math.min(3, (v.scorch || 0) + dt / 8);
  // Flour cooked in butter, then loosened with milk or stock, thickens.
  const flour = sum(v, FLOURS), butter = sum(v, ['melted-butter']);
  if (flour >= 8 && butter >= 8 && v.temp > 90) v.roux = Math.min(1, (v.roux || 0) + dt / 8);
  const loose = sum(v, ['milk', ...STOCKS]); if (v.roux > 0.6 && loose >= 60) { const stock = sum(v, STOCKS) > sum(v, ['milk']), g = take(v, ['milk', ...STOCKS, ...FLOURS, 'melted-butter']); add(v, stock ? 'gravy' : 'white-sauce', g); v.roux = 0; made(stock ? 'Gravy' : 'White sauce'); }
  if (v.type === 'pan' || v.type === 'pot') {
    // Batter sets into pancakes.
    if (v.held == null && v.temp > 110 && (v.liquid.batter || 0) > 40 && !inside().some((c) => c.key === 'pancake')) {
      const g = Math.min(v.liquid.batter, 120); v.liquid.batter -= g; if (v.liquid.batter < 1) delete v.liquid.batter;
      K.create('pancake', v, g, { shells: !!v.shells, season: { salt: 0, sugar: 0, sour: 0, heat: 0, umami: 0, fat: 0 } }); K.emit('sizzle', {});
    }
    // Milk and eggs: kept gentle and stirred they make custard.
    const egg = v.liquid['beaten-egg'] || 0, milk = sum(v, ['milk', 'cream']);
    if (egg > 30 && milk >= 100 && sum(v, SUGARS) >= 10 && v.temp > 72 && v.temp < 100 && stirred) { v.set = (v.set || 0) + dt; if (v.set > 8) { add(v, 'custard', take(v, ['beaten-egg', 'milk', 'cream', ...SUGARS])); v.set = 0; made('Custard'); } }
    else if (egg > 30 && v.temp > (milk >= 100 ? 99 : 85)) {          // beaten egg sets: stirred is scrambled, left alone is an omelette
      v.set = (v.set || 0) + dt * Math.min(2, (v.temp - 75) / 60); if (stirred) v.scramble = (v.scramble || 0) + dt;
      if (v.set > 6) { const g = take(v, ['beaten-egg']); const e = K.create((v.scramble || 0) > 1 ? 'scrambled-eggs' : 'omelette', v, g, { core: 0.7, temp: 75, shells: !!v.shells }); e.a = e.b = Math.max(0, (v.temp - 180) / 200); v.set = v.scramble = 0; made(e.name); }
    }
    // Milk left to boil climbs out of the pot.
    if ((v.liquid.milk || 0) > 150 && v.temp >= 99 && !stirred) { const g = dt * 30; v.liquid.milk -= g; K.spill({ x: v.x + 1, z: v.z + 0.4 }, PANTRY.milk, g); if (!v.boiled) { v.boiled = true; K.emit('boilover', {}); } }
    // Water hitting hot fat spits.
    if (v.temp > 165 && sum(v, OILS) + butter > 20 && (v.liquid.water || 0) > 3) { v.liquid.water -= dt * 25; if (v.liquid.water <= 0) delete v.liquid.water; if (!v.spat || K.time - v.spat > 2) { v.spat = K.time; K.emit('spit', {}); for (const h of K.hands.values()) if (!h.holding && Math.hypot(h.x - v.x, h.z - v.z) < v.r * 0.8) K.hurt(h, 'Spitting oil!'); } }
  }
  // Cake batter bakes.
  if (v.oven && (v.liquid['cake-batter'] || 0) > 80) K.create('cake', v, take(v, ['cake-batter']));
}
