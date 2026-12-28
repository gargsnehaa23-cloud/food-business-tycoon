// ===== All game numbers and text live here. Change these to customise your game. =====
const SAVE_KEY = 'foodTycoonSave_v1';
const START_CASH = 200000;
const BASE_RENT = 8000;
const BANKRUPT_AT = -50000;
const COMPETITOR_NAMES = ['Spice Hub', 'Tasty Corner', 'Royal Rasoi'];

const STYLES = {
  'Indian':    { icon: '🍛', cost: 1,    price: 1,    demand: 1.1 },
  'Chinese':   { icon: '🥡', cost: 1.05, price: 1.1,  demand: 1 },
  'Italian':   { icon: '🍝', cost: 1.25, price: 1.35, demand: 0.85 },
  'Fast Food': { icon: '🍔', cost: 0.95, price: 1,    demand: 1.05 }
};

// sensitivity: how strongly customers react to price. fit: how much they like each cuisine.
const AUDIENCES = {
  'Students':       { sensitivity: 2.0, fit: { 'Indian': 1,    'Chinese': 1.2, 'Italian': 0.9,  'Fast Food': 1.3 } },
  'Families':       { sensitivity: 1.5, fit: { 'Indian': 1.3,  'Chinese': 1,   'Italian': 1,    'Fast Food': 0.85 } },
  'Office Workers': { sensitivity: 1.2, fit: { 'Indian': 1.1,  'Chinese': 1.1, 'Italian': 1.15, 'Fast Food': 1 } }
};

const dish = (id, icon, level, cost, price, demand, fee, indian, chinese, italian, fast) => ({
  id, icon, level, cost, price, demand, fee,
  names: { 'Indian': indian, 'Chinese': chinese, 'Italian': italian, 'Fast Food': fast }
});

//        id       icon level cost price demand fee      Indian             Chinese             Italian              Fast Food
const COLLECTIONS = [
  dish('drink',   '☕', 1,  20,  60, 1500,  4000, 'Cold Coffee',  'Cold Coffee',  'Cold Coffee',  'Cold Coffee'),
  dish('snack',   '🍟', 1,  15,  45, 1200,  5000, 'French Fries', 'French Fries', 'French Fries', 'French Fries'),
  dish('quick',   '🍔', 1,  30,  90,  900,  7000, 'Veg Burger',   'Veg Burger',   'Veg Burger',   'Veg Burger'),
  dish('light',   '🥟', 2,  35,  90,  700, 15000, 'Veg Momos',    'Veg Momos',    'Veg Momos',    'Veg Momos'),
  dish('special', '🍕', 2,  80, 200,  450, 25000, 'Cheese Pizza', 'Cheese Pizza', 'Cheese Pizza', 'Cheese Pizza'),
  dish('main',    '🍝', 3, 100, 250,  600, 45000, 'Pasta',        'Pasta',        'Pasta',        'Pasta'),
  dish('premium', '🍱', 4, 160, 420,  600, 90000, 'Party Platter','Party Platter','Party Platter','Party Platter')
];

const ROLES = {
  designer: { icon: '👨‍🍳', title: 'Chef',     salary: 18000, max: 3, info: '+5% demand, dishes stay popular longer' },
  marketer: { icon: '📣',  title: 'Marketer', salary: 15000, max: 3, info: 'Stronger campaigns, keeps awareness up' },
  manager:  { icon: '🧑‍💼', title: 'Manager',  salary: 20000, max: 3, info: 'Cooking cost -6%, reach +5%' }
};

const CAMPAIGNS = {
  flyers:     { title: 'Pamphlets',       level: 1, cost: 3000,   awareness: 6,  boost: 0.05, rep: 0 },
  social:     { title: 'Social Media',    level: 1, cost: 8000,   awareness: 12, boost: 0.10, rep: 0 },
  influencer: { title: 'Food Blogger',    level: 2, cost: 25000,  awareness: 20, boost: 0.18, rep: 1 },
  billboard:  { title: 'Billboard',       level: 3, cost: 60000,  awareness: 28, boost: 0.22, rep: 1 },
  tv:         { title: 'TV Advertisement', level: 4, cost: 150000, awareness: 45, boost: 0.35, rep: 2 }
};

const STRATEGIES = {
  budget:  { title: 'Budget',  cost: 0.6, aw: 0.6, boost: 0.6, rep: 0 },
  normal:  { title: 'Normal',  cost: 1,   aw: 1,   boost: 1,   rep: 0 },
  premium: { title: 'Premium', cost: 1.8, aw: 1.4, boost: 1.4, rep: 1 }
};

const LOCATIONS = [
  { id: 'stall',      icon: '🛺', name: 'Food Stall',    level: 1, cost: 40000,   rent: 6000,   reach: 0.3 },
  { id: 'cafe',       icon: '☕', name: 'Café',          level: 2, cost: 150000,  rent: 20000,  reach: 0.6 },
  { id: 'restaurant', icon: '🍽️', name: 'Restaurant',    level: 3, cost: 500000,  rent: 60000,  reach: 1.2 },
  { id: 'cloud',      icon: '🛵', name: 'Cloud Kitchen', level: 4, cost: 1000000, rent: 100000, reach: 2 }
];

const LEVELS = [
  { name: 'Street Vendor',    revenue: 0,       rep: 0 },
  { name: 'Local Favourite',  revenue: 100000,  rep: 25 },
  { name: 'City Café',        revenue: 400000,  rep: 35 },
  { name: 'Restaurant Chain', revenue: 1500000, rep: 50 },
  { name: 'Food Empire',      revenue: 5000000, rep: 65 }
];

// cash is multiplied by your level. risk = chance of the "win" result.
const EVENTS = [
  { title: 'Food Inspection', text: 'An inspector is visiting your kitchen tomorrow.', choices: [
    { label: 'Deep clean the kitchen', cash: -8000, rep: 5, result: 'You passed with a clean report.' },
    { label: 'Do nothing', risk: 0.4, win: { result: 'The inspector was satisfied.' },
      lose: { cash: -12000, rep: -8, result: 'You were fined for hygiene.' } } ] },
  { title: 'Gas Price Rise', text: 'Cooking gas has become costlier.', choices: [
    { label: 'Pay the extra cost', cash: -7000, result: 'Kitchen keeps running as usual.' },
    { label: 'Make smaller portions', cash: 0, rep: -5, result: 'Customers noticed the smaller portions.' } ] },
  { title: 'Food Blogger Visit', text: 'A popular food blogger wants to review you.', choices: [
    { label: 'Serve a special tasting', cash: -6000, risk: 0.75,
      win: { rep: 6, aw: 12, result: 'The review was excellent!' }, lose: { rep: -3, aw: 5, result: 'The review was average.' } },
    { label: 'Politely decline', cash: 0, result: 'Life goes on.' } ] },
  { title: 'Wedding Catering Order', text: 'A family wants you to cater their wedding.', choices: [
    { label: 'Accept the order', risk: 0.75, win: { cash: 30000, rep: 4, result: 'Guests loved your food!' },
      lose: { cash: -8000, rep: -5, result: 'Food arrived late and the client was upset.' } },
    { label: 'Refuse', cash: 0, result: 'You stayed focused on your shop.' } ] },
  { title: 'Festival Fair', text: 'There is a food fair in your city.', choices: [
    { label: 'Book a counter', cash: -10000, aw: 15, demand: 0.2, months: 2, result: 'Your counter had long queues.' },
    { label: 'Skip it', cash: 0, result: 'You skipped the fair.' } ] },
  { title: 'Fridge Breakdown', text: 'Your fridge stopped working.', choices: [
    { label: 'Repair it now', cash: -9000, result: 'Your food was saved.' },
    { label: 'Throw away spoiled food', cash: 0, stockLoss: 0.3, result: 'Some food went to waste.' } ] },
  { title: 'Rival Discount', text: 'A rival has started a big discount.', choices: [
    { label: 'Offer a combo deal', cash: -8000, demand: 0.1, months: 2, rival: -8, result: 'Your combo beat {rival}.' },
    { label: 'Ignore them', cash: 0, demand: -0.15, months: 2, rival: 8, result: '{rival} took some of your customers.' } ] },
  { title: 'Health Trend', text: 'People want healthier food.', choices: [
    { label: 'Add healthy options', cash: -12000, rep: 4, demand: 0.15, months: 3, result: 'Health lovers are coming in.' },
    { label: 'Keep the same menu', cash: 0, demand: -0.1, months: 2, result: 'A few customers moved on.' } ] }
];

const ACHIEVEMENTS = [
  { id: 'first',  icon: '🍽️', name: 'First Dish',        test: s => s.products.length >= 1 },
  { id: 'menu',   icon: '📋', name: 'Full Menu (5 dishes)', test: s => s.products.length >= 5 },
  { id: 'plates', icon: '🔥', name: '10,000 Plates Sold', test: s => s.unitsSold >= 10000 },
  { id: 'team',   icon: '🤝', name: 'Dream Team',        test: s => s.staff.designer && s.staff.marketer && s.staff.manager },
  { id: 'outlet', icon: '🏪', name: 'First Outlet',      test: s => s.locations.length >= 1 },
  { id: 'star',   icon: '⭐', name: 'Reputation 75',     test: s => s.reputation >= 75 },
  { id: 'lakh',   icon: '💰', name: '₹10 Lakh Cash',     test: s => s.cash >= 1000000 }
];
