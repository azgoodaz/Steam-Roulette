<div align="center">
<h1>Steam Roulette</h1>

Steam users have a lot of games, but no where to start. Why not have a wheel choose for you?

<p align="center">
  <img src="https://img.shields.io/badge/Edge-Supported-0078D7?logo=microsoftedge&logoColor=white" />
  <img src="https://img.shields.io/badge/Chrome-Supported-4285F4?logo=googlechrome&logoColor=white" />
  <img src="https://img.shields.io/badge/Firefox-Supported-FF7139?logo=firefoxbrowser&logoColor=white" />
</p>

![Example / Preview](https://i.imgur.com/94JJHVu.png "Example / Preview")

</div>

## Install

**Chrome and Edge**

1. Download the newest zip from [**Releases**](https://github.com/azgoodaz/Steam-Roulette/releases/latest) and unzip it.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder that contains `manifest.json`.
4. Optional: pin the extension to your toolbar so the popup is one click away.

<details>
<summary><b>Firefox (Developer Edition)</b></summary>

<br>

Firefox has its own package, `steam-roulette-firefox.zip`, in the release.

1. Unzip it somewhere you'll keep it.
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and choose `manifest.json` from that folder.
3. Open `about:addons`, select the extension, and under **Permissions** allow access to the Twitch and Kick sites. The popup also shows an **Allow access** button if this is missing.
4. In [Setup](#setup), the redirect address Firefox shows is **different from Chrome's**. Add it to your Twitch app as well (an app can have several).

A temporary add-on is removed when Firefox closes. To keep it, set `xpinstall.signatures.required` to `false` in `about:config` (Developer Edition only), then install the zip from the gear menu in `about:addons`.

</details>

## Set up
1. Get a key at https://steamcommunity.com/dev/apikey
2. In Settings > Developer, enter your key and SteamID64 (or use **Sign in through Steam**).
3. The Steam account's **Game details** must be Public unless the key is its own.

Never commit your key to this repository.

## Moving between browsers
Data is not shared. Export in one browser and import in the other. Your key is not included in the export, so enter it again.

## Updating

**Settings → General → Check for updates** looks at the latest release, only when you click. If a newer version exists, press **Update now**, then choose the extension's folder when asked; the files are replaced and the extension reloads. Your settings, favorites and corrections are kept. (Chrome and Edge only; Firefox shows the release and the zip instead.)

Prefer to do it by hand? Download the newest release, unzip it over the old files, then go to `chrome://extensions`, find **Steam Roulette**, and press **Reload**.

## Privacy and permissions

Everything stays in your browser. Your keys, logins, favorites and settings are stored locally, and the extension talks only to Twitch and Kick (plus GitHub, and only when you press **Update now**). Nothing is sent to the developer or anyone else.

-----

<div align="center">
Enjoy the extension? Give it a ⭐ star.
Want to contribute? Fork it, list your changes, and open a pull request.
</div>
