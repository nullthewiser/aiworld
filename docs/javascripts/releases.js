// Lists the files of the newest GitHub release, or the newest beta until there is one, with their checksums.
const RELEASES = 'https://api.github.com/repos/nullthewiser/aiworld/releases?per_page=20';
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
  box.replaceChildren(line('h2', `${release.prerelease ? 'Beta' : 'Latest release'}: ${release.tag_name}`), list);
}

async function show(box) {
  let release = remembered();
  if (!release) {
    const response = await fetch(RELEASES, { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) return;
    const all = await response.json();
    release = all.find((r) => !r.prerelease) ?? all[0];
    if (!release) {
      box.replaceChildren(line('p', 'There is no release yet. Run it from source for now.'));
      return;
    }
    remember(release);
  }
  render(box, release);
}

const box = document.getElementById('releases');
if (box) void show(box);
