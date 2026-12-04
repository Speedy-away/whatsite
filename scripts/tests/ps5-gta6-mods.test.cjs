const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {catalog, pageFile, withGameCard} = require('../build-ps5-gta6-mods.cjs');
const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('PS5 mods keeps existing games while adding one GTA VI link', () => {
  const html = read('console/ps5/mods.html');
  const section = html.match(/<section\b[^>]*id="native-cheats"[\s\S]*?<\/section>/)[0];
  const cards = section.match(/<article\b[\s\S]*?<\/article>/g);
  assert.equal(cards.length, 3);
  assert.match(cards[1], /href="\/console\/ps5\/game-cheats\/gta-v\/"/);
  assert.match(cards[0], /href="\/console\/ps5\/game-mods\/gta-6\/"/);
  assert.match(cards[2], /href="\/console\/ps5\/game-cheats.html"/);
  const without = html.replace(cards[0] + '\n', '');
  const injected = withGameCard(without);
  assert.ok(injected.includes(cards[1]));
  assert.ok(injected.includes(cards[2]));
  assert.equal(withGameCard(injected), injected);
});

test('each menu pairs its supplied image with its original source and verified download', () => {
  const html = read(pageFile);
  const manifest = require('../../downloads/ps4-ps5/manifest.json').files;
  const cards = html.match(/<article\b[^>]*id="resource-ps5-gta6-[^"]+"[\s\S]*?<\/article>/g);
  assert.equal(cards.length, catalog.resources.length);
  for (const item of catalog.resources) {
    const card = cards.find(card => card.includes('id="resource-' + item.id + '"'));
    assert.ok(card.includes(item.images[0].original));
    assert.doesNotMatch(card, />MediaFire(?: source| ·)/);
    for (const download of item.downloads || []) {
      const matches = manifest.filter(file => file.downloadId === download.id);
      if (download.distribution === 'excluded') {
        assert.ok(!html.includes(download.url));
        if (download.id === 'ps5-gta6-leonida-v04b1-beta') continue;
        assert.equal(matches.length, 1);
        assert.ok(!html.includes(matches[0].local));
        assert.ok(!html.includes(download.url));
        const bytes = fs.readFileSync(path.join(root, matches[0].local));
        assert.equal(bytes.length, download.bytes);
        assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), download.sha256);
        continue;
      }
      if (["ps5-gta6-leonida-v05b-beta", "ps5-gta6-americas-v01272", "ps5-gta6-mission-replay-v100"].includes(download.id)) {
        const capture = require("../../" + (item.id === "ps5-gta6-americas" ? "docs/sources/gta6/americas-v0.1.272.json" : item.source.captureFile));
        assert.equal(matches.length, 0);
        assert.ok(card.includes(download.url));
        assert.equal(download.sha256, capture.sha256);
        assert.equal(download.bytes, capture.bytes);
        continue;
      }
      assert.equal(matches.length, 1);
      const saved = matches[0];
      assert.ok(card.includes(saved.local));
      const bytes = fs.readFileSync(path.join(root, saved.local));
      assert.equal(bytes.length, download.bytes);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), download.sha256);
    }
  }
});

test('Americas pins stay scoped to Americas and Leonida retains its unspecified requirements', () => {
  const americas = catalog.resources.find(item => item.id === 'ps5-gta6-americas');
  const leonida = catalog.resources.find(item => item.id === 'ps5-gta6-leonida');
  assert.deepEqual(americas.titleIds, ['PPSA38500']);
  assert.deepEqual(americas.gameVersions, ['01.002.001']);
  const guide = JSON.stringify(americas.guideBlocks);
  assert.match(guide, /Story|story/);
  assert.match(guide, /ARISE v52/);
  assert.match(guide, /not included/);
  assert.match(guide, /not to use GTA6MenuLoader.elf on firmware 13.60/);
  assert.deepEqual(leonida.titleIds, []);
  assert.deepEqual(leonida.gameVersions, []);
  assert.match(leonida.compatibilityText, /not been verified/);
  assert.match(JSON.stringify(leonida.guideBlocks), /Leonida v0\.5b Beta/);
});

test('GTA VI has indexable metadata, menu schema entries, breadcrumbs and sitemap coverage', () => {
  const html = read(pageFile);
  assert.match(html, /<meta name="robots" content="index, follow">/);
  assert.ok(html.includes('https://whatwhatboy.com' + catalog.url));
  const graph = JSON.parse(html.match(/<script id="site-page-schema"[^>]*>([\s\S]*?)<\/script>/)[1])['@graph'];
  const page = graph.find(node => node['@type'] === 'CollectionPage');
  assert.equal(page.mainEntity.numberOfItems, catalog.resources.length);
  assert.equal(graph.find(node => node['@type'] === 'BreadcrumbList').itemListElement.at(-1).name, 'GTA VI');
  for (const item of catalog.resources) assert.ok(page.keywords.includes(item.name));
  assert.ok(read('sitemap.xml').includes('https://whatwhatboy.com' + catalog.url + '</loc>'));
});

test('GTA VI setup and screenshot links use the existing guide dialog', () => {
  const {isModGuidePath, modGuideURL} = require('../../assets/console-guide-dialog.js');
  assert.equal(isModGuidePath(catalog.url), true);
  assert.equal(isModGuidePath('/fr' + catalog.url), true);
  assert.equal(isModGuidePath('/console/ps5/payloads.html'), false);
  assert.ok(modGuideURL('#guide-ps5-gta6-americas', 'https://whatwhatboy.com' + catalog.url));
});
