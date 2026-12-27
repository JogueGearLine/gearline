// No persistent game cache. Leave requests for assets, authentication and duels untouched.
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.mode!=='navigate'||request.method!=='GET')return;
 const url=new URL(request.url);
 const scope=new URL(self.registration.scope);
 if(url.origin!==scope.origin||![scope.pathname,scope.pathname+'index.html'].includes(url.pathname))return;
 event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>new Response(
  '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GearLine</title><body style="background:#080d12;color:white;font:16px system-ui;text-align:center;padding:20vh 16px"><h1 style="color:#c5f36b">GEARLINE</h1><p>Conecte-se à internet para jogar.</p><button style="font:inherit;padding:12px 20px" onclick="location.reload()">Tentar de novo</button></body></html>',
  {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
 )));
});
