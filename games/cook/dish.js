// What would you call what is on this plate?
import { PANTRY } from './pantry.js';
import { together } from './solid.js';
export function dishName(K, v) {
  const foods = together(K.inside(v).filter((c) => c.kind === 'food')), liq = Object.keys(v.liquid), L = (...k) => k.some((x) => liq.includes(x));
  const T = (tag) => foods.filter((f) => PANTRY[f.key].tags.includes(tag)), has = (tag) => T(tag).length > 0, grated = v.grated || foods.some((f) => f.grated);
  const cheese = has('cheese') || grated, low = (f) => f.name.toLowerCase(), cap = (s) => s && s[0].toUpperCase() + s.slice(1);
  const stock = L('chicken-stock', 'beef-stock', 'vegetable-stock'), sauce = L('tomato-sauce', 'passata'), meat = T('meat').concat(T('seafood'));
  if (!foods.length) { const l = liq.sort((a, b) => v.liquid[b] - v.liquid[a])[0]; return l ? PANTRY[l]?.name || 'Something' : ''; }
  if (has('dough') && (sauce || has('tomato')) && cheese) return `${has('pepperoni') ? 'Pepperoni' : has('mushroom') ? 'Mushroom' : 'Margherita'} pizza`;
  if (has('cake')) return L('chocolate-sauce') || has('chocolate') ? 'Chocolate cake' : has('fruit') ? `${cap(low(T('fruit')[0]))} cake` : 'Sponge cake';
  if (has('cookie-dough')) return T('cookie-dough')[0].core >= 0.75 ? 'Cookies' : 'Raw cookie dough';
  if (has('patty') && has('bun')) return cheese ? 'Cheeseburger' : 'Burger';
  if (has('hot-dog') && has('bread')) return 'Hot dog';
  if (has('tortilla')) return has('mince') || has('chicken') || has('steak') ? 'Tacos' : cheese ? 'Quesadilla' : 'Wrap';
  if (has('pancake')) return has('fruit') ? `${cap(low(T('fruit')[0]))} pancakes` : 'Pancakes';
  if (has('omelette')) return cheese ? 'Cheese omelette' : has('mushroom') ? 'Mushroom omelette' : has('ham') ? 'Ham omelette' : has('veg') ? 'Vegetable omelette' : 'Omelette';
  if (stock) return has('noodle') || has('pasta') ? 'Noodle soup' : has('chicken') ? 'Chicken soup' : T('veg').length === 1 ? `${cap(low(T('veg')[0]))} soup` : 'Vegetable soup';
  if (has('pasta')) return has('mince') && (sauce || has('tomato')) ? 'Bolognese' : L('pesto') ? 'Pesto pasta' : L('white-sauce') || cheese && L('cream', 'milk') ? 'Macaroni cheese' : sauce ? 'Tomato pasta' : L('cream') && has('bacon') ? 'Carbonara' : cheese ? 'Cheesy pasta' : 'Pasta';
  if (has('noodle')) return meat.length ? `${cap(low(meat[0]))} noodles` : 'Noodle stir fry';
  if (has('nori') && has('rice')) return 'Sushi';
  if (has('rice')) return L('curry-paste') || has('curry-powder') ? 'Curry and rice' : has('egg') ? 'Egg fried rice' : has('arborio-rice') && cheese ? 'Risotto' : meat.length ? `${cap(low(meat[0]))} and rice` : L('soy-sauce') ? 'Fried rice' : 'Rice bowl';
  if (has('bread')) {
    const fill = foods.filter((f) => !PANTRY[f.key].tags.includes('bread')), toast = T('bread').some((f) => f.a > 0.15 || f.b > 0.15);
    if (has('egg') && fill.length <= 2) return toast ? 'Egg on toast' : 'Egg sandwich';
    if (cheese && !meat.length) return T('bread').length > 1 ? 'Grilled cheese' : 'Cheese on toast';
    if (fill.length >= 2) return `${cap(low(fill[0]))} and ${low(fill[1])} sandwich`;
    if (fill.length) return `${cap(low(fill[0]))} on ${toast ? 'toast' : 'bread'}`;
    if (L('jam', 'honey', 'peanut-butter')) return 'Toast and jam';
    return toast ? (T('bread').some((f) => f.buttered) ? 'Buttered toast' : 'Toast') : has('bread-dough') && T('bread-dough')[0].core >= 0.75 ? 'Fresh bread' : 'Bread';
  }
  if (has('potato') && has('fish') && foods.some((f) => f.fried)) return 'Fish and chips';
  if (has('mash')) return has('sausage') ? 'Bangers and mash' : meat.length ? `${cap(low(meat[0]))} and mash` : 'Mashed potato';
  if (has('potato') && T('potato').some((f) => f.fried && f.cut)) return 'Chips';
  if (has('egg')) { const e = T('egg')[0]; if (e.cracked && e.core < 0.2 && e.a < 0.2) return foods.length > 1 ? 'Raw eggs' : 'Raw egg'; if (e.cracked) return e.stirred > 0.5 ? 'Scrambled eggs' : has('bacon') ? 'Bacon and eggs' : 'Fried egg'; if (e.key.includes('egg') && !e.cracked) return e.core >= 0.75 ? 'Boiled egg' : 'Raw egg'; }
  if (has('ice-cream')) return 'Ice cream sundae';
  if (foods.every((f) => PANTRY[f.key].tags.includes('fruit'))) return foods.length > 1 ? 'Fruit salad' : foods[0].name;
  if (has('greens') && foods.every((f) => f.core < 0.3 || PANTRY[f.key].raw && f.a < 0.2)) return meat.length ? `${cap(low(meat[0]))} salad` : has('feta') ? 'Greek salad' : 'Salad';
  if (meat.length) { const side = foods.find((f) => !meat.includes(f)); return side ? `${meat[0].name} with ${low(side)}` : meat[0].name; }
  if (T('veg').length >= 2) return foods.some((f) => f.a > 0.2) ? 'Fried vegetables' : 'Vegetables';
  return foods.length > 1 ? `${foods[0].name} and ${low(foods[1])}` : foods[0].name;
}
