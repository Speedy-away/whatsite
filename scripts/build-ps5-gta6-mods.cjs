const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const catalog = require('../docs/ps5-gta6-mod-menus.json');
const pageFile = catalog.url.slice(1) + 'index.html';
const hubFile = 'console/ps5/mods.html';
const hubDescription = 'Browse GTA VI mod menus, native PS5 cheat downloads for other games, plus PS4 mod collections and the menu directory.';

function gameCard() {
  const {resource, link} = require('./build-console-guides.cjs');
  return resource('GTA VI', 'Americas and Leonida v0.4b1 Beta mod menus for PS5. Downloads, previews and setup requirements.',
    link(catalog.url, 'View mod menus'), catalog.cover, 'Grand Theft Auto VI artwork')
    .replace('<article ', '<article id="ps5-gta6-mods-card" ')
    .replace('data-search="', 'data-search="gta 6 mod menus gta 6 mods gta 6 hack gta 6 ps5 mod menu download grand theft auto vi ps5 mods gta 6 gta6 grand theft auto vi grand theft auto 6 americas leonida ');
}

// Update only this collection: the existing native-cheat catalogue may be offline.
function withGameCard(html) {
  html = html.replace(/<article\b[^>]*\bid="ps5-gta6-mods-card"[^>]*>[\s\S]*?<\/article>\s*/g, '');
  const section = /<section\b[^>]*\bid="native-cheats"[^>]*>[\s\S]*?<\/section>/;
  if (!section.test(html)) throw Error('Missing PS5 available-games section');
  return html.replace(section, markup => {
    let inserted = false;
    const result = markup.replace(/<article\b[^>]*>[\s\S]*?<\/article>/g, card => {
      if (!card.includes('href="/console/ps5/game-cheats.html"')) return card;
      if (inserted) throw Error('Duplicate PS5 other-games card');
      inserted = true;
      return gameCard() + '\n' + card;
    });
    if (!inserted) throw Error('Missing PS5 other-games card');
    return result;
  });
}

function buildPage() {
  const {page, section, grid, link, ps5nav} = require('./build-console-guides.cjs');
  const files = require('../downloads/ps4-ps5/manifest.json').files;
  const renderer = require('./console-resource-renderer.cjs').createResourceRenderer({root, files});
  page(pageFile, 'GTA VI PS5 Mod Menus',
    'Download Americas and Leonida v0.4b1 Beta mod menus for GTA 6 on PS5. View menu screenshots and check each package’s version and setup requirements.',
    catalog.cover, ps5nav,
    section('mod-menus', 'GTA VI mod menus', grid(...catalog.resources.map(renderer.card))) +
      catalog.resources.map(renderer.details).join('\n') +
      section('more-games', 'More PS5 resources', '<div class="guide-links">' +
        link('/console/ps5/mods.html', 'PS5 Mods / Mod Menus') +
        link('/console/ps5/game-saves/gta-6/', 'GTA VI game saves') + '</div>'),
    '#mod-menus', 'Browse mod menus', '<a class="btn btn-outline" href="/console/ps5/mods.html">All PS5 game mods</a>');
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
