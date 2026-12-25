// With a popup set, clicking the icon shows it; without one, onClicked opens a full tab
async function apply() {
  const { popup } = await chrome.storage.local.get('popup');
  await chrome.action.setPopup({ popup: popup ? 'app.html?popup' : '' });
}
chrome.runtime.onStartup.addListener(apply);
chrome.runtime.onInstalled.addListener(apply);
apply();
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: 'app.html' }));
