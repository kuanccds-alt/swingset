// Everything you can fetch. One line each: name,colour[,extra]. Extra is "key:value" pairs separated by spaces.
// cook = seconds on a medium-hot pan to be done, g = grams, raw:0 means unsafe or unpleasant uncooked.
const C = {};
function group(cat, base, text) {
  for (const line of text.trim().split(/[\n;]+/)) {
    const [name, color, extra = ''] = line.split(',').map((s) => s.trim()); if (!name) continue;
    const d = { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, color, cat, ...base };
    for (const kv of extra.split(/\s+/).filter(Boolean)) { const [k, v] = kv.split(':'); d[k] = isNaN(+v) ? v : +v; }
    d.tags = [d.id, ...(d.tag ? d.tag.split('+') : [])]; C[d.id] = d;
  }
}
group('Vegetables', { kind: 'food', shape: 'ball', g: 120, cook: 34, raw: 1, done: '#c9a35a', tag: 'veg' }, `
Tomato,#e2402f,g:120 cook:20 tag:veg+tomato; Cherry tomato,#e8452e,g:20 cook:12 tag:veg+tomato; Plum tomato,#d8382a,tag:veg+tomato;
Onion,#d9a441,cook:36 tag:veg+onion; Red onion,#8e2f6b,tag:veg+onion; Shallot,#b4677a,g:40 cook:24 tag:veg+onion; Spring onion,#6fae3c,shape:long g:25 cook:12 tag:veg+onion; Leek,#9cc66b,shape:long tag:veg+onion;
Garlic,#f1ead8,g:30 cook:16 tag:veg+garlic; Ginger,#d8b776,g:40; Potato,#c49a5b,g:200 cook:70 raw:0 tag:veg+potato; Sweet potato,#c4622d,g:220 cook:70 raw:0 tag:veg+potato; New potato,#d8bd82,g:60 cook:45 raw:0 tag:veg+potato;
Carrot,#f08322,shape:long g:80 cook:45; Parsnip,#e6d6a8,shape:long cook:45; Beetroot,#8a1f45,cook:70; Turnip,#d8c5d8,cook:45; Radish,#e0455c,g:25; Daikon,#f4f1e8,shape:long g:200; Celeriac,#d9cfa4,g:300 cook:60;
Celery,#a8cf6a,shape:long g:60; Cucumber,#3f8b3a,shape:long g:250 cook:20; Courgette,#4f8f3c,shape:long g:200 cook:28; Aubergine,#4b2556,shape:long g:250 cook:36;
Red pepper,#d6301f,tag:veg+pepper; Green pepper,#3c8c33,tag:veg+pepper; Yellow pepper,#f2c21b,tag:veg+pepper; Jalapeno,#2f7a2a,shape:long g:20 heat:4; Red chilli,#d32416,shape:long g:15 heat:6; Habanero,#f07a18,g:12 heat:14;
Broccoli,#3e7d32,shape:leaf cook:34; Cauliflower,#eee8d2,shape:leaf cook:36; Romanesco,#a7c957,shape:leaf; Cabbage,#b5d68c,shape:leaf g:400 cook:40; Red cabbage,#6d2c6e,shape:leaf g:400;
Lettuce,#7fc24a,shape:leaf g:90 cook:8 tag:veg+greens; Romaine,#69a83c,shape:leaf g:90 cook:8 tag:veg+greens; Spinach,#2f6b2c,shape:leaf g:60 cook:10 tag:veg+greens; Kale,#35593a,shape:leaf g:60 cook:18 tag:veg+greens; Rocket,#4d8a34,shape:leaf g:40 cook:6 tag:veg+greens; Chard,#3d7a34,shape:leaf g:80 cook:14 tag:veg+greens; Bok choy,#8cc068,shape:leaf cook:16; Brussels sprout,#6e9e44,g:25 cook:34;
Mushroom,#cdb597,g:30 cook:22 tag:veg+mushroom; Portobello,#8c6a4d,g:90 cook:34 tag:veg+mushroom; Shiitake,#7a5334,g:25 cook:22 tag:veg+mushroom; Oyster mushroom,#cfc6b8,g:40 cook:18 tag:veg+mushroom;
Asparagus,#5c9440,shape:long g:25 cook:22; Green beans,#4f9138,shape:long g:80 cook:24; Snap peas,#6bb044,shape:long g:60 cook:14; Peas,#73b83f,shape:bits g:80 cook:14; Sweetcorn,#f4cc3a,shape:long g:200 cook:34; Okra,#6a9a3a,shape:long g:20 cook:22;
Pumpkin,#e8831f,g:600 cook:80; Butternut squash,#e3a04a,g:600 cook:80; Fennel,#dfe8c4,cook:34; Artichoke,#758a52,cook:80 raw:0; Avocado,#4a5d23,g:160 tag:veg+avocado; Olives,#3a3a1f,shape:bits g:40 salt:0.8; Pickle,#7d8a2e,shape:long g:50 salt:0.6 sour:1; Bean sprouts,#ece6c8,shape:bits g:60 cook:8
`);
group('Herbs', { kind: 'food', shape: 'leaf', g: 8, cook: 10, raw: 1, done: '#5b6b2a', tag: 'herb' }, `
Basil,#3f9a3a; Parsley,#4c9c35; Coriander,#5aa844; Mint,#57b06a; Dill,#6d9e52; Chives,#4f8f34; Rosemary,#4a6b45; Thyme,#6d7d4a; Sage,#8a9c7a; Oregano,#5f7f3a; Tarragon,#6c9a48; Bay leaf,#6a7a3c; Lemongrass,#c9c98a
`);
group('Fruit', { kind: 'food', shape: 'ball', g: 120, cook: 30, raw: 1, done: '#b98a3c', tag: 'fruit', sugar: 10 }, `
Apple,#cc2f2a,g:160; Green apple,#8dbf34,g:160 sour:1; Pear,#c4c94a; Banana,#f2d544,shape:long sugar:16; Lemon,#f6df2e,sugar:2 sour:5 tag:fruit+citrus; Lime,#7db82c,g:70 sugar:1 sour:5 tag:fruit+citrus; Orange,#f59416,tag:fruit+citrus; Grapefruit,#f28a6a,g:250 sour:6 tag:fruit+citrus;
Strawberry,#e0283a,g:20 tag:fruit+berry; Raspberry,#c9205a,g:6 tag:fruit+berry; Blueberry,#3f4a8a,shape:bits g:50 tag:fruit+berry; Blackberry,#2a1a35,g:8 tag:fruit+berry; Cherry,#8e0f22,g:10; Grapes,#7a3f7d,shape:bits g:100;
Mango,#f5a11d,g:220 sugar:28; Pineapple,#e8c13a,g:500 sugar:45; Watermelon,#2f7d32,g:900 sugar:55; Melon,#d9d98a,g:700; Peach,#f3955c; Plum,#6e2a57,g:80; Apricot,#f4a638,g:50; Kiwi,#7a6a34,g:80; Fig,#6a3a55,g:50; Pomegranate,#b3202e,g:250; Coconut,#6e4a2a,g:600; Passion fruit,#5a2a4a,g:40; Dates,#5a2f17,shape:bits g:40 sugar:25
`);
group('Meat', { kind: 'food', shape: 'slab', g: 180, cook: 40, raw: 0, done: '#8a5030', tag: 'meat' }, `
Beef steak,#b03038,g:220 cook:30 rare:1 tag:meat+steak; Ribeye,#a8323c,g:280 cook:36 rare:1 tag:meat+steak; Sirloin,#b5363f,g:220 cook:30 rare:1 tag:meat+steak; Fillet steak,#9e2a34,g:180 cook:28 rare:1 tag:meat+steak; Beef mince,#b8434a,shape:patty cook:34 tag:meat+mince; Burger patty,#b4474a,shape:patty g:150 cook:30 tag:meat+patty; Short ribs,#8f3238,g:300 cook:90; Brisket,#8a3036,g:500 cook:140;
Chicken breast,#f0b9ac,cook:45 done:#e9d3a8 tag:meat+chicken; Chicken thigh,#e8a294,g:140 cook:45 done:#d9b078 tag:meat+chicken; Chicken wing,#efb8a0,g:60 cook:36 tag:meat+chicken; Drumstick,#eaa890,shape:long g:110 cook:45 tag:meat+chicken; Whole chicken,#f0c0a8,shape:ball g:1200 cook:160 tag:meat+chicken; Duck breast,#a84848,cook:40; Turkey breast,#edbcb0,g:250 cook:55 done:#e3cda4;
Pork chop,#e89a98,cook:42 done:#d8b48a; Pork belly,#e8b0a8,g:250 cook:60; Pork sausage,#d8847a,shape:long g:70 cook:36 salt:1.1 tag:meat+sausage; Chorizo,#a8301c,shape:long g:70 cook:22 raw:1 salt:1.6 heat:3 tag:meat+sausage; Bacon,#d26a68,shape:slab g:40 cook:22 salt:0.9 done:#8c3a22 tag:meat+bacon; Ham,#e8939a,g:60 cook:18 raw:1 salt:1.2; Salami,#a8453c,g:30 raw:1 salt:1.2; Prosciutto,#d9737a,g:20 raw:1 salt:1; Pepperoni,#b83222,g:30 raw:1 salt:1; Lamb chop,#b8505a,cook:36 rare:1; Lamb mince,#a84a52,shape:patty cook:34; Venison,#7a2028,cook:30 rare:1; Hot dog,#d0705a,shape:long g:60 cook:16 raw:1 salt:1; Tofu,#f2ead0,shape:block raw:1 cook:24 done:#d8a85a tag:tofu; Tempeh,#d8c8a0,shape:block raw:1 cook:24 tag:tofu
`);
group('Seafood', { kind: 'food', shape: 'slab', g: 160, cook: 28, raw: 0, done: '#e0b080', tag: 'seafood' }, `
Salmon fillet,#f4845f,rare:1 tag:seafood+fish; Tuna steak,#a8283c,rare:1 cook:22 done:#b89080 tag:seafood+fish; Cod,#eee6dc,tag:seafood+fish; Sea bass,#d8d8d0,tag:seafood+fish; Trout,#e8a080,tag:seafood+fish; Mackerel,#8a9aa8,tag:seafood+fish; Sardine,#9aa8b0,shape:long g:60 cook:16 tag:seafood+fish; Halibut,#f0ece0,tag:seafood+fish;
Prawns,#9aa0a8,shape:bits g:90 cook:14 done:#f07a50; Scallops,#f0e4d0,shape:patty g:60 cook:14 rare:1; Mussels,#2a3040,shape:bits g:200 cook:22; Clams,#c8b8a0,shape:bits g:200 cook:22; Oysters,#8a8a80,shape:bits g:100 rare:1; Squid,#e8d8d8,cook:14; Octopus,#a85a68,g:400 cook:100; Crab,#c85a38,shape:ball g:400 cook:45; Lobster,#5a2a30,shape:long g:500 cook:55 done:#e0402a; Smoked salmon,#f08860,g:50 raw:1 salt:1.6
`);
group('Dairy & eggs', { kind: 'food', shape: 'block', g: 60, cook: 16, raw: 1, done: '#d89a38', tag: 'dairy' }, `
Egg,#f3e3c3,shape:egg g:55 cook:16 raw:0 done:#f0d27a tag:egg; Duck egg,#dfe8e0,shape:egg g:75 cook:20 raw:0 tag:egg; Quail eggs,#c8b898,shape:egg g:25 cook:8 raw:0 tag:egg;
Butter,#f7de6a,g:25 fat:20 melt:1 tag:dairy+butter+fat; Cheddar,#f2a61c,salt:1 tag:dairy+cheese; Mozzarella,#f6f2e4,shape:ball g:125 salt:0.6 tag:dairy+cheese; Parmesan,#f0e0a0,g:30 salt:0.5 tag:dairy+cheese; Gruyere,#eed26a,salt:0.8 tag:dairy+cheese; Feta,#f4f1e6,salt:1.5 tag:dairy+cheese; Goat cheese,#f1ede0,salt:0.8 tag:dairy+cheese; Blue cheese,#d8dcc0,g:40 salt:1.2 tag:dairy+cheese; Brie,#f2e8c8,salt:0.9 tag:dairy+cheese; American cheese,#f8b81c,shape:slab g:20 salt:0.4 tag:dairy+cheese; Ricotta,#f7f3e6,tag:dairy+cheese; Halloumi,#efe6c6,salt:1.5 cook:20 done:#c8863a tag:dairy+cheese; Cream cheese,#f6f2e8,salt:0.3; Yoghurt,#f7f4ea,g:100 sour:2; Ice cream,#f4e4c0,shape:ball g:80 sugar:15
`);
group('Bread & dough', { kind: 'food', shape: 'slab', g: 45, cook: 14, raw: 1, done: '#b8742c', tag: 'bread' }, `
Bread slice,#eccf98,salt:0.4; Sourdough,#e0bd80,g:60 salt:0.6; Rye bread,#a8784a,salt:0.5; Brioche,#f0c060,sugar:4; Burger bun,#d9963c,shape:patty g:60 salt:0.5 tag:bread+bun; Baguette,#d8a050,shape:long g:120 salt:1; Ciabatta,#e8c888,g:80; Pitta,#e8d0a0,shape:patty; Naan,#e8c890,g:90; Tortilla,#f0deb0,shape:patty g:40; Bagel,#cc8c40,shape:patty g:90; Croissant,#e0a048,shape:long g:60; English muffin,#e4c088,shape:patty;
Pizza dough,#f0e0c0,shape:patty g:250 cook:45 raw:0 tag:dough; Puff pastry,#f2e2b4,g:150 cook:40 raw:0 tag:dough; Cookie dough,#d8b070,shape:ball g:50 cook:28 raw:0 sugar:14 tag:dough; Wonton wrappers,#f2e4b8,g:30 cook:16 raw:0; Crackers,#e0b868,g:30 salt:0.5; Croutons,#d09848,shape:bits g:30; Breadcrumbs,#d8a860,shape:bits g:30
`);
group('Grains & pasta', { kind: 'food', shape: 'bits', g: 100, cook: 36, raw: 0, done: '#d8b060', boil: 1, tag: 'grain' }, `
Spaghetti,#f0d890,shape:long tag:grain+pasta; Penne,#eed080,tag:grain+pasta; Fusilli,#eecc78,tag:grain+pasta; Linguine,#f0d488,shape:long tag:grain+pasta; Macaroni,#f2cc60,tag:grain+pasta; Lasagne sheets,#efd488,shape:slab tag:grain+pasta; Egg noodles,#f4d058,cook:22 tag:grain+noodle; Rice noodles,#f4f0e4,cook:18 tag:grain+noodle; Ramen,#f0dc90,cook:20 tag:grain+noodle; Udon,#f4eee0,cook:22 tag:grain+noodle;
White rice,#f6f3ea,cook:48 tag:grain+rice; Brown rice,#c8a870,cook:70 tag:grain+rice; Arborio rice,#f2ecd8,cook:55 tag:grain+rice; Quinoa,#d8c490,cook:40; Couscous,#e8cc7a,cook:14; Bulgur,#c89c5c,cook:36; Oats,#dcc490,cook:20 raw:1; Polenta,#f2c02c,cook:45; Red lentils,#e0682c,cook:45; Green lentils,#7a7440,cook:65; Gnocchi,#f2dc9c,cook:18
`);
group('Beans, nuts & tins', { kind: 'food', shape: 'bits', g: 60, cook: 16, raw: 1, done: '#8a5a28', tag: 'pantry' }, `
Black beans,#2a1c20,g:120; Kidney beans,#7a2024,g:120; Chickpeas,#d8b060,g:120; Baked beans,#c8641c,g:200 sugar:8 salt:1.2; White beans,#e8dcc0,g:120;
Peanuts,#c8904c,g:30; Almonds,#b07440,g:30; Cashews,#e8cc90,g:30; Walnuts,#9a6a38,g:30; Pistachios,#9aae58,g:30; Pine nuts,#e8d4a0,g:15; Sesame seeds,#eadcb0,g:8; Raisins,#4a2420,g:30 sugar:18; Chocolate,#4a2410,shape:slab g:50 sugar:24 melt:1; Tinned tuna,#c8a090,g:100 salt:1; Anchovies,#8a5438,g:15 salt:2.5; Capers,#6a7a30,g:10 salt:0.8; Kimchi,#d8482c,g:80 salt:1.6 sour:3 heat:3; Sauerkraut,#dcd49a,g:80 salt:1.2 sour:3; Nori,#1c3424,shape:slab g:3 salt:0.1
`);
// Bottles and jugs: tilt to pour. rate is grams a second at full tilt.
group('Liquids & oils', { kind: 'pour', shape: 'bottle', rate: 45 }, `
Water,#9fd4f4; Olive oil,#c9b52c,fat:1 oil:1 rate:14; Vegetable oil,#f0d860,fat:1 oil:1 rate:14; Sesame oil,#a8681c,fat:1 oil:1 rate:8; Coconut oil,#f4f0dc,fat:1 oil:1 rate:12; Melted butter,#f4cc40,fat:1 oil:1 rate:14;
Milk,#f8f6ee; Cream,#f6f0dc,fat:0.4; Coconut milk,#f4f2e8; Buttermilk,#f4f0e0,sour:0.02; Chicken stock,#d8a840,salt:0.008; Beef stock,#8a4c20,salt:0.008; Vegetable stock,#c89c30,salt:0.008; White wine,#ece4a0,sour:0.03; Red wine,#6a1028,sour:0.03; Lemon juice,#f4e868,sour:0.3; Lime juice,#c4e070,sour:0.3; Orange juice,#f8a820,sugar:0.09; Apple juice,#e0ac38,sugar:0.1; Beer,#e8a824; Coffee,#3a1c0c; Vanilla,#4a2810,rate:4
`);
group('Sauces', { kind: 'pour', shape: 'bottle', rate: 18 }, `
Tomato sauce,#c42c14,salt:0.006 sour:0.02 tag:sauce+tomato; Passata,#cc3018,tag:sauce+tomato; Pesto,#4c7c20,salt:0.015 fat:0.4; Ketchup,#b81c10,sugar:0.22 sour:0.03 salt:0.018; Mustard,#e0b010,salt:0.025 sour:0.05 heat:0.05; Mayonnaise,#f6eec8,fat:0.7 salt:0.012; Soy sauce,#3a1808,salt:0.14 umami:0.1; Fish sauce,#8a4c10,salt:0.22; Oyster sauce,#4a2008,salt:0.07 sugar:0.15; Hoisin,#3a1810,sugar:0.3 salt:0.04; Teriyaki,#5a2408,sugar:0.2 salt:0.06; Worcestershire,#3c1c0c,salt:0.03 sour:0.1; Hot sauce,#d82408,heat:0.35 sour:0.1 salt:0.02; Sriracha,#e03010,heat:0.25 sugar:0.1; BBQ sauce,#5c1808,sugar:0.3 salt:0.02; Balsamic vinegar,#2c0c08,sour:0.25 sugar:0.12; White vinegar,#e8ece8,sour:0.5; Rice vinegar,#ece4b8,sour:0.3; Honey,#e89c10,sugar:0.8 rate:10; Maple syrup,#a8540c,sugar:0.65; Chocolate sauce,#3c1c0c,sugar:0.5; Peanut butter,#b8782c,fat:0.5 rate:8; Jam,#a01030,sugar:0.6 rate:10; Hummus,#d8bc80,salt:0.012; Salsa,#c43820,salt:0.012; Curry paste,#c86a10,heat:0.2 salt:0.05; Miso,#b88040,salt:0.12 umami:0.15 rate:8; Tahini,#c8ac78,fat:0.5; Gravy,#7a4418,salt:0.012; Salad dressing,#dcc460,sour:0.12 fat:0.5 salt:0.012
`);
// Shakers: flick the phone to shake, or tip it to pour (too fast, usually).
group('Seasonings & spices', { kind: 'pour', shape: 'shaker', rate: 2.5, powder: 1 }, `
Salt,#ffffff,salt:1 tag:salt; Sea salt flakes,#f4f4f4,salt:1; Garlic salt,#eee8d4,salt:0.7; MSG,#fafafa,umami:1 salt:0.3; Black pepper,#3a342c,heat:0.15; White pepper,#d8d0b8,heat:0.15; Chilli flakes,#c42810,heat:1; Cayenne,#c83410,heat:1.6; Paprika,#c8461c; Smoked paprika,#a83414; Cumin,#9a6c2c; Coriander seed,#b8944c; Turmeric,#e8a808; Curry powder,#d8920c,heat:0.2; Garam masala,#8a5420; Five spice,#7c4a24; Cinnamon,#9a5420; Nutmeg,#8c5c34; Clove,#5a3420; Cardamom,#8a9a60; Ginger powder,#d8b060,heat:0.2; Onion powder,#e4d8bc; Garlic powder,#eadcb8; Italian herbs,#6c7c3c; Za'atar,#7a7434,salt:0.1; Sumac,#8c1c2c,sour:0.3; Furikake,#3c4420,salt:0.2; Stock powder,#d0a030,salt:0.45 umami:0.3
`);
group('Baking', { kind: 'pour', shape: 'bag', rate: 40, powder: 1 }, `
Flour,#f6f0e0,tag:flour; Bread flour,#f4ecd8,tag:flour; Cornflour,#faf8f0; Sugar,#fcfcfc,sugar:1 rate:20; Brown sugar,#b87838,sugar:1 rate:20; Icing sugar,#ffffff,sugar:1; Baking powder,#f0f0ea,rate:4; Baking soda,#f8f8f4,rate:6 salt:0.1; Yeast,#d0b080,rate:4; Cocoa powder,#5c2c14; Breadcrumb mix,#d8a860
`);
export const LIST = Object.values(C);
// Made in the kitchen, so not on the pantry shelves.
C.pancake = { id: 'pancake', name: 'Pancake', color: '#f0d890', done: '#d8a048', cat: 'Bread & dough', kind: 'food', shape: 'patty', g: 100, cook: 14, raw: 0, tags: ['pancake'] };
function made(id, name, color, extra) { C[id] = { id, name, color, done: '#c8862c', cat: 'Bread & dough', kind: 'food', shape: 'patty', g: 100, cook: 16, raw: 1, tags: [id], made: 1, ...extra }; }
made('omelette', 'Omelette', '#f6d24a', { shape: 'fold', cat: 'Dairy & eggs', raw: 0, tags: ['omelette', 'egg'], done: '#f0c040' });
made('scrambled-eggs', 'Scrambled eggs', '#f8d038', { shape: 'mound', cat: 'Dairy & eggs', raw: 0, tags: ['scrambled-eggs', 'egg'], done: '#f4c830' });
made('cake', 'Cake', '#f4dc9a', { shape: 'cake', cook: 30, raw: 0 });
made('bread-dough', 'Dough', '#f0e2c4', { shape: 'mound', cook: 36, raw: 0, tags: ['bread-dough', 'dough', 'bread'] });
made('fresh-pasta', 'Fresh pasta', '#f2d478', { shape: 'mound', cook: 18, raw: 0, cat: 'Grains & pasta', boil: 1, tags: ['fresh-pasta', 'pasta', 'grain'] });
made('whipped-cream', 'Whipped cream', '#fffdf6', { shape: 'mound', cat: 'Dairy & eggs', fat: 8 });
made('mash', 'Mashed potato', '#f4e4ac', { shape: 'mound', cat: 'Vegetables', tags: ['mash', 'potato', 'veg'] });
made('guacamole', 'Guacamole', '#8aa83c', { shape: 'mound', cat: 'Vegetables', tags: ['guacamole', 'veg'] });
for (const id of ['butter', 'chocolate', 'ice-cream']) C[id].melt = 1;
for (const [id, name, color, extra] of [['batter', 'Batter', '#f0d890', {}], ['cake-batter', 'Cake batter', '#f4dc9a', { sugar: 0.2 }], ['beaten-egg', 'Beaten egg', '#f8cc30', {}], ['custard', 'Custard', '#f8d860', { sugar: 0.12 }], ['caramel', 'Caramel', '#b86a14', { sugar: 1 }], ['vinaigrette', 'Vinaigrette', '#c8b838', { sour: 0.12, fat: 0.7 }], ['smoothie', 'Smoothie', '#e86a8a', { sugar: 0.08 }], ['white-sauce', 'White sauce', '#f4eccc', { fat: 0.2 }]])
  C[id] = { id, name, color, kind: 'pour', shape: 'bottle', rate: 30, made: 1, tags: [id], ...extra };
C['melted-butter'].made = 1;
export const PANTRY = C;
export const CATS = [...new Set(LIST.map((d) => d.cat))];
