// Lists the files of the newest GitHub release on the download page.
const LATEST = 'https://api.github.com/repos/nullthewiser/aiworld/releases/latest';

function line(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function download(asset) {
  const item = document.createElement('li');
  const link = line('a', asset.name);
  link.href = asset.browser_download_url;
  item.append(link, ` (${Math.round(asset.size / 1048576)} MB)`);
  return item;
}

async function show(box) {
  const response = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' } });
  if (response.status === 404) {
    box.replaceChildren(line('p', 'There is no release yet. Run it from source for now.'));
    return;
  }
  if (!response.ok) return;
  const release = await response.json();
  const list = document.createElement('ul');
  list.append(...release.assets.map(download));
  box.replaceChildren(line('h2', `Latest release: ${release.tag_name}`), list);
}

const box = document.getElementById('releases');
if (box) void show(box);
