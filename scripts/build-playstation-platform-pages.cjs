'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {root} = require('./site-public-pages.cjs');
const {index, game, gamePath, download, platformPages} = require('./playstation-library-routes.cjs');
const {shard} = require('./import-playstation-library.cjs');
const {publishAds} = require('./site-ads.cjs');
const {addSitemapPages} = require('./add-sitemap-pages.cjs');
const origin = 'https://whatwhatboy.com';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const asset = file => JSON.parse(fs.readFileSync(path.join(root, 'assets/playstation-library', file), 'utf8'));

function cover(listing) {
  const image = /^(?:\/(?!\/)|https:\/\/)/.test(listing.cover || '')
    ? `<img src="${escape(listing.cover)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '';
  return `<div class="cover" data-platform="${listing.platform}" aria-hidden="true"><span>${listing.platform}</span>${image}</div>`;
}

function card(listing) {
  return `<a href="/${gamePath(listing)}" class="game-card">${cover(listing)}<div><p class="card-meta"><strong>${listing.platform}</strong></p><h3>${escape(listing.name)}</h3></div></a>`;
}

function buildTitleIndex(platform, catalogPage, listings) {
  const pageSize = 250;
  const sorted = listings.slice().sort((a, b) =>
    a.name.localeCompare(b.name, 'en', {numeric: true, sensitivity: 'base'}) || a.id.localeCompare(b.id));
  const count = Math.ceil(sorted.length / pageSize);
  const slug = path.basename(catalogPage, '.html');
  const route = number => 'console/playstation-library/title-index/' + slug + '-' + number + '.html';
  const files = Array.from({length: count}, (_, index) => route(index + 1));
  fs.mkdirSync(path.dirname(path.join(root, files[0])), {recursive: true});
  for (const [index, file] of files.entries()) {
    const number = index + 1;
    const start = index * pageSize;
    const title = `${platform} Games A–Z · Page ${number} | WhatWhatBoy`;
    const description = `Browse ${platform} game titles A–Z. Open a title for its listed downloads and editions.`;
    const rows = sorted.slice(start, start + pageSize);
    const pagination = files.map((target, i) => `<a href="/${target}" aria-label="Page ${i + 1}"${i === index ? ' aria-current="page"' : ''}>${i + 1}</a>`).join(' ');
    const content = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}">
<link rel="canonical" href="${origin}/${file}"><link rel="stylesheet" href="/assets/playstation-library.css?v=18">
</head><body class="ps-library"><main id="main-content" class="main-content wrap">
<nav class="detail-nav" aria-label="Game library navigation"><a href="/${catalogPage}">← ${platform} Games</a></nav>
<h1>${platform} Games A–Z</h1><p>Listings ${start + 1}–${start + rows.length} of ${listings.length}</p>
<nav class="title-index-pages" aria-label="Title index pages">${pagination}</nav>
<ul class="title-index">${rows.map(listing => `<li><a href="/${gamePath(listing)}">${escape(listing.name)}</a></li>`).join('\n')}</ul>
</main></body></html>\n`;
    fs.writeFileSync(path.join(root, file), content);
  }
  return files;
}

const formatLink = url => /^(?:\/(?![/\\])|https?:\/\/)/i.test(url || '');
const packageNames = {base:'Base game', bundle:'Bundle', update:'Update', dlc:'DLC', fix:'Fix', patch:'Patch', other:'Other'};
const regionNames = {USA: 'North America', US: 'North America', EUR: 'Europe', EU: 'Europe', JPN: 'Japan', ASIA: 'Asia'};

function buildGames(listings, sources, genres, formats) {
  const template = publishAds(game, fs.readFileSync(path.join(root, game), 'utf8'));
  const ad = template.match(/<!-- BEGIN SITE AD -->\s*([\s\S]*?)\s*<!-- END SITE AD -->/)?.[1];
  const native = ad?.match(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/);
  if (!native) throw Error('Missing standalone ad placement');
  const adMarkup = ad.replace(native[0], '');
  fs.writeFileSync(path.join(root, 'assets/playstation-game-ad.js'), `'use strict';
(() => {
  const slot = document.getElementById('page-advertisement');
  if (!slot) return;
  slot.outerHTML = ${JSON.stringify(adMarkup)};
  const script = document.createElement('script');
  script.async = true;
  script.setAttribute('data-cfasync', 'false');
  script.src = ${JSON.stringify(native[1])};
  document.querySelector('#page-advertisement .site-ad-stage').append(script);
  const runtime = document.createElement('script');
  runtime.src = '/assets/site-ads.js?v=4';
  document.head.append(runtime);
})();
`);
  const buckets = new Map();
  const folders = new Set();
  for (const listing of listings) {
    const {id, name, platform, slug, titleIds = []} = listing;
    const file = gamePath(listing);
    const bucket = (/^PS[45]$/.test(platform) ? '' : 'legacy/') + shard(id) + '.json';
    if (!listing.store && !buckets.has(bucket)) buckets.set(bucket, asset(bucket));
    const detail = listing.store ? listing : buckets.get(bucket)[id];
    if (!detail) throw Error('Missing download record for ' + id);
    const files = detail.files || [];
    const url = origin + '/' + file;
    const title = `${name} · ${platform} | WhatWhatBoy`;
    const description = files.length || listing.store
      ? `Browse ${name} downloads and editions for ${platform}.`
      : `Browse the ${platform} listing for ${name} and check available source information.`;
    const categories = listing.genres || genres[id] || [];
    const kinds = [...new Set(files.map(file => file.kind))];
    const tags = [name, platform, 'game files', ...titleIds, ...categories];
    if (/^PS[45]$/.test(platform)) tags.push(`${name} ${platform} PKG`);
    for (const kind of kinds) if (['update','dlc','fix','patch','bundle'].includes(kind)) tags.push(packageNames[kind]);
    for (const region of listing.regions || []) if (Object.hasOwn(regionNames, region)) tags.push(regionNames[region]);
    for (const [format] of formats[id] || []) tags.push(format === 'packizard' ? 'Packizard' : format.toUpperCase());
    if (name.includes('(GTA 6)')) tags.push('GTA 6 PKG', 'GTA 6 files');
    const keywords = [...new Set(tags)];
    const store = listing.store || sources[id]?.store;
    const sourceUrls = [...new Set(detail.sourcePages || [])];
    if (!files.length && !sourceUrls.length && detail.page) sourceUrls.push(detail.page);
    const links = [{url: store, label: 'PlayStation Store'}, ...(listing.links || []),
      ...sourceUrls.map((url, i) => ({url, label: 'Source listing' + (sourceUrls.length > 1 ? ' ' + (i + 1) : '')}))];
    const schema = {'@context': 'https://schema.org', '@type': 'VideoGame', name, gamePlatform: platform,
      ...(slug ? {url, description, keywords} : {})};
    if (categories.length) schema.genre = categories;
    const header = [
      `<link rel="canonical" href="${url}">`,
      `<meta name="keywords" content="${escape(keywords.join(', '))}">`,
      ...(slug ? [`<meta property="og:url" content="${url}">`,
        `<meta property="og:title" content="${escape(title)}">`,
        `<meta property="og:description" content="${escape(description)}">`] : []),
      `<script id="game-schema" type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>`
    ].join('\n');
    const packageRows = files.filter(file => formatLink(file.url)).map(file => {
      const href = file.direct ? '/' + download + '?game=' + id + '&file=' + encodeURIComponent(file.id) : file.url;
      const metadata = [packageNames[file.kind], file.titleId, file.region, file.version, file.firmware && 'FW ' + file.firmware, file.size]
        .filter(Boolean).map(escape).join(' · ');
      const label = escape(file.label || packageNames[file.kind] || 'Download');
      return slug
        ? `<div class="package-row"><div><h3>${label}</h3><p class="meta-line">${metadata}</p></div><a class="action secondary" href="${escape(href)}" rel="nofollow noreferrer">${file.direct ? 'Download options' : file.landing ? 'Source listing' : 'Open download host'}</a></div>`
        : `<li><a href="${escape(href)}" rel="nofollow">${label}</a> <small>${metadata}</small></li>`;
    });
    const linkRows = links.filter(link => formatLink(link.url)).map(link => `<a class="action secondary" href="${escape(link.url)}">${escape(link.label)}</a>`);
    const featuredLinks = section => links.filter(link => formatLink(link.url) && (link.section || 'official') === section)
      .map(({url, label, button, notes}) => `<div class="package-row"><div><h3>${escape(label)}</h3>${notes ? `<p class="meta-line">${escape(notes)}</p>` : ''}</div>
        <a class="action ${section === 'downloads' ? 'primary' : 'secondary'}" href="${escape(url)}">${escape(button || 'Open PlayStation Store')}</a></div>`).join('\n');
    const downloadRows = listing.store ? featuredLinks('downloads') : '';
    const officialRows = listing.store ? featuredLinks('official') : '';
    const releaseDate = listing.store && /^\d{4}-\d{2}-\d{2}$/.test(listing.date) ? listing.date : '';
    const content = `<article id="game-detail" data-game-id="${id}" data-platform="${platform}" data-slug="${slug || ''}" aria-live="polite">
      <header class="detail-header${listing.store ? ' detail-header--featured' : ''}">${cover(listing)}<div><p class="label-line">${platform}${releaseDate ? ` · <time datetime="${releaseDate}">${new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(releaseDate))}</time>` : ''}</p><h1>${escape(name)}</h1><p class="meta-line">${escape(titleIds.join(' · '))}</p></div></header>
      ${categories.length ? `<p class="genre-labels">${categories.map(tag => `<span>${escape(tag)}</span>`).join(' ')}</p>` : ''}
      ${listing.store ? `${downloadRows ? `<section class="featured-downloads"><h2>Downloads</h2><div class="file-list">${downloadRows}</div></section>` : ''}
      <section class="featured-downloads"><h2>PlayStation Store &amp; support</h2><div class="file-list">${officialRows}</div></section>` : `<h2>Downloads &amp; support</h2>
      ${linkRows.length ? `<div class="file-list">${linkRows.join('\n')}</div>` : ''}
      ${packageRows.length ? (slug ? `<div class="file-list">${packageRows.join('\n')}</div>` : `<ul class="static-game-downloads">${packageRows.join('\n')}</ul>`) : ''}
      ${packageRows.length || linkRows.length ? '' : '<p>No download links are listed for this game.</p>'}`}

    </article>`;
    const back = '/' + platformPages[platform] + '#catalog';
    const html = slug ? template.replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
      .replace(/(name="description" content=")[^"]*/, (_, open) => open + escape(description))
      .replace('</head>', () => header + '\n</head>')
      .replace(/<article id="game-detail"[\s\S]*?<\/article>/, () => content)
      .replace('id="back-to-library" href="/console/playstation-library/#catalog"', `id="back-to-library" href="${back}"`)
      .replace(/<noscript><p>Enable JavaScript to view this game's package links\.<\/p><\/noscript>/, '') :
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}">${header}
<link rel="icon" href="/assets/images/logo.png"><link rel="stylesheet" href="/assets/playstation-library.css?v=17"><link rel="stylesheet" href="/assets/site-ads.css?v=8">
<script type="module" src="/assets/playstation-library.js?v=20261202-standalone"></script>
</head><body class="ps-library"><main id="main-content" class="main-content wrap"><div class="site-ad-layout"><div class="site-ad-content">
<nav class="detail-nav"><a id="back-to-library" href="${back}">← ${platform} Games</a> <a href="/console/playstation-library/">All PlayStation games</a></nav>
${content}</div><aside id="page-advertisement" class="site-ad" hidden></aside></div></main><p id="library-toast" hidden></p><script defer src="/assets/playstation-game-ad.js"></script></body></html>\n`;
    const target = path.join(root, file);
    const folder = path.dirname(target);
    if (!folders.has(folder)) { fs.mkdirSync(folder, {recursive: true}); folders.add(folder); }
    const clean = html.replace(/[ \t]+(?=\r?$)/gm, '');
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== clean) fs.writeFileSync(target, clean);
  }
}

function build() {
  const template = fs.readFileSync(path.join(root, index), 'utf8');
  const sources = asset('pspkg-editions.json');
  const catalog = [...asset('recent-releases.json'), ...asset('index.json').titles]
    .map(listing => ({...listing, slug: listing.slug || sources[listing.id]?.slug}));
  buildGames(catalog, sources, asset('genres.json'), asset('formats.json'));
  const titleIndexes = [];
  for (const [platform, file] of Object.entries(platformPages)) {
    const titleId = {PS2: 'SLUS and SLES', PS3: 'BLUS and BLES', PS4: 'CUSA', PS5: 'PPSA',
      PSP: 'ULUS and ULES', 'PS Vita': 'PCSE and PCSB'}[platform];
    const name = platform + ' Games';
    const title = `${name} Library – Downloads and Listings | WhatWhatBoy`;
    const description = `Browse ${platform} game listings by title, genre, region and file format. Compare downloads by ${titleId} title ID.`;
    const keywords = [name, `${platform} game library`, `${platform} game downloads`,
      `${platform} file formats`, `${titleId} title ID`, ...(/^PS[45]$/.test(platform)
        ? [`${platform} PKG`, `${platform} DLC`, `${platform} game updates`] : [])].join(', ');
    const url = origin + '/' + file;
    const listings = catalog.filter(listing => listing.platform === platform);
    const featured = listings.filter(listing => listing.store);
    const latest = listings.filter(listing => !listing.store).sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) ||
      a.name.localeCompare(b.name)).slice(0, 24);
    if (!latest.length) throw Error('No games for ' + platform);
    const indexPages = buildTitleIndex(platform, file, listings);
    titleIndexes.push(...indexPages);
    const schema = {'@context': 'https://schema.org', '@type': 'CollectionPage', name, url,
      description, keywords, mainEntity: {'@type': 'ItemList', itemListElement: latest.map((listing, i) => ({
        '@type': 'ListItem', position: i + 1, name: listing.name, url: origin + '/' + gamePath(listing)
      }))}};
    const html = template
      .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
      .replace(/((?:name="description"|name="twitter:description"|property="og:description") content=")[^"]*/g, (_, head) => head + escape(description))
      .replace(/((?:name="twitter:title"|property="og:title") content=")[^"]*/g, (_, head) => head + escape(title))
      .replace(/((?:rel="canonical" href|property="og:url" content)=")[^"]*/g, (_, head) => head + url)
      .replace(/(name="keywords" content=")[^"]*/, (_, head) => head + escape(keywords))
      .replace(/(<script id="site-page-schema"[^>]*>)[\s\S]*?(<\/script>)/, (_, open, close) =>
        open + JSON.stringify(schema).replaceAll('<', '\\u003c') + close)
      .replace(/(<h1 id="library-title">).*?(<\/h1>)/, `$1${name}$2`)
      .replace(/(<p class="hero-note">).*?(<\/p>)/, `$1${escape(description)}$2`)
      .replace(/(<p id="library-totals">).*?(<\/p>)/, (_, open, close) => open + listings.length.toLocaleString('en-GB') + ' listings' + close)
      .replace('<h2 id="catalog-title">Browse games</h2>', `<h2 id="catalog-title">Browse games</h2><a class="catalog-az" href="/${indexPages[0]}">Browse all ${platform} titles A–Z</a>`)
      .replace('id="platform" name="platform"', `id="platform" name="platform" data-default-platform="${platform}"`)
      .replace(`<option>${platform}</option>`, `<option selected>${platform}</option>`)
      .replace('data-library-platform="" aria-current="page"', 'data-library-platform=""')
      .replace(`data-library-platform="${platform}"`, `data-library-platform="${platform}" aria-current="page"`)
      .replace(/(id="library-downloads-link" href=")[^"]*">[^<]*/, `$1/console/${platform.replace(' ', '').toLowerCase()}/game-downloads.html">${platform} game downloads`)
      .replace('aria-labelledby="release-title" hidden', 'aria-labelledby="release-title"' + (featured.length ? '' : ' hidden'))
      .replace('<div id="release-results" class="cover-grid"></div>', `<div id="release-results" class="cover-grid">${featured.map(card).join('\n')}</div>`)
      .replace('<div id="results" class="cover-grid"></div>', `<div id="results" class="cover-grid">${latest.map(card).join('\n')}</div>`);
    fs.writeFileSync(path.join(root, file), publishAds(file, html));
  }
  addSitemapPages([...Object.values(platformPages), ...titleIndexes], {lastmod: '2026-12-02'});
}

if (require.main === module) build();
module.exports = {build};
