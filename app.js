import { startSnowDay } from './snowday.js';
import { applyTheme } from './themes.js';
import { playerCount, fetchLibrary, smallCapsule, signIn } from './steam.js';

const $ = id => document.getElementById(id);
const isPopup = location.search === '?popup';
document.documentElement.classList.toggle('popup', isPopup);
let theme;
const state = {
  games: [],
  ignored: [],
  stats: {},
  spins: 0,
  filter: 'all',
  theme: 'purple',
  vision: '',
  history: [],
  snowDay: false,
  syncedAt: 0,
  autoSync: false,
  locked: false,
  pending: null, // spun game not yet played, ignored or skipped
  mystery: true,
  hideSpin: false,
  hideFinder: false,
  collections: [
    { name: 'Completed Single Player', enabled: false, games: [] },
    { name: 'Fun Games', enabled: true, games: [] }
  ],
  ...await chrome.storage.local.get(['games', 'ignored', 'collections', 'stats', 'mystery', 'spins', 'hideSpin', 'hideFinder', 'pending', 'filter', 'theme', 'vision', 'history', 'snowDay', 'locked', 'syncedAt', 'autoSync'])
};
let current = null, spinning = false, turn = 0, fromSpin = false, slicesShown = [];
const JOKES = [
  ['Are you going to skip it again or play it this time?', 'It came back. It believes in you.'],
  ['This game is starting to take it personally.', 'You bought it. Remember? With money.', 'The backlog is watching.'],
  ['At this point just tell it you only want to be friends.', 'Skipping this is now your most played game.', 'Play it or ignore it. It deserves closure.']
];
const times = n => n === 1 ? '1 time' : `${n} times`;
const statsFor = id => state.stats[id] ??= { skips: 0, plays: 0 };

function renderStats(id) {
  const { skips = 0, plays = 0 } = state.stats[id] ?? {};
  $('stats').textContent = `Skipped ${times(skips)}. Play pressed ${times(plays)}.`;
  const tier = JOKES[skips >= 5 ? 2 : skips >= 2 ? 1 : 0];
  $('joke').textContent = skips ? tier[Math.floor(Math.random() * tier.length)] : '';
}
const rerolled = new Set();
theme = applyTheme(state.theme, state.vision);

const save = () => chrome.storage.local.set(state);
let fade;
// Confirmations disappear after 4 seconds; errors and instructions stay put
const say = text => {
  clearTimeout(fade);
  $('status').textContent = $('dialogStatus').textContent = text;
  if (/^(Stats reset|Collections imported|Key and SteamID64 removed|Saved|\d+ new game)/.test(text)) {
    fade = setTimeout(() => {
      $('dialogStatus').textContent = '';
      $('status').textContent = countLine();
    }, 4000);
  }
};
// Kept apart from collections so exports can never include the key
let { settings = {} } = await chrome.storage.local.get('settings');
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
  const limit = { never: 1, short: 120 }[state.filter] ?? Infinity; // minutes
  return state.games.filter(g => !out.has(g.id) && (g.minutes || 0) < limit);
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
  slicesShown = slices;
  const ctx = $('wheel').getContext('2d');
  const n = slices.length || 1, step = 2 * Math.PI / n;
  ctx.clearRect(0, 0, 840, 840);
  if (state.mystery) {
    ctx.beginPath();
    ctx.arc(420, 420, 410, 0, 2 * Math.PI);
    ctx.fillStyle = theme.mystery;
    ctx.fill();
    ctx.fillStyle = theme.mark;
    ctx.font = '700 600px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 420, 450);
    return;
  }
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.translate(420, 420);
    ctx.rotate(i * step - Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 410, 0, step);
    ctx.fillStyle = theme.wheel[(i + (n % 4 === 1 && i === n - 1 ? 1 : 0)) % 4];
    ctx.fill();
    ctx.rotate(step / 2);
    const label = slices[i]?.name ?? '';
    ctx.fillStyle = theme.label;
    ctx.font = '600 26px system-ui';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.length > 22 ? label.slice(0, 21) + '…' : label, 390, 0);
    ctx.restore();
  }
}

function spin() {
  if (spinning || state.locked) return;
  let pool = eligible().filter(g => !rerolled.has(g.id));
  if (!pool.length) { rerolled.clear(); pool = eligible(); }
  if (!pool.length) return say('Nothing to spin. Sync your library, change the filter or switch a collection on.');
  // Winner is drawn from the whole pool; the wheel shows it among 11 others
  const winner = pool[Math.floor(Math.random() * pool.length)];
  const slices = shuffle([winner, ...shuffle(pool.filter(g => g !== winner)).slice(0, 11)]);
  draw(slices);
  spinning = true;
  settle();
  state.spins++;
  save();
  $('result').hidden = true;
  $('spin').disabled = true;
  say(`Spinning ${pool.length} games…`);
  // The mystery wheel always stops upright
  const center = state.mystery ? 0 : (slices.indexOf(winner) + 0.5) * 360 / slices.length;
  turn += 360 * 5 + ((360 - center - turn % 360) + 360) % 360;
  $('wheel').style.transform = `rotate(${turn}deg)`;
  const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 4100;
  setTimeout(() => {
    spinning = false;
    $('spin').disabled = false;
    say('');
    show(winner, true);
  }, wait);
}

async function show(game, spun = false) {
  if (state.locked) return;
  current = game;
  fromSpin = spun;
  if (spun) {
    state.pending = game.id;
    state.history = [game.id, ...state.history.filter(id => id !== game.id)].slice(0, 10);
    save();
  }
  renderStats(game.id);
  $('result').hidden = false;
  $('name').textContent = game.name;
  renderPlayed(game, null);
  playerCount(game.id).then(n => { if (current === game) renderPlayed(game, n); }).catch(() => {});
  $('play').href = `steam://run/${game.id}`;
  $('art').hidden = $('storeText').hidden = true;
  $('store').href = `https://store.steampowered.com/app/${game.id}/`;
  renderMember();
  const url = await smallCapsule(game.id).catch(() => null);
  if (current !== game) return;
  if (!url) return void ($('storeText').hidden = false);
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

function changed() { save(); render(); say(countLine()); }

async function sync() {
  $('sync').disabled = $('saveDev').disabled = true;
  say('Syncing…');
  $('sync').classList.add('busy');
  const turned = new Promise(done => setTimeout(done, 800)); // at least one full turn
  try {
    const before = new Map(state.games.map(g => [g.id, g.minutes]));
    state.games = await fetchLibrary(settings, state.games);
    state.locked = false;
    state.syncedAt = Date.now();
    changed();
    const added = state.games.filter(g => !before.has(g.id)).length;
    const played = state.games.filter(g => before.has(g.id) && g.minutes > before.get(g.id)).length;
    const games = n => n === 1 ? 'game' : 'games';
    say(`${added} new ${games(added)} added. ${played} ${games(played)} with updated playtime.`);
    showSynced();
  } catch (err) {
    if (err.private) { state.locked = true; state.pending = null; save(); }
    say(err.message);
  }
  applyLock();
  await turned;
  $('sync').classList.remove('busy');
  $('sync').disabled = $('saveDev').disabled = false;
}
$('sync').onclick = sync;

$('openSettings').onclick = () => {
  $('key').value = settings.key ?? '';
  $('steamid').value = settings.steamid ?? '';
  $('dialogStatus').textContent = '';
  $('settings').showModal();
};
$('close').onclick = () => $('settings').close();
const tabs = [...document.querySelectorAll('[role=tab]')];
tabs.forEach(tab => tab.onclick = () => tabs.forEach(t => {
  t.setAttribute('aria-selected', t === tab);
  $(t.dataset.tab).hidden = t !== tab;
}));
$('saveDev').onclick = async () => {
  const key = $('key').value.trim(), steamid = $('steamid').value.trim();
  if (key && !/^[0-9a-f]{32}$/i.test(key)) return say('A Steam key is 32 letters and numbers.');
  if (steamid && !/^7656119\d{10}$/.test(steamid)) return say('A SteamID64 is 17 digits starting 7656119.');
  settings = { key, steamid };
  await chrome.storage.local.set({ settings });
  updateAuth();
  sync();
};
$('forget').onclick = async () => {
  settings = {};
  $('key').value = $('steamid').value = '';
  await chrome.storage.local.remove('settings');
  state.locked = false;
  save();
  applyLock();
  updateAuth();
  say('Key and SteamID64 removed.');
};
$('spin').onclick = () => { rerolled.clear(); spin(); };
$('reroll').onclick = () => {
  rerolled.add(current.id);
  spin();
};
$('play').onclick = () => { statsFor(current.id).plays++; resolve(); renderStats(current.id); };
$('mystery').checked = state.mystery;
$('mystery').onchange = () => { state.mystery = $('mystery').checked;
  save();
  if (state.mystery) $('wheel').style.transform = `rotate(${turn = Math.ceil(turn / 360) * 360}deg)`;
  draw(slicesShown);
};

// Once both are known there is nothing left to sign in for
const updateAuth = () => { $('signin').hidden = Boolean(settings.key && settings.steamid); };
updateAuth();
$('signin').onclick = async () => {
  try {
    const steamid = await signIn();
    settings = { ...settings, steamid };
    await chrome.storage.local.set({ settings });
    updateAuth();
    sync();
  } catch (err) { say(`Steam sign-in didn’t finish: ${err.message}`); }
};
$('ignore').onclick = () => { toggle(state.ignored, current.id); resolve(); changed(); };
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
    el('button', { className: 'link', textContent: g.name, onclick: () => {
      if (spinning) return;
      $('search').value = '';
      $('matches').replaceChildren();
      show(g);
    } }))));
};
$('export').onclick = () => {
  const data = { app: 'steam-roulette', version: 1, collections: state.collections, ignored: state.ignored, stats: state.stats };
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
    // Keep the higher count so re-importing never doubles anything
    for (const [id, s] of Object.entries(data.stats ?? {})) {
      const mine = statsFor(id);
      for (const k of ['skips', 'plays']) if (Number.isInteger(s?.[k])) mine[k] = Math.max(mine[k], s[k]);
    }
    changed();
    say('Collections imported.');
  } catch { say('That file is not a Steam Roulette backup.'); }
  $('file').value = '';
};

render();
say(state.games.length ? countLine() : 'Sign in through Steam and add a key in Settings, then sync your library.');

function renderAbout() {
  const entries = Object.entries(state.stats);
  const sum = key => entries.reduce((n, [, s]) => n + (s[key] || 0), 0);
  const [topId, top] = [...entries].sort((x, y) => y[1].skips - x[1].skips)[0] ?? [];
  const rows = [
    ['Games in library', state.games.length],
    ['Games in the roulette', eligible().length],
    ['Ignored games', state.ignored.length],
    ['Collections', state.collections.length],
    ['Wheel spins', state.spins],
    ['Different games you pressed Play on', entries.filter(([, s]) => s.plays > 0).length],
    ['Total Play presses', sum('plays')],
    ['Total skips', sum('skips')],
    ['Most skipped', top?.skips ? `${state.games.find(g => g.id === Number(topId))?.name ?? topId} (${top.skips})` : 'Nothing yet'],
    ['Never played on Steam', state.games.filter(g => !g.minutes).length]
  ];
  $('version').textContent = `Version ${chrome.runtime.getManifest().version}`;
  $('totals').replaceChildren(...rows.map(([label, value]) => el('li', {}, el('span', { textContent: `${label}: ${value}` }))));
}
document.querySelector('[data-tab=tabAbout]').addEventListener('click', renderAbout);
$('openSettings').addEventListener('click', renderAbout);

$('popupMode').checked = Boolean((await chrome.storage.local.get('popup')).popup);
$('popupMode').onchange = async () => {
  const popup = $('popupMode').checked;
  await chrome.storage.local.set({ popup });
  await chrome.action.setPopup({ popup: popup ? 'app.html?popup' : '' });
  say(popup ? 'Saved. Click the toolbar icon to open the pop-up.' : 'Saved. The toolbar icon now opens a full page.');
};

// A pop-up closes when another window takes focus, so these two move to a full tab
if (isPopup) {
  $('play').target = '_blank';
  $('signin').onclick = () => chrome.tabs.create({ url: 'app.html' });
  $('import').onclick = () => chrome.tabs.create({ url: 'app.html#import' });
} else if (location.hash === '#import') {
  $('openSettings').click();
  document.querySelector('[data-tab=tabBackup]').click();
}

// Pressing the wheel spins, but asks first if a spun game is still on screen
$('wheelButton').onclick = () => {
  if (spinning) return;
  if (fromSpin && current && !$('result').hidden) {
    $('confirm').returnValue = '';
    $('confirm').showModal();
  } else $('spin').click();
};
$('confirm').onclose = () => { if ($('confirm').returnValue === 'skip') $('reroll').click(); };

$('spin').hidden = $('hideSpin').checked = state.hideSpin;
$('hideSpin').onchange = () => { $('spin').hidden = state.hideSpin = $('hideSpin').checked; save(); };

$('finder').hidden = $('hideFinder').checked = state.hideFinder;
$('hideFinder').onchange = () => { $('finder').hidden = state.hideFinder = $('hideFinder').checked; save(); };

const REPO = 'azgoodaz/Steam-Roulette';
// Turns "v1.10.0" into numbers so that 1.10 counts as newer than 1.9
const parts = v => v.replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
function compare(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = (x[i] || 0) - (y[i] || 0);
    if (diff) return Math.sign(diff);
  }
  return 0;
}

$('checkUpdate').onclick = async () => {
  const note = text => { $('updateStatus').textContent = text; };
  const mine = chrome.runtime.getManifest().version;
  $('download').hidden = true;
  $('checkUpdate').disabled = true;
  note('Checking…');
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store' });
    if (res.status === 404) return note('No published release found on GitHub.');
    if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
    const release = await res.json();
    const latest = release.tag_name;
    if (!/^v?\d+(\.\d+)*$/i.test(latest)) return note(`Can’t read the release tag “${latest}” as a version.`);
    const order = compare(latest, mine);
    if (order === 0) return note(`You’re up to date (${mine}).`);
    if (order < 0) return note(`Your version (${mine}) is newer than the latest release (${latest}).`);
    const zip = release.assets?.find(a => a.name.endsWith('.zip'));
    const url = zip?.browser_download_url ?? release.html_url;
    if (!url.startsWith(`https://github.com/${REPO}/`)) throw new Error('unexpected download address');
    Object.assign($('download'), { href: url, textContent: `Download ${latest}`, hidden: false });
    note(`Version ${latest} is available. Copy its files over your extension folder, then reload the extension.`);
  } catch (err) {
    note(`Couldn’t check for updates: ${err.message}`);
  } finally {
    $('checkUpdate').disabled = false;
  }
};

// Playing or ignoring the spun game means it was not skipped
function resolve() {
  if (current.id === state.pending) { state.pending = null; fromSpin = false; }
  save();
}
function settle() {
  if (state.pending == null) return;
  statsFor(state.pending).skips++;
  state.pending = null;
}
// Closing can't be saved reliably, so a result left unanswered is counted on the next open.
// Skip this while another roulette page is open, as that result may still be on screen.
if (state.pending != null && chrome.extension.getViews().filter(v => v.location.pathname === '/app.html').length <= 1) {
  settle();
  save();
}


$('filter').value = state.filter;
$('filter').onchange = () => { state.filter = $('filter').value; rerolled.clear(); changed(); };

// Visiting the store closes a pop-up, so save first and don't count that as a skip
$('store').onclick = async e => {
  if (!isPopup) return;
  e.preventDefault();
  const url = $('store').href;
  resolve();
  await save();
  chrome.tabs.create({ url });
};

// Konami code (arrow part) unlocks Reset stats while the About tab is open
const CODE = ['Up', 'Up', 'Down', 'Down', 'Left', 'Right', 'Left', 'Right'].map(k => `Arrow${k}`);
let keys = [];
function lockReset() {
  keys = [];
  $('reset').disabled = true;
  $('reset').textContent = 'Reset stats';
  $('resetHint').textContent = 'Locked. Old-school gamers know the way in.';
}
document.addEventListener('keydown', e => {
  if (!$('settings').open || $('tabAbout').hidden) return;
  keys = [...keys, e.key].slice(-CODE.length);
  if (keys.join() !== CODE.join()) return;
  $('reset').disabled = false;
  $('resetHint').textContent = 'Cheat accepted. Reset unlocked.';
});
$('settings').addEventListener('close', lockReset);
$('reset').onclick = () => {
  if ($('reset').textContent === 'Reset stats') return void ($('reset').textContent = 'Confirm reset');
  state.stats = {};
  state.spins = 0;
  state.pending = null;
  save();
  lockReset();
  renderAbout();
  if (current) renderStats(current.id);
  say('Stats reset.');
};

function setLook() {
  state.theme = $('theme').value;
  state.vision = $('vision').value;
  $('theme').disabled = Boolean(state.vision);
  theme = applyTheme(state.theme, state.vision);
  showSnowRow();
  draw(slicesShown);
}
$('theme').value = state.theme;
$('vision').value = state.vision;
$('theme').disabled = Boolean(state.vision);
$('theme').onchange = $('vision').onchange = () => { setLook(); save(); };

const CLOCK = 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l3 2';
const PERSON = 'M12 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6';
function glyph(d) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'glyph');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}
// Pop-up: icons and short text. Full page: written out.
function renderPlayed(game, players) {
  const hours = ((game.minutes || 0) / 60).toFixed(1);
  const online = players == null ? null : players.toLocaleString();
  if (!isPopup) {
    const played = game.minutes ? `${hours} hours played` : 'Never played';
    return void ($('played').textContent = online == null ? played : `${played} | ${online} online players`);
  }
  $('played').replaceChildren(glyph(CLOCK), ` ${hours} hours`);
  if (online != null) $('played').append(' | ', glyph(PERSON), ` ${online} online`);
}

$('historyButton').onclick = () => {
  const games = state.history.map(id => state.games.find(g => g.id === id)).filter(Boolean);
  $('historyList').replaceChildren(...games.map(g => el('li', {}, el('button', {
    className: 'link', textContent: g.name,
    onclick: () => { if (spinning) return; $('historyDialog').close(); show(g); }
  }))));
  if (!games.length) $('historyList').append(el('li', { textContent: 'No spins yet.' }));
  $('historyDialog').showModal();
};
const markFilter = () => document.querySelector('.filter').classList.toggle('active', $('filter').value !== 'all');
$('filter').addEventListener('change', markFilter);
markFilter();

// Settings: icon tabs with short labels, and an X to close
{
  const ICONS = {
    tabAbout: ['About', 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 11v6M12 7v1'],
    tabCollections: ['Collections', 'M4 6h16M4 12h16M4 18h10'],
    tabWheel: ['Display', 'M3 5h18v11H3zM8 20h8M12 16v4'],
    tabBackup: ['Backup', 'M8 20V5L4 9M16 4v15l4-4'],
    tabDev: ['Developer', 'M9 7l-5 5 5 5M15 7l5 5-5 5']
  };
  for (const tab of tabs) {
    const [label, path] = ICONS[tab.dataset.tab];
    tab.replaceChildren(glyph(path), el('span', { textContent: label }));
  }
  $('close').textContent = '✕';
  $('close').ariaLabel = 'Close settings';
}

const winterOn = () => state.theme === 'winter' && !state.vision;
function showSnowRow() { $('snowRow').hidden = !winterOn(); }
showSnowRow();
$('snowDay').checked = state.snowDay;
$('snowDay').onchange = () => { state.snowDay = $('snowDay').checked; save(); };
startSnowDay(() => state.snowDay && winterOn(), () => spinning || Boolean(document.querySelector('dialog[open]')));

// Nothing that uses the library works while it is private
function applyLock() {
  const locked = state.locked;
  for (const id of ['spin', 'wheelButton', 'search', 'historyButton']) $(id).disabled = locked;
  $('privateNote').hidden = !locked;
  $('placeholder').textContent = locked ? 'This library is private. See Settings > Developer.' : 'Spin the wheel to find your next game.';
  if (!locked) return;
  $('result').hidden = true;
  $('search').value = '';
  $('matches').replaceChildren();
  current = null;
}
applyLock();
if (state.locked) say('Game details are private. See Settings > Developer for the fix.');
$('openSettings').addEventListener('click', () => {
  if (state.locked) document.querySelector('[data-tab=tabDev]').click();
});

function syncedAgo() {
  if (!state.syncedAt) return '';
  const mins = Math.floor((Date.now() - state.syncedAt) / 60000);
  const unit = (n, name) => `${n} ${name}${n === 1 ? '' : 's'} ago`;
  if (mins < 1) return 'Synced just now';
  if (mins < 60) return `Synced ${unit(mins, 'minute')}`;
  if (mins < 1440) return `Synced ${unit(Math.floor(mins / 60), 'hour')}`;
  return `Synced ${unit(Math.floor(mins / 1440), 'day')}`;
}
function countLine() {
  const synced = syncedAgo();
  return `${eligible().length} games in the roulette.${synced ? ` ${synced}.` : ''}`;
}
// Keeps the time current on screen and in the sync button's hover text
function showSynced() {
  $('sync').title = syncedAgo() ? `Sync library. ${syncedAgo()}` : 'Sync library';
  if ($('status').textContent.includes('in the roulette')) $('status').textContent = countLine();
}
showSynced();
setInterval(showSynced, 30000);

$('autoSync').checked = state.autoSync;
$('autoSync').onchange = () => { state.autoSync = $('autoSync').checked; save(); };
// Only once set up, and not again if the last sync was moments ago
if (state.autoSync && (settings.key || state.games.length) && Date.now() - state.syncedAt > 5 * 60000) sync();
