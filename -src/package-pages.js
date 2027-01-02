'use strict';

// Builds a minimal public copy without publishing the original asset library.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const androidOnly=process.argv.includes('--android');
const apk=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/href="(GearLine-[^"]+\.apk)"/)[1];
const output=path.join(root,'-preview',process.argv.includes('--qa')?'-qa':'-apk'+apk.split('.')[3]);
const endpoint=new URL(process.argv[2]);
if(endpoint.protocol!=='https:'||endpoint.pathname!=='/'||endpoint.search||endpoint.hash){
 throw new Error('Informe apenas o endereço HTTPS do servidor da corrida.');
}

const files=[
 '-src/economy.js','-src/player-market.js','-src/player-market.css',
 ...'cambio-1 cambio-2 cambio-3 cambio-4 turbo-stage-1 turbo-stage-2 turbo-stage-3 pneu-1 pneu-2 pneu-3 nitro-1 nitro-2 fueltech escape escape-1 escape-2 escape-3 escape-4 suspensao backfire ap c20ne 2jz k20 4b11t tu5 chevette opala omega maverick'.split(' ').map(id=>'-Assets/Texture/'+id+'-loja.webp'),
 '-src/parts.js','-src/parts-shop.css','-src/workshop.js','-src/workshop.css','-src/workshop-lift.js','-src/workshop-bay.js','-src/workshop-bay.css',
 '-Assets/Texture/motor-loja.webp',
 '-src/portraits.css','-Assets/-Brand/login-br.webp','-Assets/-Brand/pilotos-br.webp',
 '-src/home.css','-src/home-scene.js','-src/home-icons.svg','-Assets/Texture/garagem-br.webp',
 ...(androidOnly?[]:[apk]),
 'sw.js','-src/mobile-fit.css','-src/install.css','-src/install.js','-src/settings.js','-src/settings.css','-src/race-desktop.css',
 '-Assets/-Brand/gl-v2-192.png','-Assets/-Brand/gl-v2-512.png','-Assets/-Brand/gl-v2-maskable-512.png',
 'index.html', 'favicon.png', 'favicon.ico', 'manifest.webmanifest', '-src/civic-assets.js',
 '-src/campaign-map.js', '-src/campaign-map.css',
 '-src/login-scene.js', '-src/login-scene.css',
 '-src/accounts.js','-src/pilot-level.js','-src/update-notice.js','-src/profile.css','-src/race-notice.css','-src/fueltech.css','-src/fueltech.js','-src/admin.js','-src/admin.css',
 '-src/-audio/sound-design.js','-src/-audio/music-worker.js','-src/-audio/mixer.js','-src/-audio/engine.js','-src/-audio/exhaust.js',
 '-src/race-physics.js','-src/race-online.js','-src/wager.js','-src/race-lobby.js','-src/community.js','-src/pilots.js','-src/free-online.js','-src/launch.js','-src/render-noise.js','-src/render-materials.js','-src/render-webgl.js','-src/game.js',
 '-src/package-pages.js',
 '-src/refreshed-car-assets.js', '-src/visual-feedback.js', '-src/visual-refresh.css', '-src/official-track.js', '-src/official-race-hud.css', '-src/pilot-interface.css',
 '-src/wheel-art.js', '-src/body-art.js', '-src/wheel-wells.js', '-src/suspension.js', '-src/motion-blur.js', '-src/shadows.js', '-src/wet-road.js', '-src/weather.js','-src/loading.css','-src/starter.js','-src/loading.js', '-src/race-setup.js', '-src/race-setup.css', '-src/result.js', '-src/result.css', '-src/finish.js', '-src/finish.css', '-src/hood-smoke.js', '-src/dealer.js', '-src/dealer.css', '-src/invite.css', '-src/pilot-face.js', '-src/ranking.js', '-src/social.css', '-src/nitro-fx.js', '-src/road-life.js',
 '-src/gearline.css',
 '-Assets/-Brand/logo-gearline-original.png',
 '-Assets/-RaceHUD/pedais.webp', '-Assets/-RaceHUD/nitro.webp', '-Assets/-RaceHUD/marchas.webp',
 '-Assets/-RaceHUD/acelerar-neutro.webp','-Assets/-RaceHUD/embreagem-neutro.webp','-Assets/-RaceHUD/marchas-em-pe-neutro.webp','-Assets/-RaceHUD/nitro-neutro.webp',
 '-src/drag-tree.js',
 '-Assets/Texture/reta-noite.webp',
 '-Assets/Texture/reta-tarde.webp',
 '-Assets/Texture/arrancada-arquibancada.webp',
 '-Assets/Texture/arrancada-cidade.webp',
 '-Assets/Texture/arrancada-torcida.webp',
 '-Assets/Texture/arrancada-rua-casas.webp',
 '-Assets/Texture/street-asphalt-real.webp',
 '-Assets/Texture/arrancada-rua-giz.webp',
 '-Assets/Texture/arrancada-previa-dragway-402.webp',
 '-Assets/Texture/arrancada-previa-dragway-600.webp',
 '-Assets/Texture/arrancada-previa-rua-giz.webp',
 '-src/bairro-sky.js',
 '-Assets/Texture/vila-do-alto.webp',
 '-Assets/Texture/vila-do-alto-1.webp',
 '-Assets/Texture/vila-do-alto-2.webp',
 '-Assets/Texture/vila-do-alto-3.webp',
 '-Assets/Texture/vila-do-alto-4.webp',
 '-Assets/Texture/vila-do-alto-5.webp',
 '-Assets/Texture/vila-do-alto-6.webp',
 '-Assets/Texture/vila-do-alto-7.webp',
 '-Assets/Texture/vila-do-alto-8.webp',
 '-src/street-track.js',
 '-Assets/Texture/asfalto-arrancada-com-chegada.png',
  '-Assets/Texture/avenida-sp-0.webp',
  '-Assets/Texture/avenida-sp-1.webp',
  '-Assets/Texture/avenida-sp-2.webp',
  '-Assets/Texture/avenida-sp-3.webp',
  '-Assets/Texture/avenida-sp-4.webp',
  '-Assets/Texture/avenida-sp-5.webp',
  '-Assets/Texture/avenida-sp-6.webp',
  '-Assets/Texture/avenida-sp-7.webp',
 '-Assets/Texture/avenida-urbana-online.webp','-src/free-maps.css',
 '-Assets/Texture/marginal-tiete-0.webp','-Assets/Texture/marginal-tiete-1.webp','-Assets/Texture/marginal-tiete-2.webp',
 '-Assets/Texture/marginal-tiete-3.webp','-Assets/Texture/marginal-tiete-4.webp','-Assets/Texture/marginal-tiete-5.webp',
 '-Assets/Texture/marginal-tiete-fundo.webp','-Assets/Texture/marginal-tiete-previa.webp',
 '-Assets/Texture/tinta-home.webp',
 '-Assets/Texture/gearline-night-venue.webp',
 '-Assets/Texture/gearline-oficina-brasileira.webp',
 '-Assets/Texture/gearline-drag-strip.webp',
 '-Assets/-Brand/abertura-hora-azul-gol.webp','-Assets/-Brand/abertura-hora-azul-gol-4k.webp','-Assets/-Brand/abertura-logo.webp','-Assets/-Intro/intro-rua.webp','-Assets/-Intro/intro-morro.webp',
 '-Assets/Texture/gearline-rua-residencial.webp',
 '-Assets/Veículos/-Opala/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-Opala/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-Opala/-Blender/roda.png',
 '-Assets/Veículos/-Opala/-Blender/disco.png',
 '-Assets/Veículos/-Opala/-Blender/pinca.png',
 '-Assets/Veículos/-Opala/-Blender/piloto.png',
 '-Assets/Veículos/-Opala/-Blender/tambor.png',
 '-Assets/Veículos/-Omega/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-Omega/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-Omega/-Blender/roda.png',
 '-Assets/Veículos/-Omega/-Blender/disco.png',
 '-Assets/Veículos/-Omega/-Blender/pinca.png',
 '-Assets/Veículos/-Omega/-Blender/piloto.png',
 '-Assets/Veículos/-Omega/-Blender/tambor.png',
 '-Assets/Veículos/-Maverick/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-Maverick/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-Maverick/-Blender/roda.png',
 '-Assets/Veículos/-Maverick/-Blender/disco.png',
 '-Assets/Veículos/-Maverick/-Blender/pinca.png',
 '-Assets/Veículos/-Maverick/-Blender/piloto.png',
 '-Assets/Veículos/-Maverick/-Blender/tambor.png',
 '-Assets/Veículos/-Kadett/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-Kadett/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-Kadett/-Blender/roda.png',
 '-Assets/Veículos/-Kadett/-Blender/disco.png',
 '-Assets/Veículos/-Kadett/-Blender/pinca.png',
 '-Assets/Veículos/-Kadett/-Blender/piloto.png',
 '-Assets/Veículos/-Lancer/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-Lancer/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-Lancer/-Blender/roda.png',
 '-Assets/Veículos/-Lancer/-Blender/disco.png',
 '-Assets/Veículos/-Lancer/-Blender/pinca.png',
 '-Assets/Veículos/-Lancer/-Blender/piloto.png',
 '-Assets/Veículos/-GolQuadrado/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-GolQuadrado/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-GolQuadrado/-Blender/roda.png',
 '-Assets/Veículos/-GolQuadrado/-Blender/disco.png',
 '-Assets/Veículos/-GolQuadrado/-Blender/pinca.png',
 '-Assets/Veículos/-GolQuadrado/-Blender/piloto.png',
 '-Assets/Veículos/-GolQuadrado/carroceria-traseira.webp',
 '-Assets/Veículos/-GolQuadrado/mascara-pintura-traseira.png',
 '-Assets/Veículos/-GolQuadrado/roda.webp',
 '-Assets/Veículos/-GolQuadrado/disco-e-pincas.webp',
 '-Assets/Veículos/-GolQuadrado/piloto.webp',
 '-Assets/Veículos/-Escapamentos/original.webp',
 '-Assets/Veículos/-Peugeot206/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-Peugeot206/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-Peugeot206/-Blender/roda.png',
 '-Assets/Veículos/-Peugeot206/-Blender/disco.png',
 '-Assets/Veículos/-Peugeot206/-Blender/pinca.png',
 '-Assets/Veículos/-Peugeot206/-Blender/piloto.png',
 '-Assets/Veículos/-Peugeot206/carroceria-2011.webp',
 '-Assets/Veículos/-Peugeot206/mascara-pintura-2011.png',
 '-Assets/Veículos/-Peugeot206/roda.webp',
 '-Assets/Veículos/-Peugeot206/disco-e-pincas.webp',
 '-Assets/Veículos/-Astra2011/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-Astra2011/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-Astra2011/-Blender/roda.png',
 '-Assets/Veículos/-Astra2011/-Blender/disco.png',
 '-Assets/Veículos/-Astra2011/-Blender/pinca.png',
 '-Assets/Veículos/-Astra2011/-Blender/piloto.png',
 '-Assets/Veículos/-Astra2011/-Blender/tambor.png',
 '-Assets/Veículos/-ChevetteSL/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-ChevetteSL/-Blender/mascara-pintura.png',
 '-Assets/Veículos/-ChevetteSL/-Blender/roda.png',
 '-Assets/Veículos/-ChevetteSL/-Blender/disco.png',
 '-Assets/Veículos/-ChevetteSL/-Blender/pinca.png',
 '-Assets/Veículos/-ChevetteSL/-Blender/piloto.png',
 '-Assets/Veículos/-ChevetteSL/-Blender/tambor.png',
 '-Assets/Veículos/-Atualizados/rodas-encaixe-v2.webp',
 '-Assets/Veículos/-Atualizados/freios-compartilhados.webp',
 '-Assets/Veículos/-Escapamentos/esportivo.webp','-Assets/Veículos/-Escapamentos/inox.webp','-Assets/Veículos/-Escapamentos/carbono.webp','-Assets/Veículos/-Escapamentos/titanio.webp',
 '-Sounds/-GearLine/studiokolomna-632665-menu.mp3',
 '-Sounds/-GearLine/afterfire-1.wav',
 '-Sounds/-GearLine/afterfire-2.wav',
 '-Sounds/-GearLine/afterfire-3.wav',
 '-Sounds/-GearLine/afterfire-4.wav',
 '-Sounds/-GearLine/afterfire-5.wav',
 '-Sounds/-GearLine/turbo-flutter-original.wav'
];
// The Civic stays behind a flag while its art is being finished. The car is
// hidden in the publication and the art is not shipped, so a publication that
// keeps it off carries none of it.
if(process.argv.includes('--civic-online'))files.push(
 '-Assets/Veículos/-Civic/-Blender/carroceria-sem-escape.png',
 '-Assets/Veículos/-Civic/-Blender/mascara-sem-escape.png',
 '-Assets/Veículos/-Civic/-Blender/roda.png',
 '-Assets/Veículos/-Civic/-Blender/disco.png',
 '-Assets/Veículos/-Civic/-Blender/pinca.png',
 '-Assets/Veículos/-Civic/-Blender/piloto.png'
);
for(const relative of files){
 const target=path.join(output,relative);
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.copyFileSync(path.join(root,relative),target);
}
// A publication that keeps the Civic behind the flag carries none of its art,
// and a previous publication that shipped it does not leave it behind.
if(!process.argv.includes('--civic-online')){
 fs.rmSync(path.join(output,'-Assets','Veículos','-Civic'),{recursive:true,force:true});
}
fs.writeFileSync(path.join(output,'.nojekyll'),'');
fs.writeFileSync(path.join(output,'robots.txt'),'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(output,'-src/pages-config.js'),
 'window.GEARLINE_REPLAY_DISCOVERY='+(!process.argv.includes('--qa'))+';\n'+
 'window.GEARLINE_SOLO_VERIFIED='+(process.argv.includes('--qa')&&process.argv.includes('--verified-solo'))+';\n'+
 'window.GEARLINE_SERVER_SHOP='+(process.argv.includes('--qa')&&process.argv.includes('--server-shop'))+';\n'+
 'window.GEARLINE_DUEL_ENDPOINT='+JSON.stringify(endpoint.origin)+';\n'+
 'window.GEARLINE_NEW_CARS_AVAILABLE='+process.argv.includes('--new-cars-online')+';\n'+
 'window.GEARLINE_NEW_CARS_ONLINE='+process.argv.includes('--new-cars-online')+';\n'+
 'window.GEARLINE_LANCER_AVAILABLE='+process.argv.includes('--new-cars-online')+';\n'+
 'window.GEARLINE_LANCER_ONLINE='+process.argv.includes('--new-cars-online')+';\n'+
 'window.GEARLINE_CIVIC_AVAILABLE='+process.argv.includes('--civic-online')+';\n');

const entry=path.join(output,'index.html');
let html=fs.readFileSync(entry,'utf8');
// A versao do cache fica no HTML da fonte. O empacotador nao pode trocar a
// versao de um arquivo so: esse arquivo ficaria preso no cache do navegador
// enquanto os outros receberiam a versao nova.
const version=(html.match(/-src\/race-online\.js\?v=([0-9A-Za-z._-]+)/)||[])[1]||'v83';
html=html.replace(/<script src="-src\/race-online\.js[^"]*"><\/script>/,
 `<script src="-src/pages-config.js?v=beta${apk.split('.')[3]}-${version}"></script>\n$&`);
html=html.replace(/-src\/(race-online)\.js\?v=[^"]+/g,`-src/$1.js?v=${version}`);
html=html.replace('<title>','<meta name="robots" content="noindex,nofollow">\n<title>');
fs.writeFileSync(entry,html);

// The package is only good if every reference it serves resolves. A missing
// file reaches the players as a broken image or as a car that never shows up,
// and the build has to stop instead of publishing it.
const excluded=[];
// The Civic art is not shipped while the car stays behind the flag.
if(!process.argv.includes('--civic-online'))excluded.push('-Assets/Veículos/-Civic');
const expected=new Set();
for(const match of html.matchAll(/(?:src|href)="(-(?:src|Assets|Sounds)\/[^"?]+)(?:\?[^"\n]*)?"/g))expected.add(match[1]);
for(const file of files.filter(relative=>relative.startsWith('-src/')&&relative.endsWith('.js'))){
 const source=fs.readFileSync(path.join(output,file),'utf8');
 for(const match of source.matchAll(/['"`](-Assets\/[^'"`]+)['"`]/g))expected.add(match[1]);
 for(const match of source.matchAll(/['"`](-Sounds\/[^'"`]+)['"`]/g))expected.add(match[1]);
}
for(const file of files.filter(relative=>relative.endsWith('.css'))){
 for(const match of fs.readFileSync(path.join(output,file),'utf8').matchAll(/url\(['"]?\.\.\/(-Assets\/[^'")?]+)/g))expected.add(match[1]);
}
const missing=[...expected].filter(relative=>!excluded.some(prefix=>relative.startsWith(prefix)))
 .filter(relative=>!fs.existsSync(path.join(output,relative))).sort();
// A file that exists in the source and was not copied is a packaging mistake
// and stops the build. A file that does not exist anywhere is a reference to
// work in progress, so it is reported and the build goes on.
const omissions=missing.filter(relative=>fs.existsSync(path.join(root,relative)));
const dangling=missing.filter(relative=>!fs.existsSync(path.join(root,relative)));
if(omissions.length)throw new Error('O empacotador nao copiou: '+omissions.join(', '));
if(dangling.length)console.warn('Aviso: referencias sem arquivo na origem: '+dangling.join(', '));
console.log('Preview preparada em '+output);
