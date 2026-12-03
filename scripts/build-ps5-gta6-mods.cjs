const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const catalog = require('../docs/ps5-gta6-mod-menus.json');
const pageFile = catalog.url.slice(1) + 'index.html';
const hubFile = 'console/ps5/mods.html';
const hubDescription = 'Browse GTA VI mod menus, native PS5 cheat downloads for other games, plus PS4 mod collections and the menu directory.';

function gameCard() {
  const {resource, link} = require('./build-console-guides.cjs');
  return resource('GTA VI', 'Scooby, Americas, Leonida and Ravix Menu for PS5. Downloads, screenshots and setup requirements.',
    link(catalog.url, 'View mod menus'), catalog.cover, 'Grand Theft Auto VI artwork')
    .replace('<article ', '<article id="ps5-gta6-mods-card" ')
    .replace('data-search="', 'data-search="gta 6 modding gta vi ps5 modding gta 6 mod menus gta 6 mods gta 6 hack gta 6 ps5 mod menu download grand theft auto vi ps5 mods gta 6 gta6 grand theft auto vi grand theft auto 6 americas leonida ravix ');
}

// Update only this collection: the existing native-cheat catalogue may be offline.
function withGameCard(html) {
  html = html.replace(/<article\b[^>]*\bid="ps5-gta6-mods-card"[^>]*>[\s\S]*?<\/article>\s*/g, '');
  const section = /<section\b[^>]*\bid="native-cheats"[^>]*>[\s\S]*?<\/section>/;
  if (!section.test(html)) throw Error('Missing PS5 available-games section');
  return html.replace(section, markup => {
    const firstCard = /<article\b/;
    if (!firstCard.test(markup)) throw Error('Missing PS5 game cards');
    return markup.replace(firstCard, opening => gameCard() + '\n' + opening);
  });
}

const sourcesURL = '/console/ps5/game-mods/gta-6/sources/';
function buildSources() {
  const {page, section, grid, resource, ext, esc, ps5nav} = require('./build-console-guides.cjs');
  const repositories = [
    ["gta6-native-db","GTA VI script native database covering hashes, handlers, names and parameters for PS5 game update 01.002.001.",["Native database","Game 01.002.001"]],
    ["basic-menu-src","GTA VI story-mode menu source. The author reports testing on PS5 firmware 7.40.",["Source code","Story mode","Firmware 7.40 tested"]],
    ["gta6-menu-base","Engine-only GTA VI story-mode menu base for PS5.",["Menu base","Story mode"]],
  ];
  const cards = repositories.map(([name, description, tags]) =>
    resource(name, description, ext('https://github.com/OnlyMoisties/' + name, 'View on GitHub'))
      .replace('<div class="guide-links">', '<ul class="guide-resource-tags" aria-label="Resource tags">' +
        ['PS5', 'GTA VI', ...tags].map(tag => '<li class="feature-tag">' + esc(tag) + '</li>').join('') +
        '</ul><div class="guide-links">'));
  page(sourcesURL.slice(1) + 'index.html', 'GTA VI PS5 Mod Menu Sources &amp; Bases',
    'Browse GTA 6 PS5 mod menu source code, story-mode menu bases and the GTA VI native database from OnlyMoisties.', catalog.cover, ps5nav,
    section('repositories', 'Source repositories', grid(...cards)), '#repositories', 'Browse repositories',
    '<a class="btn btn-outline" href="' + catalog.url + '">GTA VI mod menus</a>');
}

function buildPage() {
  buildSources();
  const {page, section, grid, link, video, ps5nav} = require('./build-console-guides.cjs');
  const files = require('../downloads/ps4-ps5/manifest.json').files;
  const renderer = require('./console-resource-renderer.cjs').createResourceRenderer({root, files});
  page(pageFile, 'GTA VI PS5 Mod Menus',
    'Browse Scooby, Americas, Leonida and Ravix Menu for GTA 6 on PS5. View screenshots and check version and setup details.',
    catalog.cover, ps5nav,
    section('mod-menus', 'GTA VI mod menus', grid(...catalog.resources.map(renderer.card))) +
      catalog.resources.map(renderer.details).join('\n') +
      section('video-guide', 'Video guide', video('1lil__8YkJQ', 'GTA VI PS5 mod menu guide') +
        '<ul class="guide-resource-tags" aria-label="Video guide tags"><li class="feature-tag">GTA VI</li><li class="feature-tag">PS5</li><li class="feature-tag">Mod menus</li><li class="feature-tag">YouTube</li></ul>') +
      section('mod-menu-sources', 'PS5 Bases &amp; Mod Menu Sources', '<div class="guide-links">' +
        link(sourcesURL, 'Browse GTA VI mod menu source code') + '</div>') +
      section('more-games', 'More PS5 resources', '<div class="guide-links">' +
        link('/console/ps5/mods.html', 'PS5 Mods / Mod Menus') +
        link('/console/ps5/game-saves/gta-6/', 'GTA VI game saves') + '</div>'),
    '#mod-menus', 'Browse mod menus', '<a class="btn btn-outline" href="/console/ps5/mods.html">All PS5 game mods</a>');
  const pagePath = path.join(root, pageFile);
  const html = fs.readFileSync(pagePath, 'utf8')
    .replace('</head>', '<link rel="stylesheet" href="/assets/gta5-plugin-downloads.css?v=8"></head>')
    .replace('</body>', '<script defer src="/assets/gta5-menu-downloads.js?v=1"></script></body>');
  fs.writeFileSync(pagePath, html);
}

function updateHub() {
  const file = path.join(root, hubFile);
  let html = withGameCard(fs.readFileSync(file, 'utf8'));
  html = html.replace(/(<h1>PS5 Mods \/ Mod Menus<\/h1><p>)[\s\S]*?(<\/p>)/, '$1' + hubDescription + '$2');
  html = require('./page-search-tags.cjs').apply(hubFile, html);
  fs.writeFileSync(file, require('./page-search-metadata.cjs').transform(hubFile, html).html);
}

module.exports = {catalog, pageFile, hubDescription, gameCard, withGameCard, buildPage, updateHub};
if (require.main === module) {
  buildPage();
  updateHub();
  console.log('Built GTA VI PS5 mod menus and updated the PS5 mods collection.');
}
