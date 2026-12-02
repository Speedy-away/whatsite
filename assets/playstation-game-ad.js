'use strict';
(() => {
  const slot = document.getElementById('page-advertisement');
  if (!slot) return;
  slot.outerHTML = "<aside class=\"site-ad\" id=\"page-advertisement\" aria-label=\"Advertisement\">\n<div class=\"site-ad-panel\"><span class=\"site-ad-label\">Advertisement</span>\n<a class=\"site-ad-sponsored\" href=\"https://araplhn.org/4/ac85b864baf2e2322b99cd2ad051fbc2\" target=\"_blank\" rel=\"sponsored noopener noreferrer\">Sponsored link</a>\n<div class=\"site-ad-stage\"><div id=\"container-fd0a4dcec74a63f4d2662af5273f9d5b\"></div>\n\n</div></div></aside>";
  const script = document.createElement('script');
  script.async = true;
  script.setAttribute('data-cfasync', 'false');
  script.src = "https://bauval.org/21/fd0a4dcec74a63f4d2662af5273f9d5b";
  document.querySelector('#page-advertisement .site-ad-stage').append(script);
  const runtime = document.createElement('script');
  runtime.src = '/assets/site-ads.js?v=4';
  document.head.append(runtime);
})();
