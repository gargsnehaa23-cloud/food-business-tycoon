// ===== Game rules. No screen code here: ui.js draws what this file calculates. =====
// Every action returns { ok, msg } so the UI can show a message.

let state = null;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const random = (min, max) => min + Math.random() * (max - min);
const ok = msg => ({ ok: true, msg });
const fail = msg => ({ ok: false, msg });
const money = n => (n < 0 ? '-₹' : '₹') + Math.abs(Math.round(n)).toLocaleString('en-IN');

// ---------- Save / load ----------
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }
  catch (e) { console.warn('Could not save:', e); }
}
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    state = data && data.brand && Array.isArray(data.products) ? data : null;
  } catch (e) { state = null; }
  return state;
}
function resetGame() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* storage blocked */ }
  state = null;
}

function newGame(name, style, audience) {
  state = {
    brand: { name, style, audience },
    cash: START_CASH, month: 1, reputation: 20, awareness: 10, level: 1,
    products: [],
    staff: { designer: 0, marketer: 0, manager: 0 },
    locations: [],
    modifiers: [],          // temporary demand effects from events
    boost: 0,               // demand boost from this month's campaigns
    used: [],               // campaigns already run this month
    spend: { production: 0, design: 0, marketing: 0, expansion: 0, hiring: 0, events: 0 },
    otherIncome: 0,         // money earned from events this month
    revenue: 0, expenses: 0, unitsSold: 0,
    history: [],
    trend: 1,
    rivals: COMPETITOR_NAMES.map((n, i) => ({ name: n, strength: 40 + i * 10 })),
    event: null, lastEvent: -1,
    achievements: [],
    log: ['Your food business opens with ' + money(START_CASH) + ' in capital.'],
    over: false
  };
  save();
}

// ---------- Helpers ----------
function pay(amount, category) {
  if (state.cash < amount) return false;
  state.cash -= amount;
  state.spend[category] += amount;
  return true;
}
const addLog = text => { state.log.unshift(`M${state.month}: ${text}`); state.log = state.log.slice(0, 30); };
const collection = id => COLLECTIONS.find(c => c.id === id);
const productName = id => collection(id).names[state.brand.style];
const unitCost = id => Math.round(collection(id).cost * STYLES[state.brand.style].cost * (1 - 0.06 * state.staff.manager));
const fairPrice = id => Math.round(collection(id).price * STYLES[state.brand.style].price);

// 1.0 = normal market. Indian food sells more around the festive season (Sep-Nov).
function calendarMonth() { return (state.month - 1) % 12; }   // game starts in January
function seasonFactor() {
  const m = calendarMonth();
  const festive = m >= 8 && m <= 10;
  if (state.brand.style === 'Indian') return festive ? 1.4 : 1;
  return festive ? 1.1 : 1;
}
const competitionFactor = () => {
  const avg = state.rivals.reduce((t, r) => t + r.strength, 0) / state.rivals.length;
  return clamp(1.2 - avg / 250, 0.8, 1.15);
};
const reach = () => (1 + state.locations.reduce((t, id) => t + LOCATIONS.find(l => l.id === id).reach, 0))
                    * (1 + 0.05 * state.staff.manager);
const eventFactor = () => clamp(1 + state.modifiers.reduce((t, m) => t + m.demand, 0), 0.3, 2);

// Expected number of plates customers want this month at the current price
function demandFor(product) {
  const c = collection(product.id);
  const style = STYLES[state.brand.style];
  const aud = AUDIENCES[state.brand.audience];
  const priceEffect = Math.min(2.2, Math.pow(product.price / fairPrice(product.id), -aud.sensitivity));
  const ageing = 0.07 / (1 + 0.5 * state.staff.designer);
  const freshness = Math.max(0.45, 1 - ageing * product.age);
  return Math.round(
    c.demand * style.demand * aud.fit[state.brand.style] * priceEffect * freshness *
    (0.75 + state.awareness / 150) * (0.75 + state.reputation / 200) *
    state.trend * seasonFactor() * competitionFactor() * eventFactor() *
    reach() * (1 + state.boost + 0.05 * state.staff.designer)
  );
}

const monthlySalaries = () => Object.keys(ROLES).reduce((t, r) => t + ROLES[r].salary * state.staff[r], 0);
const monthlyRent = () => BASE_RENT + state.locations.reduce((t, id) => t + LOCATIONS.find(l => l.id === id).rent, 0);
const spentSoFar = () => Object.values(state.spend).reduce((a, b) => a + b, 0);

// ---------- Player actions ----------
function launchCollection(id, units) {
  const c = collection(id);
  units = Math.floor(Number(units));
  if (!(units >= 1 && units <= 20000)) return fail('Enter a quantity from 1 to 20,000.');
  if (state.level < c.level) return fail(`Unlocks at level ${c.level}.`);
  if (state.products.some(p => p.id === id)) return fail('Already launched.');
  const total = c.fee + unitCost(id) * units;
  if (state.cash < total) return fail(`You need ${money(total)}.`);
  pay(c.fee, 'design');
  pay(unitCost(id) * units, 'production');
  state.products.push({ id, price: fairPrice(id), stock: units, age: 0, lastSold: 0, lastDemand: 0 });
  state.awareness = clamp(state.awareness + 2, 0, 100);
  addLog(`Added ${productName(id)} to the menu.`);
  return ok(`${productName(id)} is live with ${units} plates!`);
}

function restock(id, units) {
  const p = state.products.find(x => x.id === id);
  units = Math.floor(Number(units));
  if (!p || !(units >= 1 && units <= 20000)) return fail('Enter a quantity from 1 to 20,000.');
  const total = unitCost(id) * units;
  if (!pay(total, 'production')) return fail(`You need ${money(total)}.`);
  p.stock += units;
  return ok(`Cooked ${units} plates for ${money(total)}.`);
}

function setPrice(id, price) {
  const p = state.products.find(x => x.id === id);
  price = Math.round(Number(price));
  if (!p || !(price >= 1 && price <= 1000000)) return fail('Enter a valid price.');
  p.price = price;
  return ok(`Price set to ${money(price)}.`);
}

function refreshDesign(id) {
  const p = state.products.find(x => x.id === id);
  const cost = Math.round(collection(id).fee * 0.6);
  if (!pay(cost, 'design')) return fail(`You need ${money(cost)}.`);
  p.age = 0;
  return ok(`${productName(id)} has an improved recipe.`);
}

function clearStock(id) {
  const p = state.products.find(x => x.id === id);
  if (!p.stock) return fail('No stock to clear.');
  const income = Math.round(p.stock * unitCost(id) * 0.6);
  state.cash += income;
  state.otherIncome += income;
  const count = p.stock;
  p.stock = 0;
  return ok(`Sold ${count} plates at clearance for ${money(income)}.`);
}

function hire(role) {
  const r = ROLES[role];
  if (state.staff[role] >= r.max) return fail('Team is full for this role.');
  if (!pay(r.salary, 'hiring')) return fail(`Hiring fee is ${money(r.salary)}.`);
  state.staff[role]++;
  addLog(`Hired a ${r.title.toLowerCase()}.`);
  return ok(`${r.title} joined the team!`);
}

function letGo(role) {
  if (!state.staff[role]) return fail('Nobody in this role.');
  state.staff[role]--;
  addLog(`A ${ROLES[role].title.toLowerCase()} left.`);
  return ok('Team updated. Their salary stops now.');
}

function runCampaign(key, strategyKey) {
  const c = CAMPAIGNS[key];
  const s = STRATEGIES[strategyKey];
  if (state.level < c.level) return fail(`Unlocks at level ${c.level}.`);
  if (state.used.includes(key)) return fail('Already run this month.');
  const cost = Math.round(c.cost * s.cost);
  if (!pay(cost, 'marketing')) return fail(`You need ${money(cost)}.`);
  const skill = 1 + 0.25 * state.staff.marketer;
  const awGain = Math.round(c.awareness * s.aw * skill * (1 - state.awareness / 130));
  const boost = c.boost * s.boost * skill;
  state.awareness = clamp(state.awareness + awGain, 0, 100);
  state.boost = Math.min(0.6, state.boost + boost);
  state.reputation = clamp(state.reputation + c.rep + s.rep, 0, 100);
  state.used.push(key);
  addLog(`Ran ${c.title} (${s.title}).`);
  return ok(`+${awGain} awareness, +${Math.round(boost * 100)}% demand this month.`);
}

function openLocation(id) {
  const l = LOCATIONS.find(x => x.id === id);
  if (state.locations.includes(id)) return fail('Already open.');
  if (state.level < l.level) return fail(`Unlocks at level ${l.level}.`);
  if (!pay(l.cost, 'expansion')) return fail(`You need ${money(l.cost)}.`);
  state.locations.push(id);
  state.awareness = clamp(state.awareness + 8, 0, 100);
  addLog(`Opened ${l.name}.`);
  return ok(`${l.name} is now open!`);
}

// ---------- Challenges ----------
const eventScale = () => [1, 1.5, 2.5, 5, 10][state.level - 1];

// How much cash a choice needs up front (0 if free)
const choiceCost = ch => ch.cash < 0 ? Math.round(-ch.cash * eventScale()) : 0;

function resolveEvent(index) {
  const ev = EVENTS[state.event.id];
  const choice = ev.choices[index];
  if (!choice) return fail('Unknown choice.');
  const cost = choiceCost(choice);
  if (cost > 0 && state.cash < cost) return fail('Not enough cash for that choice.');

  let out = choice;
  let cashChange = 0;
  if (choice.risk !== undefined) {
    out = Math.random() < choice.risk ? choice.win : choice.lose;
    cashChange -= cost;
    if (cost) pay(cost, 'events');
  }
  if (out.cash) {
    const amount = Math.round(out.cash * eventScale());
    cashChange += amount;
    if (amount < 0) { state.cash += amount; state.spend.events -= amount; }
    else { state.cash += amount; state.otherIncome += amount; }
  }
  state.reputation = clamp(state.reputation + (out.rep || 0), 0, 100);
  state.awareness = clamp(state.awareness + (out.aw || 0), 0, 100);
  if (out.demand) state.modifiers.push({ label: ev.title, demand: out.demand, months: out.months });
  if (out.stockLoss) state.products.forEach(p => p.stock -= Math.round(p.stock * out.stockLoss));
  if (out.rival) {
    const r = state.rivals.find(x => x.name === state.event.rival);
    r.strength = clamp(r.strength + out.rival, 10, 100);
  }

  const parts = [];
  if (cashChange) parts.push(`Cash ${cashChange > 0 ? '+' : ''}${money(cashChange)}`);
  if (out.rep) parts.push(`Reputation ${out.rep > 0 ? '+' : ''}${out.rep}`);
  if (out.aw) parts.push(`Awareness +${out.aw}`);
  if (out.demand) parts.push(`Demand ${out.demand > 0 ? '+' : ''}${Math.round(out.demand * 100)}% for ${out.months} month(s)`);
  if (out.stockLoss) parts.push(`${out.stockLoss * 100}% of stock lost`);
  const result = out.result.replace('{rival}', state.event.rival);
  addLog(`${ev.title}: ${result}`);
  state.event = null;
  return { ok: true, msg: result, effects: parts.join(' · ') || 'No immediate change' };
}

// ---------- End of month ----------
function nextMonth() {
  if (state.event) return fail('Make your business decision first.');
  if (state.over) return fail('This company has closed. Restart to play again.');

  let sales = 0, sold = 0, missed = 0;
  state.products.forEach(p => {
    const demand = Math.round(demandFor(p) * random(0.9, 1.1));
    const units = Math.min(demand, p.stock);
    p.stock -= units;
    p.lastSold = units;
    p.lastDemand = demand;
    p.age++;
    sales += units * p.price;
    sold += units;
    missed += demand - units;
  });

  const salaries = monthlySalaries();
  const rent = monthlyRent();
  state.cash += sales - salaries - rent;          // bills are paid even if cash goes negative
  const revenue = sales + state.otherIncome;
  const expenses = spentSoFar() + salaries + rent;
  state.revenue += revenue;
  state.expenses += expenses;
  state.unitsSold += sold;

  // reputation: fair prices help, sell-outs and overpricing hurt
  // good recipes raise reputation, but it gets harder near the top
  let rep = 0;
  if (sold > 0 && Math.random() > state.reputation / 110) rep += 1 + (state.staff.designer > 1 ? 1 : 0);
  if (missed > sold * 0.5 && missed > 20) rep -= 2;
  if (state.products.some(p => p.price > fairPrice(p.id) * 1.6)) rep -= 3;
  state.reputation = clamp(state.reputation + rep, 0, 100);

  const report = {
    month: state.month, sales, other: state.otherIncome, revenue, expenses,
    profit: revenue - expenses, sold, missed,
    breakdown: { ...state.spend, salaries, rent }
  };
  state.history.push({ month: state.month, revenue, expenses, profit: report.profit,
                       cash: state.cash, rep: state.reputation, aw: state.awareness, breakdown: report.breakdown });
  state.history = state.history.slice(-24);
  addLog(`Sold ${sold} plates, profit ${money(report.profit)}.`);

  // prepare the next month
  state.month++;
  state.boost = 0;
  state.used = [];
  state.otherIncome = 0;
  Object.keys(state.spend).forEach(k => state.spend[k] = 0);
  state.awareness = clamp(Math.round(state.awareness * 0.92 + 2 * state.staff.marketer), 0, 100);
  state.modifiers.forEach(m => m.months--);
  state.modifiers = state.modifiers.filter(m => m.months > 0);
  state.trend = +clamp(state.trend + random(-0.1, 0.1), 0.8, 1.25).toFixed(2);
  state.rivals.forEach(r => r.strength = Math.round(clamp(r.strength + random(-7, 8), 15, 95)));

  if (state.cash < BANKRUPT_AT) { state.over = true; report.bankrupt = true; }
  else if (Math.random() < 0.7) {
    let id;
    do { id = Math.floor(Math.random() * EVENTS.length); } while (id === state.lastEvent);
    const rival = state.rivals[Math.floor(Math.random() * state.rivals.length)].name;
    state.event = { id, rival };
    state.lastEvent = id;
  }
  return { ok: true, report };
}

// ---------- Levels and achievements (returns messages for anything new) ----------
function checkProgress() {
  const news = [];
  let next = LEVELS[state.level];
  while (next && state.revenue >= next.revenue && state.reputation >= next.rep) {
    state.level++;
    news.push(`🎉 Level ${state.level}: ${next.name}! New options unlocked.`);
    next = LEVELS[state.level];
  }
  ACHIEVEMENTS.forEach(a => {
    if (!state.achievements.includes(a.id) && a.test(state)) {
      state.achievements.push(a.id);
      news.push(`${a.icon} Achievement: ${a.name}`);
    }
  });
  return news;
}
