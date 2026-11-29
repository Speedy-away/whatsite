const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {collect,gameURL,validateIdentity}=require('../build-ps5-game-cheats.cjs');
const root=path.resolve(__dirname,'../..');
test('native pages reject PS4 IDs and mismatched filename/update identities',()=>{
  const valid={id:'example',titleId:'PPSA10662',gameVersion:'01.001.030',format:'JSON',filename:'PPSA10662_01.001.030.json'};
  assert.doesNotThrow(()=>validateIdentity(valid));
  for(const change of [{titleId:'CUSA10662'},{filename:'PPSA10662_01.001.000.json'},{gameVersion:'01.30'},{format:'ELF'}]) assert.throws(()=>validateIdentity({...valid,...change}),/Invalid native PS5 identity/);
});
test('PS5 mods features GTA V and groups the remaining games in the searchable directory', () => {
  const hub = fs.readFileSync(path.join(root, 'console/ps5/mods.html'), 'utf8');
  const directory = fs.readFileSync(path.join(root, 'console/ps5/game-cheats.html'), 'utf8');
  const gameSection = html => html.match(/<section class="section" id="(?:native-cheats|games)"[\s\S]*?<\/section>/)[0];
  const gameLinks = html => [...gameSection(html).matchAll(/href="(\/console\/ps5\/game-(?:cheats|mods)[^"]+)"/g)].map(match => match[1]);
  assert.equal([...gameSection(hub).matchAll(/<article\b/g)].length, 3);
  assert.deepEqual(gameLinks(hub), ['/console/ps5/game-cheats/gta-v/', '/console/ps5/game-mods/gta-6/', '/console/ps5/game-cheats.html']);
  const otherGames = collect().filter(game => game.slug !== 'gta-v');
  assert.deepEqual(gameLinks(directory).sort(), otherGames.map(gameURL).sort());
  assert.match(directory, /data-extra-game-grid/);
  const cards = gameSection(directory).match(/<article\b[\s\S]*?<\/article>/g);
  for (const game of otherGames) {
    const card = cards.find(markup => markup.includes('href="' + gameURL(game) + '"'));
    const search = card.match(/data-search="([^"]+)"/)[1];
    for (const file of game.files) assert.ok(search.includes(file.titleId.toLowerCase() + ' ' + file.gameVersion));
  }
});
test('each backed native build has its own matching download/storage row and collapsed setup',()=>{
  const games=collect();assert.equal(games.length,16);assert.equal(games.reduce((s,g)=>s+g.files.length,0),17);
  for(const game of games){
    const html=fs.readFileSync(path.join(root,gameURL(game).slice(1),'index.html'),'utf8');
    for(const file of game.files){
      assert.ok(html.includes(file.titleId+' · '+file.gameVersion));
      assert.ok(html.includes('href="'+file.url+'" download="'+file.filename+'"'));
      assert.ok(html.includes('/console/ps5/downloads.html?file='+file.id+'#files'));
    }
    assert.match(html,/<summary>Setup &amp; source<\/summary>/);assert.doesNotMatch(html,/<details[^>]*\sopen(?:\s|>)/);
    assert.doesNotMatch(html,/\bCUSA\d{5}\b/);
  }
});
