import { fetchLibrary, smallCapsule } from './steam.js';

const $ = id => document.getElementById(id);
const COLORS = ['#ffc53d', '#ff6b8b', '#4ad0c4', '#8f7bff'];
const state = {
  games: [],
  ignored: [],
  collections: [
    { name: 'Completed Single Player', enabled: false, games: [] },
    { name: 'Fun Games', enabled: true, games: [] }
  ],
  ...await chrome.storage.local.get(['games', 'ignored', 'collections'])
};
let current = null, spinning = false, turn = 0;
const rerolled = new Set();

const save = () => chrome.storage.local.set(state);
const say = text => { $('status').textContent = text; };
const toggle = (list, id) => list.includes(id) ? list.splice(list.indexOf(id), 1) : list.push(id);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// A game is out if ignored, or in ANY collection that is switched off
function eligible() {
  const out = new Set(state.ignored);
  state.collections.filter(c => !c.enabled).forEach(c => c.games.forEach(id => out.add(id)));
  return state.games.filter(g => !out.has(g.id));
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function draw(slices) {
  const ctx = $('wheel').getContext('2d');
  const n = slices.length || 1, step = 2 * Math.PI / n;
  ctx.clearRect(0, 0, 840, 840);
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.translate(420, 420);
    ctx.rotate(i * step - Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 410, 0, step);
    ctx.fillStyle = COLORS[(i + (n % 4 === 1 && i === n - 1 ? 1 : 0)) % 4];
    ctx.fill();
    ctx.rotate(step / 2);
    const label = slices[i]?.name ?? '';
    ctx.fillStyle = '#171430';
    ctx.font = '600 26px system-ui';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.length > 22 ? label.slice(0, 21) + '…' : label, 390, 0);
    ctx.restore();
  }
}

function spin() {
  if (spinning) return;
  let pool = eligible().filter(g => !rerolled.has(g.id));
  if (!pool.length) { rerolled.clear(); pool = eligible(); }
  if (!pool.length) return say('Nothing to spin. Sync your library or switch a collection on.');
  // Winner is drawn from the whole pool; the wheel shows it among 11 others
  const winner = pool[Math.floor(Math.random() * pool.length)];
  const slices = shuffle([winner, ...shuffle(pool.filter(g => g !== winner)).slice(0, 11)]);
  draw(slices);
  spinning = true;
  $('result').hidden = true;
  $('spin').disabled = true;
  say(`Spinning ${pool.length} games…`);
  const center = (slices.indexOf(winner) + 0.5) * 360 / slices.length;
  turn += 360 * 5 + ((360 - center - turn % 360) + 360) % 360;
  $('wheel').style.transform = `rotate(${turn}deg)`;
  const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 4100;
  setTimeout(() => {
    spinning = false;
    $('spin').disabled = false;
    say('');
    show(winner);
  }, wait);
}

async function show(game) {
  current = game;
  $('result').hidden = false;
  $('name').textContent = game.name;
  $('played').textContent = game.minutes ? `${(game.minutes / 60).toFixed(1)} hours played` : 'Never played';
  $('play').href = `steam://run/${game.id}`;
  $('art').hidden = true;
  renderMember();
  const url = await smallCapsule(game.id).catch(() => null);
  if (current !== game || !url) return;
  Object.assign($('art'), { src: url, alt: game.name, hidden: false });
}

function renderMember() {
  if (!current) return;
  $('ignore').textContent = state.ignored.includes(current.id) ? 'Stop ignoring' : 'Ignore game';
  $('member').replaceChildren(...state.collections.map(c => el('label', {},
    el('input', { type: 'checkbox', checked: c.games.includes(current.id),
      onchange: () => { toggle(c.games, current.id); changed(); } }), c.name)));
}

function render() {
  $('collections').replaceChildren(...state.collections.map((c, i) => el('li', {},
    el('label', {},
      el('input', { type: 'checkbox', checked: c.enabled,
        onchange: () => { c.enabled = !c.enabled; changed(); } }),
      c.name, el('small', { textContent: `${c.games.length} games` })),
    el('button', { textContent: 'Delete', onclick: e => {
      // Second click confirms
      if (e.target.textContent === 'Delete') return void (e.target.textContent = 'Confirm delete');
      state.collections.splice(i, 1); changed();
    } }))));
  $('ignoredCount').textContent = state.ignored.length;
  $('ignored').replaceChildren(...state.ignored.map(id => el('li', {},
    el('span', { textContent: state.games.find(g => g.id === id)?.name ?? `App ${id}` }),
    el('button', { textContent: 'Restore', onclick: () => { toggle(state.ignored, id); changed(); } }))));
  if (!spinning) draw(shuffle(eligible()).slice(0, 12));
  renderMember();
}

function changed() { save(); render(); say(`${eligible().length} games in the roulette.`); }

$('sync').onclick = async () => {
  $('sync').disabled = true;
  say('Syncing…');
  try { state.games = await fetchLibrary(); changed(); }
  catch (err) { say(err.message); }
  $('sync').disabled = false;
};
$('spin').onclick = () => { rerolled.clear(); spin(); };
$('reroll').onclick = () => { rerolled.add(current.id); spin(); };
$('ignore').onclick = () => { toggle(state.ignored, current.id); changed(); };
$('add').onclick = () => {
  const name = $('newName').value.trim();
  if (!name || state.collections.some(c => c.name === name)) return say('Enter a new, unused name.');
  state.collections.push({ name, enabled: true, games: [] });
  $('newName').value = '';
  changed();
};
$('search').oninput = () => {
  const q = $('search').value.trim().toLowerCase();
  const found = q ? state.games.filter(g => g.name.toLowerCase().includes(q)).slice(0, 15) : [];
  $('matches').replaceChildren(...found.map(g => el('li', {},
    el('button', { className: 'link', textContent: g.name, onclick: () => { if (!spinning) show(g); } }))));
};
$('export').onclick = () => {
  const data = { app: 'steam-roulette', version: 1, collections: state.collections, ignored: state.ignored };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  el('a', { href: url, download: `steam-roulette-${new Date().toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('import').onclick = () => $('file').click();
// Import merges, so it never removes anything you already have
$('file').onchange = async () => {
  try {
    const data = JSON.parse(await $('file').files[0].text());
    const ids = list => Array.isArray(list) && list.every(Number.isInteger);
    const valid = data.app === 'steam-roulette' && ids(data.ignored) && Array.isArray(data.collections)
      && data.collections.every(c => typeof c?.name === 'string' && ids(c.games));
    if (!valid) throw new Error();
    for (const c of data.collections) {
      let mine = state.collections.find(m => m.name === c.name);
      if (!mine) state.collections.push(mine = { name: c.name, games: [] });
      mine.enabled = Boolean(c.enabled);
      mine.games = [...new Set([...mine.games, ...c.games])];
    }
    state.ignored = [...new Set([...state.ignored, ...data.ignored])];
    changed();
    say('Collections imported.');
  } catch { say('That file is not a Steam Roulette backup.'); }
  $('file').value = '';
};

render();
say(state.games.length ? `${eligible().length} games in the roulette.` : 'Sign in on Steam, then sync your library.');
