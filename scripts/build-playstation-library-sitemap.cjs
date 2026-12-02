'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {root} = require('./site-public-pages.cjs');
const {gamePath} = require('./playstation-library-routes.cjs');

function build({check = false} = {}) {
  const data = path.join(root, 'assets/playstation-library');
  const {titles} = JSON.parse(fs.readFileSync(path.join(data, 'index.json'), 'utf8'));
  const releases = JSON.parse(fs.readFileSync(path.join(data, 'recent-releases.json'), 'utf8'));
  const sources = JSON.parse(fs.readFileSync(path.join(data, 'pspkg-editions.json'), 'utf8'));
  const featured = new Map([...releases, ...Object.entries(sources).map(([id, listing]) => ({id, slug: listing.slug}))]
    .filter(listing => listing.slug).map(({id, slug}) => [id, slug]));
  const ids = [...titles, ...releases].map(({id}) => id).sort();
  if (!titles.length || ids.length > 50000 || ids.some(id => !/^[a-f0-9]{16}$/.test(id)) ||
      new Set(ids).size !== ids.length) {
    throw Error('Invalid PlayStation game sitemap IDs or size');
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...ids.map(id => `  <url><loc>https://whatwhatboy.com/${gamePath({id, slug: featured.get(id)})}</loc></url>`),
    '</urlset>',
    ''
  ].join('\n');
  const file = path.join(root, 'sitemap-playstation-games.xml');
  if (check) {
    if (fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== xml) throw Error('PlayStation game sitemap is out of date');
  } else {
    fs.writeFileSync(file, xml);
  }
  return ids.length;
}

if (require.main === module) console.log(`${build({check: process.argv.includes('--check')})} PlayStation game URLs`);
module.exports = {build};
