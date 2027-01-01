# Steam Roulette

Steam users have a lot of games, but no where to start. Why not have a wheel choose for you?

<p align="center">
  <img src="https://img.shields.io/badge/Edge-Supported-0078D7?logo=microsoftedge&logoColor=white" />
  <img src="https://img.shields.io/badge/Chrome-Supported-4285F4?logo=googlechrome&logoColor=white" />
  <img src="https://img.shields.io/badge/Firefox-Supported-FF7139?logo=firefoxbrowser&logoColor=white" />
</p>

![Example / Preview](https://i.imgur.com/94JJHVu.png "Example / Preview")

## Install on Chrome or Edge
1. Unzip the download.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on Developer mode.
3. Click **Load unpacked** and choose the `steam-roulette` folder.

Once extension is added and if you want to update this extension again, download the newest release, unzip it, replace old files, go to 'Manage Extensions' > Find 'Steam Roulette' > Press 'Reload' 

## Install on Firefox (140 or newer, desktop)
1. Unzip the download.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on** and choose `manifest.json` inside the folder.

A temporary add-on is removed when Firefox closes, and its data may go with it.
Export your collections first (Settings > Import/export).

If syncing fails, open `about:addons` > Steam Roulette > Permissions and allow access to the Steam sites.

### Permanent Firefox install
Firefox only installs signed add-ons. Submit `steam-roulette-firefox.zip` at
https://addons.mozilla.org/developers/ and choose either a public listing or
self-distribution (you get a signed `.xpi` to share).

## Set up
1. Get a key at https://steamcommunity.com/dev/apikey
2. In Settings > Developer, enter your key and SteamID64 (or use **Sign in through Steam**).
3. The Steam account's **Game details** must be Public unless the key is its own.

Never commit your key to this repository.

## Moving between browsers
Data is not shared. Export in one browser and import in the other. Your key is not included in the export, so enter it again.

-----

Enjoy the extension? Star it.

If you'd like to contribute to this, feel free to fork it, list your changes and I can update it.
