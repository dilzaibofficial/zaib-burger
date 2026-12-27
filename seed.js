// First-run content. After that everything lives in the database and is edited in /admin.
const img = (n) => `/img/${n}.webp`;
export const seed = {
  settings: {
    brand: 'ZAiB', brandSub: 'burger', currency: 'Rs ', deliveryFee: 0, open: true,
    phone: '', address: 'Karachi',
    burgerTitle: 'Built one drop at a time.', burgerProduct: 'zaib-double',
    menuTitle: 'The menu', menuNote: 'Turn the page. Tap a plus.',
    trayTitle: 'Load the tray.', trayNote: 'Tap anything. Watch the needle.',
    pizzaNote: 'Drag it round. Scroll to pull a slice.',
    checkoutTitle: 'Where are we taking it?'
  },
  products: [
    ['zaib-double', 'ZAiB Double', 'burgers', 890, 486, 'Two smashed beef patties, two cheddar, the whole garden.', 'b_double'],
    ['crisp-chick', 'Crisp Chick', 'burgers', 690, 340, 'Crackly chicken thigh, pickles and garlic mayo.', 'b_chicken'],
    ['solo', 'Solo Smash', 'burgers', 590, 280, 'One patty, one cheddar, no noise.', 'b_single'],
    ['triple-stack', 'Triple Stack', 'burgers', 1190, 610, 'Three patties. Bring a friend or do not.', 'b_tower'],
    ['blackout', 'Blackout', 'burgers', 790, 360, 'Charcoal bun, hot sauce, fresh chillies.', 'b_fire'],
    ['mushroom-melt', 'Mushroom Melt', 'burgers', 740, 330, 'Buttered mushrooms under white cheddar.', 'b_shroom'],
    ['house-fries', 'House Fries', 'fries', 290, 180, 'Skinny, salted, gone in a minute.', 'f_classic'],
    ['masala-fries', 'Masala Fries', 'fries', 340, 200, 'Tossed hot in our red masala.', 'f_masala'],
    ['cheese-drip', 'Cheese Drip', 'fries', 490, 320, 'Cheddar sauce, crispy beef bits, spring onion.', 'f_loaded'],
    ['fat-wedges', 'Skin-on Wedges', 'fries', 360, 260, 'Thick cut and roasted twice.', 'f_wedges'],
    ['nuggets', 'Nugget Heap', 'fries', 520, 240, 'Twelve pieces, one sauce of your choice.', 'f_nuggets'],
    ['bucket', 'Drum Bucket', 'fries', 1290, 900, 'Eleven crunchy drumsticks to share.', 'f_bucket'],
    ['cola', 'ZAiB Cola', 'extras', 150, 330, 'Ice cold, 330 ml.', 'd_cola'],
    ['lime', 'ZAiB Lime', 'extras', 150, 330, 'Sharp and fizzy, 330 ml.', 'd_lime'],
    ['dips', 'Three Dips', 'extras', 180, 90, 'Chilli, mustard and garlic.', 's_dips'],
    ['donut', 'Choc Donut', 'extras', 240, 120, 'Dark chocolate and party sprinkles.', 's_donut'],
    ['pepperoni', 'Beef Pepperoni', 'pizza', 1490, 620, 'Crisp beef pepperoni, basil, slow tomato.', 'p_pepperoni'],
    ['bianca', 'White Garden', 'pizza', 1390, 600, 'No tomato. Mushrooms, olives, four cheeses.', 'p_white'],
    ['tikka', 'Tikka Fire', 'pizza', 1590, 680, 'Charred chicken tikka, capsicum, red onion.', 'p_tikka'],
    ['for-two', 'For Two', 'combos', 1890, 1390, 'ZAiB Double, Crisp Chick, Cheese Drip, two drinks.', 'c_two'],
    ['full-double', 'The Full Double', 'combos', 1190, 996, 'ZAiB Double, House Fries, a cola.', 'c_double'],
    ['family', 'Family Table', 'combos', 3990, 2600, 'Bucket, pizza, nuggets, dips.', 'c_family'],
    ['pizza-night', 'Pizza Night', 'combos', 1790, 1370, 'Beef Pepperoni, two drinks, dips.', 'c_pizza'],
    ['crunch-box', 'Crunch Box', 'combos', 1690, 1230, 'Bucket, House Fries, dips.', 'c_crunch'],
    ['just-me', 'Just Me', 'combos', 990, 870, 'Solo Smash, wedges and a lime.', 'c_me']
  ].map(([id, name, category, price, grams, blurb, im], i) => ({ id, name, category, price, grams, blurb, image: img(im), sort: i, active: 1 })),
  layers: [
    ['Toasted heel', 52, 'Buttered, then pressed on the grill.', 'layer_00_heel'],
    ['Smashed beef', 112, 'Pressed thin so the edges go crisp.', 'layer_01_patty1'],
    ['Cheddar', 20, 'On while the beef is still loud.', 'layer_02_cheese1'],
    ['Second beef', 112, 'It would have been lonely otherwise.', 'layer_03_patty2'],
    ['Second cheddar', 20, 'Holds the upstairs to the downstairs.', 'layer_04_cheese2'],
    ['Pickles', 14, 'Cold, sharp, cut by hand.', 'layer_05_pickles'],
    ['Pink onion', 18, 'Raw rings with a bit of bite.', 'layer_06_onion'],
    ['Tomato', 46, 'Ripe today or not at all.', 'layer_07_tomato'],
    ['Chilli sauce', 14, 'You will want a napkin.', 'layer_08_sauce'],
    ['Lettuce', 24, 'For the crunch and your conscience.', 'layer_09_lettuce'],
    ['Seeded crown', 54, 'Soft, glossy, done.', 'layer_10_crown']
  ].map(([name, grams, note, im], i) => ({ name, grams, note, image: img(im), sort: i })),
  offers: [
    ['Double up', 'Two ZAiB Doubles and a House Fries.', 1690, 2070, '#e8315f', '#fff8f0', ['b_double', 'f_classic', 'b_double']],
    ['Slice club', 'A Beef Pepperoni, two drinks and three dips.', 1690, 1970, '#1f9d8b', '#e6f58a', ['p_pepperoni', 'd_cola', 's_dips']],
    ['Fry day', 'Masala Fries, Cheese Drip and Wedges. Any day.', 890, 1190, '#ff8a3d', '#2b1037', ['f_loaded', 'f_masala', 'f_wedges']],
    ['Bucket up', 'Drum Bucket, nuggets, a cola and a lime.', 1690, 2110, '#5b3fd6', '#ffd15c', ['f_bucket', 'f_nuggets', 'd_lime']],
    ['Sweet end', 'Three Choc Donuts for after.', 590, 720, '#ffb3cb', '#8a1038', ['s_donut', 's_donut', 's_donut']]
  ].map(([title, blurb, price, was, bg, ink, ims], i) => ({ title, blurb, price, was, bg, ink, images: ims.map(img), sort: i, active: 1 })),
  bites: [
    ['Two hands.', 'You will not put it down.', 'zaib-double', 'w_burger'],
    ['Pull harder.', 'The cheese fights back.', 'pepperoni', 'w_pizza'],
    ['Last one?', 'Nobody has ever meant that.', 'masala-fries', 'w_fries'],
    ['Loud lunch.', 'They can hear it next door.', 'crisp-chick', 'w_chicken'],
    ['Smoke first.', 'Then the chillies arrive.', 'tikka', 'w_tikka'],
    ['Room for it.', 'There is always room for it.', 'donut', 'w_donut']
  ].map(([title, line, product, im], i) => ({ title, line, product, image: img(im), sort: i }))
};
