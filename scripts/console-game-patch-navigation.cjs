'use strict';
function apply(file,html){
 const platform=/^console\/(ps[45])\/(?:index|game-patches)\.html$/.exec(file)?.[1];if(!platform)return html;
 const href='/console/ps4/game-patches.html'+(platform==='ps5'?'#native-ps5-patches':'');
 if(file.endsWith('/game-patches.html')){
  const name=platform.toUpperCase();
  const crumbs='<a class="patch-back" href="/console/'+platform+'/">← Back to '+name+'</a><nav class="guide-breadcrumb patch-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/console/">Console</a> / <a href="/console/'+platform+'/">'+name+'</a> / <span aria-current="page">Game patches</span></nav>';
  html=html.replace(/<div class="guide-breadcrumb">[\s\S]*?<\/div>/,crumbs);
  html=html.replace(/<div class="hero-buttons">[\s\S]*?<\/div>/,hero=>hero.replace(/<a\b[^>]*href="\/pc\/"[^>]*>PC<\/a>/,''));
  if(platform==='ps4') html=html.replace(/<nav\b[^>]*class="[^"]*\bguide-nav\b[^>]*>[\s\S]*?<\/nav>/,nav=>
   nav.includes('href="/console/ps4/fpkg-fixes.html"')?nav:nav.replace('</nav>','<a href="/console/ps4/fpkg-fixes.html">FPKG\'s Fixes</a></nav>'));
 }
 html=html.replace(/<nav\b[^>]*class="[^"]*\bguide-nav\b[^>]*>[\s\S]*?<\/nav>/,nav=>nav.includes('href="'+href+'"')?nav:nav.replace('</nav>','<a href="'+href+'">Game patches</a></nav>'));
 if(!file.endsWith('/index.html'))return html;
 const downloads='/console/'+platform+'/game-downloads.html';
 return html.replace(/<article\b[^>]*>[\s\S]*?<\/article>/g,card=>{
  if(!card.includes('href="'+downloads+'"')) return card.includes('data-game-patches-entry')?'':card;
  if(card.includes('data-game-patches-entry'))return card;
  return card.replace('<article ', '<article data-game-patches-entry ')
   .replace(/<h3>[^<]*<\/h3><p>[^<]*<\/p>/, '<h3>Game downloads &amp; patches</h3><p>Browse game downloads and patches for FPS, graphics and gameplay, plus PS4 DLCs, updates and FPKG fixes.</p>')
   .replace(/<\/div><\/article>$/, '<a href="'+href+'">Browse game patches <i class="fas fa-arrow-right" aria-hidden="true"></i></a></div></article>');
 });
}
module.exports={apply};
