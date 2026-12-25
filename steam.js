// All Steam requests live here. Sign-in reuses your steampowered.com session,
// so the extension never sees your password and needs no API key.
const API = 'https://api.steampowered.com';
const CDN = 'https://shared.akamai.steamstatic.com/store_item_assets/';

async function getJSON(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`Steam returned ${res.status}. Try again shortly.`);
  return res.json();
}

async function getToken() {
  const url = 'https://store.steampowered.com/pointssummary/ajaxgetasyncconfig';
  let token = (await getJSON(url, { credentials: 'include' }))?.data?.webapi_token;
  if (!token) {
    // Loading the store once lets Steam refresh an expired login cookie
    await fetch('https://store.steampowered.com/', { credentials: 'include' });
    token = (await getJSON(url, { credentials: 'include' }))?.data?.webapi_token;
  }
  if (!token) throw new Error('Not signed in. Click “Sign in on Steam”, log in, then sync again.');
  return token;
}

export async function fetchLibrary() {
  const token = await getToken();
  const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const steamid = JSON.parse(atob(payload)).sub;
  const query = new URLSearchParams({
    access_token: token, steamid, include_appinfo: 1, include_played_free_games: 1
  });
  const data = await getJSON(`${API}/IPlayerService/GetOwnedGames/v1/?${query}`);
  const games = data?.response?.games;
  if (!games?.length) throw new Error('Steam returned no games for this account.');
  return games.map(g => ({ id: g.appid, name: g.name, minutes: g.playtime_forever }))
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
