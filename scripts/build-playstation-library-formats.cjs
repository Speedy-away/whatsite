'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {root} = require('./site-public-pages.cjs');
const {shard} = require('./import-playstation-library.cjs');

async function build({check = false} = {}) {
  const {fileFormats, regionKey} = await import('../assets/playstation-library-formats.mjs');
  const directory = path.join(root, 'assets/playstation-library');
  const {titles} = JSON.parse(fs.readFileSync(path.join(directory, 'index.json'), 'utf8'));
  const releases = JSON.parse(fs.readFileSync(path.join(directory, 'recent-releases.json'), 'utf8'));
  const games = {};
  const shards = new Map();
  for (const {id, platform} of titles) {
    const file = (platform === 'PS4' || platform === 'PS5' ? '' : 'legacy/') + shard(id) + '.json';
    if (!shards.has(file)) shards.set(file, JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8')));
    const game = shards.get(file)[id];
    if (!game) throw Error('Missing PlayStation game detail: ' + id);
    const facets = new Map();
    for (const file of game.files) {
      for (const format of fileFormats(file, game)) {
        const row = [format, regionKey(file.region), file.kind];
        facets.set(JSON.stringify(row), row);
      }
    }
    if (facets.size) games[id] = [...facets.values()];
  }
  for (const release of releases) {
    const rows = (release.links || []).filter(link => link.format && link.kind)
      .flatMap(link => fileFormats(link, release).map(format => [format, regionKey(link.region), link.kind]));
    if (rows.length) games[release.id] = rows;
  }
  const json = '{\n' + Object.entries(games).map(([id, facets]) =>
    JSON.stringify(id) + ':' + JSON.stringify(facets)).join(',\n') + '\n}\n';
  const output = path.join(directory, 'formats.json');
  if (!check) fs.writeFileSync(output, json);
  else if (fs.readFileSync(output, 'utf8').replaceAll('\r\n', '\n') !== json) {
    throw Error('PlayStation game format index is out of date');
  }
  return Object.keys(games).length;
}

if (require.main === module) {
  build({check: process.argv.includes('--check')}).then(count => console.log(`${count} games with format metadata`))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = {build};
