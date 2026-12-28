// ===== Screen code. It only draws the state and calls functions from game.js. =====
const app = document.getElementById('app');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const btn = (action, label, args = '', off = false, cls = '') =>
  `<button class="${cls}" data-do="${action}" data-args="${args}" ${off ? 'disabled' : ''}>${label}</button>`;
const card = html => `<div class="card">${html}</div>`;
const section = (title, cards) => `<h2>${title}</h2><div class="grid">${cards}</div>`;
let toastTimer;

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.style.display = 'none', 4000);
}

function startScreen() {
  const options = obj => Object.keys(obj).map(k => `<option>${k}</option>`).join('');
  app.innerHTML = card(`<h3>Start your food business</h3>
    <p><input id="name" maxlength="30" placeholder="Business name"></p>
    <p>Cuisine: <select id="style">${options(STYLES)}</select></p>
    <p>Customers: <select id="aud">${options(AUDIENCES)}</select></p>
    ${btn('start', 'Start game')}`);
}

function render() {
  if (!state) return startScreen();
  const s = state;
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const next = LEVELS[s.level];

  const stats = [['Cash', money(s.cash)], ['Month', `${s.month} (${months[calendarMonth()]})`],
    ['Level', `${s.level} · ${LEVELS[s.level - 1].name}`], ['Reputation', s.reputation],
    ['Awareness', s.awareness], ['Plates sold', s.unitsSold.toLocaleString('en-IN')]]
    .map(([k, v]) => card(`${k}<b>${v}</b>`)).join('');

  let event = '';
  if (s.event && !s.over) {
    const ev = EVENTS[s.event.id];
    event = `<div class="card event"><h3>⚡ ${ev.title}</h3><p>${ev.text}</p>` +
      ev.choices.map((c, i) => btn('event', c.label + (choiceCost(c) ? ` (${money(choiceCost(c))})` : ''), i,
        choiceCost(c) > s.cash)).join('') + '</div>';
  }

  const menu = COLLECTIONS.map(c => {
    const p = s.products.find(x => x.id === c.id);
    const title = `<h3>${c.icon} ${productName(c.id)}</h3>`;
    if (!p) {
      if (s.level < c.level) return card(`${title}<p>🔒 Unlocks at level ${c.level}</p>`);
      return card(`${title}<p>Cost ${money(unitCost(c.id))} · Price ${money(fairPrice(c.id))} per plate</p>
        <p>Launch fee ${money(c.fee)}</p>
        <input type="number" id="new-${c.id}" value="200" min="1"> ${btn('launch', 'Add to menu', c.id)}`);
    }
    return card(`${title}<p>Stock: <b>${p.stock}</b> plates · Cost ${money(unitCost(c.id))}</p>
      <p>Last month: sold ${p.lastSold} of ${p.lastDemand} wanted</p>
      <p>Fair price ${money(fairPrice(c.id))}</p>
      <input type="number" id="price-${c.id}" value="${p.price}" min="1"> ${btn('price', 'Set price', c.id)}
      <input type="number" id="qty-${c.id}" value="200" min="1"> ${btn('restock', 'Cook', c.id, false, 'alt')}
      <p>${btn('recipe', `New recipe (${money(Math.round(c.fee * 0.6))})`, c.id)}
      ${btn('clear', 'Clearance sale', c.id, !p.stock)}</p>`);
  }).join('');

  const team = Object.entries(ROLES).map(([k, r]) => card(`<h3>${r.icon} ${r.title} (${s.staff[k]}/${r.max})</h3>
    <p>${r.info}</p><p>Salary ${money(r.salary)} a month</p>
    ${btn('hire', 'Hire', k, s.staff[k] >= r.max)}${btn('fire', 'Let go', k, !s.staff[k])}`)).join('');

  const marketing = Object.entries(CAMPAIGNS).map(([k, c]) => card(`<h3>${c.title}</h3>` +
    (s.level < c.level ? `<p>🔒 Unlocks at level ${c.level}</p>` : s.used.includes(k) ? '<p>✅ Done this month</p>' :
      Object.entries(STRATEGIES).map(([sk, st]) =>
        btn('campaign', `${st.title} ${money(Math.round(c.cost * st.cost))}`, `${k},${sk}`)).join('')))).join('');

  const places = LOCATIONS.map(l => card(`<h3>${l.icon} ${l.name}</h3>
    <p>Open for ${money(l.cost)} · Rent ${money(l.rent)} a month</p>` +
    (s.locations.includes(l.id) ? '<p>✅ Open</p>' : s.level < l.level ? `<p>🔒 Unlocks at level ${l.level}</p>` :
      btn('open', 'Open', l.id)))).join('');

  const last = s.history[s.history.length - 1];
  const report = card(!last ? 'No report yet. Add a dish and press Next month.' :
    `<h3>Month ${last.month}</h3><p>Revenue ${money(last.revenue)}</p><p>Expenses ${money(last.expenses)}</p>
     <p><b>Profit ${money(last.profit)}</b></p>` +
     Object.entries(last.breakdown).filter(([, v]) => v).map(([k, v]) =>
       `<p>${k === 'design' ? 'recipe' : k}: ${money(v)}</p>`).join(''));

  app.innerHTML = `<h2>${STYLES[s.brand.style].icon} ${esc(s.brand.name)}</h2>
    <div class="stats">${stats}</div>
    ${next ? `<p>Next level: total revenue ${money(next.revenue)} (now ${money(s.revenue)}) and reputation ${next.rep}</p>` : ''}
    ${s.over ? '<div class="card event"><h3>💸 Bankrupt! Restart to play again.</h3></div>' : event}
    ${btn('next', 'Next month ▶', '', s.over || !!s.event, 'big alt')}
    ${section('Menu', menu)}${section('Team', team)}${section('Marketing', marketing)}
    ${section('Outlets', places)}
    ${section('Report', report)}
    ${section('Rivals', s.rivals.map(r => card(`${r.name}<p>Strength ${r.strength}/100</p>`)).join(''))}
    ${section('Achievements', ACHIEVEMENTS.map(a => card(`${s.achievements.includes(a.id) ? a.icon : '🔒'} ${a.name}`)).join(''))}
    ${section('History', card(s.log.map(l => `<p>${esc(l)}</p>`).join('')))}
    <p>${btn('reset', 'Restart game')}</p>`;
}

const value = id => document.getElementById(id).value;
const actions = {
  start: () => {
    newGame(value('name').trim() || 'My Kitchen', value('style'), value('aud'));
    return { msg: 'Your kitchen is open!' };
  },
  launch: id => launchCollection(id, value('new-' + id)),
  restock: id => restock(id, value('qty-' + id)),
  price: id => setPrice(id, value('price-' + id)),
  recipe: refreshDesign,
  clear: clearStock,
  hire,
  fire: letGo,
  campaign: runCampaign,
  open: openLocation,
  event: i => {
    const r = resolveEvent(Number(i));
    if (r.effects) r.msg += '\n' + r.effects;
    return r;
  },
  next: () => {
    const r = nextMonth();
    if (r.ok) r.msg = r.report.bankrupt ? 'You went bankrupt.' :
      `Sold ${r.report.sold} plates. Profit ${money(r.report.profit)}`;
    return r;
  },
  reset: () => {
    if (!confirm('Delete your saved game and restart?')) return null;
    resetGame();
    return { msg: 'Game reset.' };
  }
};

app.addEventListener('click', e => {
  const b = e.target.closest('button[data-do]');
  if (!b) return;
  const args = b.dataset.args ? b.dataset.args.split(',') : [];
  const result = actions[b.dataset.do](...args);
  if (!result) return;
  let msg = result.msg;
  if (state) {
    msg = [msg, ...checkProgress()].join('\n');
    save();
  }
  render();
  toast(msg);
});

load();
render();
