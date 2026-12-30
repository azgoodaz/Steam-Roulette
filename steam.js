// All Steam requests live here. Sign-in reuses your steampowered.com session,
// so the extension never sees your password and needs no API key.
const API = 'https://api.steampowered.com';
const CDN = 'https://shared.akamai.steamstatic.com/store_item_assets/';

async function getJSON(url, options) {
  const res = await fetch(url, options);
  if (res.status === 401 || res.status === 403) throw new Error('Steam refused the request. Check your Steam key in Settings, or sign in again.');
  if (!res.ok) throw new Error(`Steam returned ${res.status}. Try again shortly.`);
  try { return await res.json(); }
  catch { throw new Error('Steam sent a web page instead of data. Add your key and SteamID64 in Settings > Developer.'); }
}

async function getToken() {
  const url = 'https://store.steampowered.com/pointssummary/ajaxgetasyncconfig';
  let token = (await getJSON(url, { credentials: 'include' }))?.data?.webapi_token;
  if (!token) {
    // Loading the store once lets Steam refresh an expired login cookie
    await fetch('https://store.steampowered.com/', { credentials: 'include' });
    token = (await getJSON(url, { credentials: 'include' }))?.data?.webapi_token;
  }
  if (!token) throw new Error('Not signed in. Add a Steam key in Settings > Developer, or log in at store.steampowered.com, then sync again.');
  return token;
}

function idFromToken(token) {
  const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(payload)).sub;
}

// With a key: use the typed SteamID64, or the signed-in one. Without: use the sign-in token.
export async function fetchLibrary({ key = '', steamid = '' } = {}, known = []) {
  let token = null;
  if (!(key && steamid)) {
    try { token = await getToken(); }
    catch (err) {
      if (!key) throw err;
      throw new Error('Couldn’t read your SteamID from your Steam sign-in. Click “Sign in through Steam” or enter your SteamID64 in Settings > Developer. Your key hasn’t been tested yet.');
    }
  }
  const id = key && steamid ? steamid : idFromToken(token);
  async function request(names) {
    const query = new URLSearchParams({
      ...(key ? { key } : { access_token: token }),
      steamid: id, include_appinfo: names, include_played_free_games: 1
    });
    const data = await getJSON(`${API}/IPlayerService/GetOwnedGames/v1/?${query}`);
    const games = data?.response?.games;
    // A private library comes back as an empty response, with no game_count at all
    if (!games && data?.response?.game_count === undefined) {
      throw Object.assign(new Error('Game details are private. See Settings > Developer for the fix.'), { private: true });
    }
    if (!games?.length) throw new Error('This account has no games.');
    return games;
  }
  // Light check first (IDs and hours only). Names are downloaded only if the games changed.
  if (known.length) {
    const minutes = new Map((await request(0)).map(g => [g.appid, g.playtime_forever]));
    if (minutes.size === known.length && known.every(g => minutes.has(g.id))) {
      return known.map(g => ({ ...g, minutes: minutes.get(g.id) }));
    }
  }
  return (await request(1)).map(g => ({ id: g.appid, name: g.name, minutes: g.playtime_forever }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function smallCapsule(appid) {
  const input = JSON.stringify({
    ids: [{ appid }],
    context: { language: 'english', country_code: 'US' },
    data_request: { include_assets: true }
  });
  const data = await getJSON(`${API}/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(input)}`);
  const a = data?.response?.store_items?.[0]?.assets;
  if (!a?.small_capsule || !a.asset_url_format) return null;
  return CDN + a.asset_url_format.replace('${FILENAME}', a.small_capsule);
}

// Steam OpenID only proves who you are (your SteamID64); it does not give access to games
export async function signIn() {
  const endpoint = 'https://steamcommunity.com/openid/login';
  const back = chrome.identity.getRedirectURL('steam');
  const pick = 'http://specs.openid.net/auth/2.0/identifier_select';
  const query = new URLSearchParams({
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'checkid_setup',
    'openid.claimed_id': pick,
    'openid.identity': pick,
    'openid.return_to': back,
    'openid.realm': new URL(back).origin + '/'
  });
  const result = await chrome.identity.launchWebAuthFlow({ url: `${endpoint}?${query}`, interactive: true });
  const reply = new URL(result).searchParams;
  const id = reply.get('openid.claimed_id')?.match(/^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/)?.[1];
  if (!id || reply.get('openid.return_to') !== back || reply.get('openid.op_endpoint') !== endpoint) {
    throw new Error('Sign-in was cancelled or the reply was invalid.');
  }
  // Ask Steam to confirm the reply really came from it
  reply.set('openid.mode', 'check_authentication');
  const check = await fetch(endpoint, { method: 'POST', body: reply });
  if (!/is_valid\s*:\s*true/.test(await check.text())) throw new Error('Steam could not verify the sign-in.');
  return id;
}

// Players in this game on Steam right now; no key needed
export async function playerCount(appid) {
  const data = await getJSON(`${API}/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${appid}`);
  return data?.response?.player_count ?? null;
}
