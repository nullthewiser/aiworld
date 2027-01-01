// Lists the files of the newest GitHub release, with their checksums, on the download page.
const LATEST = 'https://api.github.com/repos/nullthewiser/aiworld/releases/latest';
const CACHE = 'aiworld.release';
const KEEP_MS = 10 * 60 * 1000;

function line(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function download(asset) {
  const item = document.createElement('li');
  const link = line('a', asset.name);
  link.href = asset.browser_download_url;
  item.append(link, ` (${Math.max(1, Math.round(asset.size / 1048576))} MB)`);
  if (asset.digest) {
    const sum = line('code', asset.digest);
    sum.className = 'checksum';
    item.append(sum);
  }
  return item;
}

// GitHub limits anonymous requests per address, so keep the answer for a few minutes. Storage may be blocked.
function remembered() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CACHE));
    return saved && Date.now() - saved.at < KEEP_MS ? saved.release : undefined;
  } catch {
    return undefined;
  }
}

function remember(release) {
  try {
    sessionStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), release }));
  } catch {
    // Not remembered: the next visit asks GitHub again.
  }
}

function render(box, release) {
  const list = document.createElement('ul');
  list.append(...release.assets.map(download));
  box.replaceChildren(line('h2', `Latest release: ${release.tag_name}`), list);
}

async function show(box) {
  let release = remembered();
  if (!release) {
    const response = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' } });
    if (response.status === 404) {
      box.replaceChildren(line('p', 'There is no release yet. Run it from source for now.'));
      return;
    }
    if (!response.ok) return;
    release = await response.json();
    remember(release);
  }
  render(box, release);
}

const box = document.getElementById('releases');
if (box) void show(box);
