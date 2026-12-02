import {extraSearchTerms, matchesSearchTerm} from './game-library-search.mjs?v=1';
import {fileFormats, formatLabels, matchesFormat, regionKey} from './playstation-library-formats.mjs?v=1';
const $ = id => document.getElementById(id);
const root = '/console/playstation-library/';
if (location.pathname.startsWith(root + 'games/')) import('./playstation-library-theme.js?v=1');
const locale = document.documentElement.lang;
const dataRoot = '/assets/playstation-library/';
const pageSize = 24;
const order = ['base', 'bundle', 'update', 'dlc', 'fix', 'patch', 'other'];
const copyTemplate = $('library-copy') || new DOMParser().parseFromString(
  await fetch(root + 'game.html').then(response => response.text()), 'text/html'
).getElementById('library-copy');
const messages = Object.fromEntries([...copyTemplate.content.querySelectorAll('[data-message]')]
  .map(node => [node.dataset.message, node.textContent]));
const msg = (key, values = {}) => messages[key].replace(/\{([a-z]+)\}/g, (token, name) => values[name] ?? token);
const labels = Object.fromEntries(order.map(kind => [kind, msg('kind-' + kind)]));
const gameId = /^[a-f0-9]{16}$/;
const fmt = new Intl.NumberFormat(locale);
const dateFmt = new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeZone: 'UTC'});
const listedDate = value => Date.parse(/^[a-z]+ \d{1,2}, \d{4}$/i.test(value || '') ? value + ' UTC' : value);
const featuredCovers = new Map([
  ['https://www.superpsx.com/wp-content/uploads/2024/09/Bloodborne_-PS4-PKG.webp', '/assets/images/playstation-library/bloodborne.webp'],
  ['https://www.superpsx.com/wp-content/uploads/2024/09/God-of-War-III-Remastered-PS4-PKG.webp', '/assets/images/playstation-library/god-of-war-iii.webp'],
  ['https://image.api.playstation.com/vulcan/ap/rnd/202406/0500/8f15268257b878597757fcc5f2c9545840867bc71fc863b1.png?w=260', '/assets/images/playstation-library/astro-bot.png']
]);
const normalize = value => String(value || '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\b(cusa|ppsa|pcs[a-i]|bl[a-z][sm]|bc[a-z][sm]|np[a-z][a-z]|[su][lc][a-z][a-z])\s+(\d{3})\s?(\d{2})\b/g, '$1$2$3').trim();
const romanNumerals = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi'];

function searchText(game) {
  const title = normalize(game.name);
  const numbered = title.replace(/\b(i|ii|iii|iv|v|vi)\b/g, numeral => romanNumerals.indexOf(numeral));
  const roman = title.replace(/\b[1-6]\b/g, number => romanNumerals[Number(number)]);
  const blackOps = numbered.match(/\bblack ops ([1-4])\b/)?.[1];
  const gta = numbered.match(/\bgrand theft auto ([456])\b/)?.[1];
  const platform = /^PS[2-5]$/.test(game.platform) ? 'PlayStation ' + game.platform.slice(-1) + ' PS ' + game.platform.slice(-1) :
    game.platform === 'PSP' ? 'PlayStation Portable PPSSPP' : 'PlayStation Vita PSVita';
  return normalize([title, numbered, roman, blackOps && `BO${blackOps} BO ${blackOps}`,
    gta && `GTA${gta} GTA ${gta} GTA ${romanNumerals[gta]}`, game.platform, platform,
    ...(game.titleIds || []), ...(game.genres || []), 'files', /^PS[45]$/.test(game.platform) && 'PKG',
    extraSearchTerms(game.name, game.genres), game.source].filter(Boolean).join(' '));
}

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const label = (key, values) => esc(msg(key, values));
const countLabel = (key, count) => msg(key, {count: fmt.format(count)});
const option = (value, text = value) => new Option(text, value);
const regionOption = value => option(value, value === 'Unspecified' ? msg('unspecified') : value);
const query = () => new URLSearchParams(location.search);
const platformPages = {PS2: 'ps2.html', PS3: 'ps3.html', PS4: 'ps4.html', PS5: 'ps5.html', PSP: 'psp.html', 'PS Vita': 'ps-vita.html'};
const gameUrl = (id, filters = new URLSearchParams(), slug) => {
  const params = new URLSearchParams(filters);
  params.delete('game');
  const path = slug || 'games/' + id.slice(0, 2) + '/' + id;
  return root + path + '.html' + (params.size ? '?' + params : '');
};
const transferUrl = (id, file) => root + 'download.html?game=' + encodeURIComponent(id) + '&file=' + encodeURIComponent(file);
const isSuperPSX = g => g.source === 'SuperPSX';

function safeUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value, location.origin);
    const local = value.startsWith('/') && url.origin === location.origin;
    return !url.username && !url.password && (local || (value.startsWith('https://') || value.startsWith('http://'))) ? url.href : '';
  } catch { return ''; }
}

function host(value) {
  const href = safeUrl(value);
  return href ? new URL(href).hostname.replace(/^www\./, '') : msg('source-unavailable');
}

const json = async url => {
  const response = await fetch(url);
  if (!response.ok) throw Error('Catalog request failed');
  return response.json();
};
let indexPromise;
const index = () => indexPromise ||= json(dataRoot + 'index.json?v=standalone-games-1');
const releases = () => json(dataRoot + 'recent-releases.json').catch(() => []);
const sourceEditions = () => json(dataRoot + 'pspkg-editions.json?v=2').catch(() => ({}));
const shards = new Map();
async function getGame(id, catalog) {
  if (!gameId.test(id || '')) return null;
  const listing = catalog.titles.find(game => game.id === id);
  if (!listing) return null;
  const legacy = listing.platform !== 'PS4' && listing.platform !== 'PS5';
  const key = (parseInt(id.slice(0, 2), 16) % 32).toString(16).padStart(2, '0');
  const name = (legacy ? 'legacy/' : '') + key + '.json';
  const hostedDetails = legacy ? catalog.legacyDetails : catalog.modernDetails;
  const url = hostedDetails?.[key] || dataRoot + name + '?v=' + encodeURIComponent(catalog.revision);
  if (!shards.has(url)) {
    const request = json(url);
    shards.set(url, request);
    request.catch(() => shards.delete(url));
  }
  return (await shards.get(url))[id] || null;
}

function cover(g, lazy = false) {
  const url = safeUrl(featuredCovers.get(g.cover) || g.cover);
  return `<div class="cover" data-platform="${esc(g.platform)}" aria-hidden="true"><span>${esc(g.platform)}</span>${
    url ? `<img src="${esc(url)}" alt="" ${lazy ? 'loading="lazy" ' : ''}decoding="async" referrerpolicy="no-referrer">` : ''}</div>`;
}

document.addEventListener('error', event => {
  if (event.target.matches?.('.cover img')) event.target.remove();
}, true);

let noticeTimer;
function toast(message) {
  const element = $('library-toast');
  clearTimeout(noticeTimer);
  element.textContent = message;
  element.hidden = false;
  element.setAttribute('popover', 'manual');
  element.showPopover?.();
  noticeTimer = setTimeout(() => { element.hidePopover?.(); element.hidden = true; }, 2600);
}

async function copy(text, success) {
  try {
    await navigator.clipboard.writeText(text);
    toast(success);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('aria-label', msg('copy-field'));
    area.className = 'copy-fallback';
    const button = document.activeElement;
    (document.querySelector('dialog[open]') || document.body).append(area);
    area.select();
    try {
      if (document.execCommand('copy')) { area.remove(); button?.focus(); toast(success); return; }
    } catch {}
    toast(msg('copy-selected'));
    area.addEventListener('blur', () => area.remove(), {once: true});
  }
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-copy]');
  if (button) copy(button.dataset.copy, msg(button.dataset.copy === 'SuperPSX' ? 'password-copied' : 'link-copied'));
});

function sourceLink(url, label, {button = false} = {}) {
  const href = safeUrl(url);
  return href ? `<a${button ? ' class="action secondary"' : ''} href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>` : '';
}

function updateDownloadsLink(platform) {
  const link = $('library-downloads-link');
  if (!link) return;
  const scoped = Object.hasOwn(platformPages, platform);
  link.href = scoped ? `/console/${platform.replace(' ', '').toLowerCase()}/game-downloads.html` : '/console/game-downloads/';
  link.textContent = scoped ? `${platform} game downloads` : 'Game downloads';
}

function listedEditions(record) {
  if (!record?.editions?.length) return '';
  return `<details class="source-notes"><summary>Editions listed by PSPKG</summary>
    <p>PSPKG requires verification to reveal the host URLs for these editions.</p>
    <ul>${record.editions.map(edition => `<li>${esc(edition)}</li>`).join('')}</ul>
  </details>`;
}

function renderGame(id, game, filters, related, sourceRecord) {
  const detail = $('game-detail');
  const regionOptions = [...new Set(game.files.map(file => regionKey(file.region)))].sort();
  const kinds = order.filter(kind => game.files.some(file => file.kind === kind));
  const files = game.files.map(file => ({...file, formats: fileFormats(file, game)}))
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  const formats = Object.keys(formatLabels).filter(format => files.some(file => file.formats.includes(format)));
  const sourcePage = safeUrl(game.page);
  const sourceUrls = [...new Set((game.sourcePages || []).map(safeUrl).filter(url => url && url !== sourcePage))];
  const sourceDownloads = sourceUrls.map((url, i) =>
    sourceLink(url, msg('source-download') + (sourceUrls.length > 1 ? ' ' + fmt.format(i + 1) : ''), {button: true}));
  const legacy = game.platform !== 'PS4' && game.platform !== 'PS5';
  const fallbackDownload = !game.files.length && !sourceDownloads.length
    ? sourceLink(sourcePage, msg(legacy ? 'original-game-page' : 'source-download'), {button: true}) : '';
  const legacySource = legacy && game.files.length ? sourceLink(sourcePage, msg('original-game-page')) : '';
  const password = isSuperPSX(game) ? `<p class="meta-line package-password">${label('password-note')}
    <button type="button" class="inline-copy" data-copy="SuperPSX">SuperPSX <span aria-hidden="true">⧉</span></button></p>` : '';
  const otherListings = related.length ? `<div class="source-notes"><h3>${label('related-title-ids')}</h3><ul>${related.map(listing =>
    `<li><a href="${esc(gameUrl(listing.id, undefined, listing.slug))}">${esc(listing.name)}</a></li>`).join('')}</ul></div>` : '';
  const genres = detail.querySelector(':scope > .genre-labels')?.outerHTML || '';
  detail.innerHTML = `
    <div class="detail-header">
      ${cover(game)}
      <div><p class="label-line">${esc(game.platform)}</p>
        <h1 id="game-title">${esc(game.name)}</h1>
        <p class="meta-line">${(game.titleIds || []).map(esc).join(' · ')}</p>
        ${sourceRecord?.store ? sourceLink(sourceRecord.store, 'PlayStation Store', {button: true}) : ''}
        ${sourceDownloads.length ? `<div class="library-source">${sourceDownloads.join('')}</div>` : ''}
      </div>
    </div>
    ${genres}
    <p class="detail-note">${label(legacy ? 'legacy-install-note' : 'install-note')}</p>
    ${game.notes || legacySource ? `<details class="source-notes"><summary>${label('source-notes')}</summary>
      ${game.notes ? `<p>${esc(game.notes)}</p>` : ''}${legacySource}</details>` : ''}
    ${listedEditions(sourceRecord)}
    ${game.files.length ? `
    <div class="file-filter">
      <h3>${label('package-links')}</h3>
      <div>
        <label>${label('region')}<select id="file-region"><option value="">${label('all-regions')}</option></select></label>
        <label>${label('type')}<select id="file-kind"><option value="">${label('all-types')}</option></select></label>
        ${formats.length ? '<label>Format<select id="file-format"><option value="">All formats</option></select></label>' : ''}
      </div>
    </div>
    <p id="file-count" class="meta-line" role="status"></p>
    <div class="file-list" id="file-list"></div>` : fallbackDownload ? `<div class="file-list">${fallbackDownload}</div>` : sourceDownloads.length ? '' : `
    <p class="detail-note">${label('source-unavailable')}</p>`}
    ${otherListings}`;
  if (!game.files.length) return;
  const regionSelect = $('file-region'), kindSelect = $('file-kind'), formatSelect = $('file-format');
  regionSelect.append(...regionOptions.map(regionOption));
  kindSelect.append(...kinds.map(k => option(k, labels[k])));
  formatSelect?.append(...formats.map(format => option(format, formatLabels[format])));
  if (regionOptions.includes(filters.get('region'))) regionSelect.value = filters.get('region');
  if (kinds.includes(filters.get('kind'))) kindSelect.value = filters.get('kind');
  if (formats.includes(filters.get('format'))) formatSelect.value = filters.get('format');
  function renderFiles() {
    const filtered = files.filter(file => (!regionSelect.value || regionKey(file.region) === regionSelect.value) &&
      (!kindSelect.value || file.kind === kindSelect.value) &&
      (!formatSelect?.value || file.formats.includes(formatSelect.value)));
    $('file-count').textContent = countLabel('link-count', filtered.length);
    $('file-list').innerHTML = filtered.length ? filtered.map(file => {
      const meta = [labels[file.kind], ...file.formats.map(format => formatLabels[format]), file.titleId, file.region, file.version && 'v' + file.version,
        file.firmware && 'FW ' + file.firmware, file.size].filter(Boolean).map(esc).join(' · ');
      const url = safeUrl(file.url);
      const action = file.direct
        ? `<a class="action secondary" href="${transferUrl(id, file.id)}">${label('download-options')} <span aria-hidden="true">→</span></a>`
        : url ? sourceLink(url, msg(file.landing ? 'source-download' : 'open-host'), {button: true}) : '';
      return `<article class="package-row">
        <div><h3>${esc(file.label || labels[file.kind] || msg('package'))}</h3><p class="meta-line">${meta}</p></div>
        <div class="package-actions">${password}${action}</div>
      </article>`;
    }).join('') : `<p class="empty-state">${label('no-packages')}</p>`;
  }
  regionSelect.addEventListener('change', renderFiles);
  kindSelect.addEventListener('change', renderFiles);
  formatSelect?.addEventListener('change', renderFiles);
  renderFiles();
}

async function library() {
  const controls = $('catalog-controls');
  const fields = ['query', 'platform', 'genre', 'region', 'kind', 'sort'].map($);
  const [search, platform, genre, region, kind, sort] = fields;
  const format = $('format'), quickFilters = $('format-quick-filters');
  const heading = $('library-title'), defaultHeading = heading?.innerHTML, defaultTitle = document.title;
  const defaultPlatform = platform.dataset.defaultPlatform || '';
  const platformLinks = [...document.querySelectorAll('[data-library-platform]')];
  const results = $('results'), state = $('catalog-state');
  const more = $('more-results'), clear = $('clear-filters'), view = $('view-toggle');
  let visible = pageSize, list = false, data, titles, recent = [], fileFacets = {};
  const sorted = new Map();
  try { list = localStorage.getItem('playstation-library-view') === 'list'; } catch {}
  const currentView = () => {
    results.classList.toggle('is-list', list);
    view.setAttribute('aria-pressed', String(list));
    view.textContent = msg(list ? 'grid-view' : 'list-view');
  };
  currentView();

  function updatePlatformHeading() {
    const selected = platform.value;
    const name = `${selected} Games`;
    if (heading) {
      if (selected) heading.textContent = name;
      else heading.innerHTML = defaultHeading;
      document.title = selected && selected !== defaultPlatform ? name + ' | WhatWhatBoy' : defaultTitle;
    }
    for (const link of platformLinks) {
      if (link.dataset.libraryPlatform === selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    updateDownloadsLink(selected);
  }

  function loadFilters(selected = fields) {
    const params = query();
    for (const field of selected) {
      const value = params.get(field.name) ?? (field === platform ? defaultPlatform : null);
      field.value = field === search ? (value || '') :
        [...field.options].some(o => o.value === value) ? value : field.options[0].value;
    }
  }
  // Region and genre options are populated after the catalogue loads.
  loadFilters(search.value ? [platform, kind, sort] : [search, platform, kind, sort]);
  updatePlatformHeading();
  function writeFilters() {
    const url = new URL(location.href);
    for (const field of fields) {
      const fallback = field === sort ? 'recent' : field === platform ? defaultPlatform : '';
      if (field.value && field.value !== fallback) url.searchParams.set(field.name, field.value);
      else url.searchParams.delete(field.name);
    }
    history.replaceState(history.state, '', url);
  }
  function sortTitles(key) {
    if (!sorted.has(key)) {
      const byName = (a, b) => a.name.localeCompare(b.name, locale, {sensitivity: 'base'});
      const knownSize = (a, b) => Number(!a.size) - Number(!b.size);
      const compare = {recent: (a,b) => b.timestamp - a.timestamp, az: byName, za: (a,b) => byName(b,a),
        count: (a,b) => b.count - a.count, largest: (a,b) => knownSize(a,b) || (b.size || 0) - (a.size || 0),
        smallest: (a,b) => knownSize(a,b) || (a.size || 0) - (b.size || 0)}[key];
      sorted.set(key, titles.slice().sort((a,b) => compare(a,b) || byName(a,b)));
    }
    return sorted.get(key);
  }
  function render(reset = true) {
    if (reset) updatePlatformHeading();
    if (!data) return;
    if (reset) { visible = pageSize; writeFilters(); }
    const terms = normalize(search.value).split(/\s+/).filter(Boolean);
    const filtered = sortTitles(sort.value).filter(g =>
      (!platform.value || g.platform === platform.value) && terms.every(term => matchesSearchTerm(g.search, term)) &&
      (!genre.value || g.genres.includes(genre.value)) &&
      (format?.value ? matchesFormat(fileFacets[g.id], format.value, region.value, kind.value) :
      (!region.value || g.regions?.includes(region.value)) && (!kind.value || g.facets?.some(facet => {
        const [r, k] = facet.split(':');
        return k === kind.value && (!region.value || r === region.value);
      }))));
    $('results-count').textContent = filtered.length === titles.length ? countLabel('listing-count', titles.length) :
      msg('filtered-count', {count: fmt.format(filtered.length), total: fmt.format(titles.length)});
    clear.hidden = platform.value === defaultPlatform &&
      ![search, genre, region, kind, format].some(f => f?.value) && sort.value === 'recent';
    for (const button of quickFilters?.children || []) {
      button.setAttribute('aria-pressed', String(button.dataset.format === format.value));
    }
    state.hidden = filtered.length > 0;
    state.textContent = msg('no-games');
    more.hidden = visible >= filtered.length;
    // Append the next page so previously loaded images and focus remain intact.
    const start = reset ? 0 : results.childElementCount;
    const filters = query();
    if (defaultPlatform) filters.set('platform', defaultPlatform);
    const card = g => `
      <a href="${esc(gameUrl(g.id, filters, g.slug))}" class="game-card">
        ${cover(g, true)}
        <div><p class="card-meta"><strong>${esc(g.platform)}</strong></p><h3>${esc(g.name)}</h3>${g.genres.length ? `<p class="genre-labels">${g.genres.map(name => `<span>${esc(name)}</span>`).join('')}</p>` : ''}</div>
      </a>`;
    const cards = filtered.slice(start, visible).map(card).join('');
    if (reset && $('release-results')) {
      const recentIds = new Set(recent.map(g => g.id));
      const shelf = filtered.filter(g => recentIds.has(g.id))
        .sort((a, b) => b.date.localeCompare(a.date));
      $('release-results').innerHTML = shelf.map(card).join('');
      $('recent-releases').hidden = !shelf.length;
    }
    if (reset) results.innerHTML = cards; else results.insertAdjacentHTML('beforeend', cards);
    if (!reset) results.children[start]?.focus();
  }

  let typing;
  controls.addEventListener('submit', event => { event.preventDefault(); clearTimeout(typing); render(); });
  search.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(render, 100); });
  fields.slice(1).forEach(field => field.addEventListener('change', () => {
    if (field === platform && defaultPlatform && platform.value !== defaultPlatform) {
      const url = new URL(root + (platformPages[platform.value] || ''), location.origin);
      url.search = location.search;
      url.searchParams.delete('platform');
      location.assign(url);
      return;
    }
    render();
  }));
  format?.addEventListener('change', () => render());
  quickFilters?.addEventListener('click', event => {
    const value = event.target.closest('button[data-format]')?.dataset.format;
    if (!value) return;
    format.value = format.value === value ? '' : value;
    render();
  });
  clear.addEventListener('click', () => { controls.reset(); render(); search.focus(); });
  more.addEventListener('click', () => { visible += pageSize; render(false); });
  view.addEventListener('click', () => {
    list = !list; currentView();
    try { localStorage.setItem('playstation-library-view', list ? 'list' : 'grid'); } catch {}
  });
  $('open-help').addEventListener('click', () => $('help-dialog').showModal());
  {
    const modal = $('help-dialog');
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const r = modal.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) modal.close();
    });
  }
  try {
    const [catalog, genres, verified, fetchedFacets, sourceRecords] = await Promise.all([
      index(), json(dataRoot + 'genres.json?v=1').catch(() => ({})), releases(),
      format ? json(dataRoot + 'formats.json?v=1').catch(() => null) : null, sourceEditions()
    ]);
    recent = verified;
    data = catalog;
    if (format && fetchedFacets) {
      fileFacets = fetchedFacets;
      fields.push(format);
      format.append(...Object.entries(formatLabels).map(([value, name]) => option(value, name)));
      quickFilters.innerHTML = ['pfs', 'fpkg', 'zstd', 'lz4', 'packizard'].map(value =>
        `<button type="button" data-format="${value}" aria-pressed="false">${formatLabels[value]}</button>`).join('');
      loadFilters([format]);
    } else if (format) {
      format.disabled = true;
    }
    titles = [...recent, ...data.titles].map(g => {
      const game = {...g, slug: g.slug || sourceRecords[g.id]?.slug, genres: g.genres || genres[g.id] || []};
      return {...game, timestamp: listedDate(g.date) || 0, search: searchText(game)};
    });
    const genreOptions = [...new Set(titles.flatMap(game => game.genres))].sort();
    genre.append(...genreOptions.map(name => option(name)));
    genre.disabled = !genreOptions.length;
    region.append(...[...new Set(titles.flatMap(g => g.regions || []))].sort().map(regionOption));
    $('library-totals').textContent = countLabel('listing-count', titles.length) + ' · ' + countLabel('package-count', data.stats.links);
    loadFilters([genre, region]);
    render();

  } catch {
    $('results-count').textContent = msg('catalog-unavailable');
    state.hidden = false;
    state.innerHTML = `${label('catalog-error')} <a href="${esc(location.pathname + location.search)}">${label('reload')}</a> · <a href="https://onlygames.pages.dev/">${label('source-catalog')}</a>`;
  }
}

async function download() {
  const card = $('transfer-card');
  const id = query().get('game'), fileId = query().get('file');
  const back = $('back-to-game');
  const gameLink = new URL(root, location.origin);
  if (gameId.test(id || '')) {
    gameLink.searchParams.set('game', id);
    back.href = gameLink;
    back.textContent = '← ' + msg('back-to-list');
  }
  try {
    if (!gameId.test(id || '') || !/^[a-f0-9]{16}(?:-\d+)?$/.test(fileId || '')) throw Error('Invalid package link');
    const game = await getGame(id, await index());
    const file = game?.files.find(candidate => candidate.id === fileId);
    if (!file) throw Error('Unknown package');
    // The static link lets the Pages builder substitute its pinned raw URL
    // when this exact archived package is served outside GitHub Pages.
    const directLink = [...$('direct-files').content.querySelectorAll('[data-file]')].find(a => a.dataset.file === file.direct);
    const direct = Boolean(directLink);
    const url = safeUrl(directLink?.getAttribute('href') || file.url);
    if (!url) throw Error('Invalid source URL');
    const title = file.label || labels[file.kind] || msg('package');
    const date = listedDate(game.date);
    const sourceDetails = [sourceLink(file.source || game.page, msg('source-listing')),
      Number.isFinite(date) ? label('listed-date', {date: dateFmt.format(date)}) : ''].filter(Boolean);
    const metadata = [['host', host(url)], ['package', labels[file.kind]], ['title-id', file.titleId],
      ['region', file.region], ['version', file.version], ['firmware', file.firmware], ['size', file.size],
      ['variant', file.variant], ['edition', file.edition]];
    document.title = game.name + ' | ' + document.title;
    card.innerHTML = `
      <div class="transfer-title">${cover(game)}
        <div><p class="label-line">${esc(game.platform)} / ${label(direct ? 'direct' : 'external')}</p>
        <p class="meta-line">${esc(game.name)}</p></div>
      </div>
      <h1>${esc(title)}</h1>
      <dl class="transfer-meta">${metadata.filter(([, value]) => value).map(([key,value]) => `<div><dt>${label(key)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
      ${file.section ? `<p class="meta-line">${label('source-label')} ${esc(file.section)}</p>` : ''}
      <p>${label(direct ? 'direct-note' : 'host-note')}</p>
      <div class="transfer-actions">
        <a id="download-action" class="action primary" href="${esc(url)}" ${direct ? 'download rel="noreferrer"' : 'target="_blank" rel="noopener noreferrer"'}>${direct ? label('download-file') + ' ↓' : label('continue', {host: host(url)}) + ' ↗'}</a>
        <button type="button" class="action secondary" data-copy="${esc(url)}">${label('copy-link')} <span aria-hidden="true">⧉</span></button>
      </div>
      ${isSuperPSX(game) ? `<p class="detail-note">${label('password-note')} <button type="button" class="inline-copy" data-copy="SuperPSX">SuperPSX <span aria-hidden="true">⧉</span></button></p>` : ''}
      ${game.notes ? `<details class="source-notes"><summary>${label('source-notes')}</summary><p>${esc(game.notes)}</p></details>` : ''}
      ${sourceDetails.length ? `<p class="library-source">${sourceDetails.join(' · ')}</p>` : ''}`;
  } catch {
    card.innerHTML = `<h1>${label('package-unavailable')}</h1><p>${label('package-error')}</p><a class="action secondary" href="${esc(root)}">${label('browse-library')} →</a>`;
  }
}

async function gamePage() {
  const params = query();
  const detail = $('game-detail');
  const id = detail.dataset.gameId || params.get('game');
  const fallback = detail.dataset.gameId ? detail.innerHTML : '';
  params.delete('game');
  const platform = params.get('platform') || detail.dataset.platform;
  const platformPage = Object.hasOwn(platformPages, platform) ? platformPages[platform] : '';
  if (platformPage) params.delete('platform');
  $('back-to-library').href = root + platformPage + (params.size ? '?' + params : '') + '#catalog';
  try {
    const [recent, sourceRecords] = await Promise.all([releases(), sourceEditions()]);
    const sourceRecord = sourceRecords[id];
    const official = recent.find(game => game.id === id);
    if (official) {
      if (!detail.dataset.gameId) {
        location.replace(gameUrl(id, query(), official.slug));
        return;
      }
      updateDownloadsLink(official.platform);
      const links = [{url: official.store, label: 'Digital game', button: 'PlayStation Store'}, ...(official.links || [])];
      detail.innerHTML = `
        <header class="detail-header">${cover(official)}<div>
          <p class="label-line">${esc(official.platform)} · ${esc(dateFmt.format(new Date(official.date)))}</p>
          <h1>${esc(official.name)}</h1><p class="meta-line">${(official.titleIds || []).map(esc).join(' · ')}</p>
        </div></header>
        <h2>Downloads &amp; support</h2>
        <p class="detail-note">Get the digital game from PlayStation Store, then download it from your console’s Game Library.</p>
        <div class="file-list">${links.map(({url, label, button}) => `
          <article class="package-row"><h3>${esc(label)}</h3>${sourceLink(url, button || 'Open', {button: true})}</article>`).join('')}</div>
        ${listedEditions(sourceRecord)}`;
      return;
    }
    const catalog = await index();
    const game = await getGame(id, catalog);
    if (!game) throw Error('Listing not found');
    if (!detail.dataset.gameId) {
      location.replace(gameUrl(id, query(), sourceRecord?.slug));
      return;
    }
    updateDownloadsLink(game.platform);
    const titleIds = new Set(game.titleIds || []);
    const related = (!sourceRecord && game.files.some(file => !file.landing)) || !titleIds.size ? [] : catalog.titles.filter(listing =>
      listing.id !== id && listing.platform === game.platform && listing.count > 0 &&
      listing.titleIds?.some(titleId => titleIds.has(titleId))).slice(0, 8)
      .map(listing => ({...listing, slug: sourceRecords[listing.id]?.slug}));
    renderGame(id, game, params, related, sourceRecord);
  } catch {
    if (fallback) {
      detail.innerHTML = fallback;
      return;
    }
    document.querySelector('meta[name="robots"]').content = 'noindex, follow';
    detail.innerHTML = `<h1>${label('game-details')}</h1><p class="empty-state">${label('listing-error')}</p>`;
  }
}

if ($('results')) {
  const id = query().get('game');
  if (gameId.test(id || '')) location.replace(root + 'game.html?' + query());
  else library();
}
if ($('back-to-library')) gamePage();
if ($('transfer-card')) download();
