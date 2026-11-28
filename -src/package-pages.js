'use strict';

// Builds a minimal public copy without publishing the original asset library.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const release=process.argv.includes('--release');
const output=path.join(root,release?'-LancamentoV83':'-PublicacaoV83');
const endpoint=new URL(process.argv[2]);
if(endpoint.protocol!=='https:'||endpoint.pathname!=='/'||endpoint.search||endpoint.hash){
 throw new Error('Informe apenas o endereço HTTPS do servidor da corrida.');
}

const files=[
 'index.html', 'favicon.png', 'favicon.ico', '-src/new-vehicles.js', '-src/new-engine-audio.js',
 '-src/login-scene.js', '-src/login-scene.css',
 '-src/accounts.js','-src/exhaust.js','-src/peugeot206.js','-src/music.js',
 '-src/race-physics.js','-src/race-online.js','-src/race-lobby.js','-src/community.js','-src/pilots.js','-src/free-online.js','-src/game.js',
 '-src/gearline.css',
 '-Assets/Texture/arquibancada-v7.png',
 '-Assets/Texture/asfalto-arrancada-com-chegada.png',
 '-Assets/Texture/avenida-urbana-online.webp',
 '-Assets/Texture/tinta-home.webp',
 '-Sounds/Carro/Turbo/Turbo(3).wav'
];
for(const relative of files){
 const target=path.join(output,relative);
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.copyFileSync(path.join(root,relative),target);
}
fs.writeFileSync(path.join(output,'.nojekyll'),'');
fs.writeFileSync(path.join(output,'robots.txt'),'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(output,'-src/pages-config.js'),
 'window.GEARLINE_DUEL_ENDPOINT='+JSON.stringify(endpoint.origin)+';\n'+
 'window.GEARLINE_NEW_CARS_AVAILABLE='+process.argv.includes('--new-cars-online')+';\n'+
 'window.GEARLINE_NEW_CARS_ONLINE='+process.argv.includes('--new-cars-online')+';\n'+
 'window.GEARLINE_LANCER_AVAILABLE='+process.argv.includes('--new-cars-online')+';\n'+
 'window.GEARLINE_LANCER_ONLINE='+process.argv.includes('--new-cars-online')+';\n');

const entry=path.join(output,'index.html');
let html=fs.readFileSync(entry,'utf8');
html=html.replace(/<script src="-src\/race-online\.js[^"]*"><\/script>/,
 `<script src="-src/pages-config.js?v=v8.3-release"></script>\n$&`);
html=html.replace(/-src\/(race-online|music)\.js\?v=[^"]+/g,`-src/$1.js?v=v8.3-release`);
html=html.replace('<title>','<meta name="robots" content="noindex,nofollow">\n<title>');
fs.writeFileSync(entry,html);
console.log('Preview preparada em '+output);
