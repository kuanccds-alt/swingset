// What customers order, and how a plate is judged.
import { PANTRY } from './pantry.js';
import { liquidMass } from './sim.js';
import { together } from './solid.js';
// need: tag, how many different pieces, how it should be done, and how finely cut.
export const RECIPES = [
  { id: 'fried-egg', name: 'Fried egg on toast', pts: 100, how: 'Toast the bread. Crack the egg into an oiled pan. Salt it.', need: [{ tag: 'egg', cook: 1, label: 'Egg, cooked' }, { tag: 'bread', brown: 1, label: 'Bread, toasted' }] },
  { id: 'scramble', name: 'Scrambled eggs', pts: 110, how: 'Two eggs and butter. Keep stirring on low heat.', need: [{ tag: 'egg', n: 2, cook: 1, stir: 1, label: '2 eggs, stirred and cooked' }, { tag: 'herb', label: 'A fresh herb' }] },
  { id: 'salad', name: 'Fresh salad', pts: 90, how: 'Cut everything. Dress with oil and something sour.', need: [{ tag: 'greens', cut: 1, raw: 1, label: 'Greens, cut' }, { tag: 'tomato', cut: 1, label: 'Tomato, cut' }, { tag: 'veg', cut: 1, label: 'One more vegetable, cut' }], liquid: { any: ['olive-oil', 'salad-dressing', 'sesame-oil'], label: 'Oil or dressing' } },
  { id: 'steak', name: 'Seared steak', pts: 170, how: 'Very hot pan. Brown both sides, pink or done inside. Add a cooked side.', need: [{ tag: 'steak', sear: 1, label: 'Steak, seared both sides' }, { tag: 'veg', cook: 1, label: 'A cooked vegetable' }] },
  { id: 'pasta', name: 'Tomato pasta', pts: 180, how: 'Salt the water. Boil the pasta. Drain it. Add tomato sauce.', need: [{ tag: 'pasta', cook: 1, label: 'Pasta, cooked' }, { tag: 'cheese', label: 'Cheese' }], liquid: { any: ['tomato-sauce', 'passata', 'pesto'], label: 'Sauce' } },
  { id: 'pancakes', name: 'Pancakes', pts: 180, how: 'Flour, egg and milk in the bowl. Stir. Pour into a hot pan and flip.', need: [{ tag: 'pancake', n: 2, sear: 1, label: '2 pancakes, golden both sides' }, { tag: 'fruit', label: 'Fruit' }], liquid: { any: ['maple-syrup', 'honey', 'chocolate-sauce', 'jam'], label: 'Syrup' } },
  { id: 'burger', name: 'Cheeseburger', pts: 180, how: 'Cook the patty through. Toast the bun.', need: [{ tag: 'patty', cook: 1, brown: 1, label: 'Patty, cooked through' }, { tag: 'bun', brown: 1, label: 'Bun, toasted' }, { tag: 'cheese', label: 'Cheese' }, { tag: 'greens', label: 'Lettuce or other greens' }] },
  { id: 'chicken-rice', name: 'Chicken and rice', pts: 190, how: 'Boil the rice. Cook the chicken right through.', need: [{ tag: 'chicken', cook: 1, label: 'Chicken, cooked through' }, { tag: 'rice', cook: 1, label: 'Rice, boiled' }, { tag: 'veg', cook: 1, label: 'A cooked vegetable' }] },
  { id: 'stirfry', name: 'Noodle stir fry', pts: 200, how: 'Boil noodles, then toss with diced vegetables in a hot pan.', need: [{ tag: 'noodle', cook: 1, label: 'Noodles' }, { tag: 'veg', n: 2, cut: 1, cook: 1, label: '2 vegetables, cut and cooked' }], liquid: { any: ['soy-sauce', 'oyster-sauce', 'teriyaki', 'hoisin'], label: 'Asian sauce' } },
  { id: 'fish', name: 'Pan-fried fish with lemon', pts: 160, how: 'Crisp the fish on both sides. Serve with lemon.', need: [{ tag: 'fish', cook: 1, brown: 1, label: 'Fish, golden' }, { tag: 'citrus', cut: 1, label: 'Lemon or lime, cut' }] },
  { id: 'soup', name: 'Vegetable soup', pts: 170, how: 'Dice, boil in stock in the pot, then pour into a bowl.', bowl: 1, need: [{ tag: 'veg', n: 3, cut: 1, cook: 1, label: '3 vegetables, cut and cooked' }], liquid: { any: ['vegetable-stock', 'chicken-stock', 'beef-stock'], min: 150, label: 'Stock' } },
  { id: 'roast', name: 'Roast potatoes and chicken', pts: 220, how: 'Put them on the tray in the oven and close the door.', need: [{ tag: 'potato', n: 2, cook: 1, brown: 1, label: '2 potatoes, roasted' }, { tag: 'chicken', cook: 1, brown: 1, label: 'Chicken, golden' }] },
];
RECIPES.push(
  { id: 'omelette', name: 'Cheese omelette', pts: 150, how: 'Beat two eggs in the bowl, pour into a buttered pan and leave it to set. Add cheese.', need: [{ tag: 'omelette', cook: 1, label: 'Omelette' }, { tag: 'cheese', label: 'Cheese' }] },
  { id: 'grilled-cheese', name: 'Grilled cheese', pts: 130, how: 'Cheese between two slices, butter in the pan, brown both sides.', need: [{ tag: 'bread', n: 2, brown: 1, label: '2 slices, golden' }, { tag: 'cheese', label: 'Cheese, melting' }] },
  { id: 'cake', name: 'Cake', pts: 240, how: 'Flour, sugar, egg, butter and baking powder. Stir, then bake in the bowl.', need: [{ tag: 'cake', cook: 1, label: 'Cake, baked through' }, { tag: 'fruit', label: 'Fruit on top' }] },
  { id: 'pizza', name: 'Pizza', pts: 240, how: 'Flour, water and yeast make dough. Top it and bake on the tray.', need: [{ tag: 'dough', cook: 1, label: 'Base, baked' }, { tag: 'cheese', label: 'Cheese' }, { tag: 'tomato', label: 'Tomato' }] },
);
const SWEET = new Set(['pancakes', 'cake']);
// For anything nobody ordered: every piece should be done properly, whatever it is.
export function freeRecipe(kitchen, plate, name) {
  const foods = together(kitchen.inside(plate).filter((f) => f.kind === 'food'));
  const need = foods.map((f) => { const d = PANTRY[f.key]; return { tag: f.key, cook: !d.raw && !d.rare ? 1 : 0, label: f.name }; });
  return { id: 'free', name, pts: 100, need };
}

export function judge(kitchen, plate, recipe) {
  const foods = together(kitchen.inside(plate).filter((f) => f.kind === 'food')), notes = [], rows = [];
  let got = 0, of = 0; const used = new Set();
  for (const q of recipe.need) {
    const n = q.n || 1; of += n;
    const match = foods.filter((f) => !used.has(f.id) && (PANTRY[f.key]?.tags.includes(q.tag) || f.key === q.tag)).slice(0, n);
    let s = 0;
    for (const f of match) {
      used.add(f.id); let v = 1; const state = kitchen.state(f);
      if (q.cook) v *= f.core < 0.4 ? 0.15 : f.core < 0.75 ? 0.5 : f.core > 1.9 ? 0.45 : f.core > 1.45 ? 0.75 : 1;
      if (q.brown) v *= (f.a + f.b) / 2 >= 0.2 || Math.max(f.a, f.b) >= 0.38 ? 1 : 0.55;
      if (q.sear) v *= Math.min(f.a, f.b) >= 0.35 ? 1 : Math.max(f.a, f.b) >= 0.35 ? 0.6 : 0.3;
      if (q.sear && !q.cook) v *= f.core < 0.3 ? 0.4 : f.core > 1.6 ? 0.5 : 1;
      if (q.cut && f.cut < q.cut) v *= 0.5;
      if (q.raw && f.core > 0.3) v *= 0.5;
      if (q.stir && f.stirred < 0.5) v *= 0.6;
      if (state === 'burnt') v *= 0.1; else if (state === 'charred') v *= 0.55;
      if (v < 0.99) notes.push(`${f.name} is ${state}${q.cut && f.cut < q.cut ? ', not cut' : ''}${q.sear && Math.min(f.a, f.b) < 0.35 ? ', not browned on both sides' : ''}`);
      s += v;
    }
    got += s; if (match.length < n) notes.push(`Missing: ${q.label}`);
    rows.push({ label: q.label, k: s / n });
  }
  if (recipe.liquid) {
    of += 1; const g = recipe.liquid.any.reduce((a, k) => a + (plate.liquid[k] || 0), 0), min = recipe.liquid.min || 5, k = Math.min(1, g / min);
    got += k; rows.push({ label: recipe.liquid.label, k }); if (k < 1) notes.push(`${g ? 'Not enough' : 'Missing'}: ${recipe.liquid.label.toLowerCase()}`);
  }
  let score = of ? got / of : 0;
  // Seasoning, against the weight of everything on the plate.
  const season = { ...plate.season }; for (const f of foods) for (const t in season) season[t] += f.season[t] + (PANTRY[f.key]?.[t] || 0);
  const mass = foods.reduce((a, f) => a + f.mass, 0) + liquidMass(plate) || 1, salt = season.salt / mass * 100, heat = season.heat / mass * 100;
  if (!SWEET.has(recipe.id)) {
    let k = 1;
    if (salt > 3.5) { k = 0.35; notes.push('Far too salty'); } else if (salt > 2.2) { k = 0.7; notes.push('Too salty'); } else if (salt < 0.12) { k = 0.75; notes.push('Bland. It needs salt'); } else if (salt < 0.3) { k = 0.9; notes.push('Could use a bit more salt'); }
    score *= k; rows.push({ label: 'Salt', k });
  } else if (salt > 1.5) { score *= 0.6; notes.push('Salty pancakes'); }
  if (heat > 1) { score *= 0.6; notes.push('Painfully spicy'); }
  if (season.sugar / mass > 0.25 && !SWEET.has(recipe.id)) { score *= 0.75; notes.push('Far too sweet'); }
  const extra = recipe.id === 'free' ? [] : foods.filter((f) => !used.has(f.id) && !PANTRY[f.key]?.tags.some((t) => t === 'herb' || t === 'veg' || t === 'cheese'));
  if (extra.length) { score *= Math.max(0.5, 1 - 0.12 * extra.length); notes.push(`Nobody ordered ${extra[0].name.toLowerCase()}`); }
  if (foods.some((f) => f.a > 1.9 || f.b > 1.9)) { score *= 0.7; if (!notes.some((n) => n.includes('burnt'))) notes.push('Something is burnt'); }
  const warm = recipe.need.some((q) => q.cook || q.sear);
  if (warm && foods.length && foods.reduce((a, f) => Math.max(a, f.temp), 0) < 42) { score *= 0.85; notes.push('It went cold'); }
  if (foods.some((f) => f.shells) || plate.shells) { score *= 0.8; notes.push('Crunchy eggshell'); }
  // Food safety beats everything.
  const unsafe = foods.find((f) => { const d = PANTRY[f.key]; return d && !d.raw && !d.rare && (d.cat === 'Meat' || d.cat === 'Seafood' || d.tags.includes('egg')) && f.core < 0.6; });
  if (unsafe) { score = Math.min(score, 0.1); notes.unshift(`Raw ${unsafe.name.toLowerCase()}. The customer is ill`); }
  if (foods.some((f) => f.raw) || (plate.raw && !unsafe)) { score = Math.min(score, 0.3); notes.unshift('Raw meat juice got on it. Wash the knife, board and plate'); }
  if ((plate.scorch || 0) > 0.8) { score *= 0.7; notes.push('Burnt butter or sugar'); }
  const stars = score >= 0.9 ? 5 : score >= 0.75 ? 4 : score >= 0.55 ? 3 : score >= 0.3 ? 2 : score > 0.05 ? 1 : 0;
  return { score, stars, points: stars ? Math.round(recipe.pts * score) : 0, notes, rows };
}
// The open order that this plate looks most like.
export function bestOrder(kitchen, plate, orders) {
  return orders.map((o) => ({ o, r: judge(kitchen, plate, o.recipe) })).sort((a, b) => b.r.score - a.r.score)[0] || null;
}
