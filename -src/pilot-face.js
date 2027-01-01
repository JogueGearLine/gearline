/* Pilot pictures: the nine drawn portraits, or a picture of the pilot's own.
   Own pictures are cropped here and reach only the pilot and accepted friends. */
const GearLineFace=(()=>{
 const el=id=>document.getElementById(id);
 const safe=/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
 const faces=new Map();
 const size=192,localKey='gearline.photo.';
 let pending=null;
 function paint(node,face){
  if(!node)return;
  const photo=safe.test(face?.photo??'')?face.photo:null,id=face?.portrait??8;
  node.classList.add('pilotFace');
  node.style.backgroundImage=photo?'url("'+photo+'")':'';
  node.style.backgroundSize=photo?'cover':'';
  node.style.backgroundPosition=photo?'center':(id%3*50)+'% '+Math.floor(id/3)*50+'%';
 }
 const stored=id=>{try{return localStorage.getItem(localKey+id)}catch{return null}};
 function remember(id,photo){
  try{photo?localStorage.setItem(localKey+id,photo):localStorage.removeItem(localKey+id)}catch{}
 }
 const own=()=>({portrait:data?.portrait??8,photo:accounts?.id?faces.get(accounts.id)?.photo??stored(accounts.id):null});
 /* Fills the cache for a list of pilots. A server without pictures is not an error. */
 async function load(ids){
  const wanted=ids.filter(id=>id&&!faces.has(id)).slice(0,100);
  if(!wanted.length||typeof accounts?.pilotFaces!=='function')return;
  try{for(const [id,face] of Object.entries(await accounts.pilotFaces(wanted)??{}))faces.set(id,face)}catch{}
 }
 async function refreshOwn(){
  const id=accounts?.id;
  if(!id)return;
  faces.delete(id);await load([id]);
  if(accounts?.id!==id)return;
  if(faces.has(id))remember(id,faces.get(id).photo);
  renderPortrait();
 }
 async function crop(file){
  if(!/^image\//.test(file?.type??''))throw Error('Escolha um arquivo de imagem.');
  if(file.size>25e6)throw Error('Essa imagem é grande demais. Escolha uma de até 25 MB.');
  let bitmap;
  try{bitmap=await createImageBitmap(file)}catch{throw Error('Não consegui abrir essa imagem. Tente JPG, PNG ou WebP.')}
  const side=Math.min(bitmap.width,bitmap.height),canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';ctx.fillStyle='#10161b';ctx.fillRect(0,0,size,size);
  // A little above the centre, where the face usually is in a tall photo.
  ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)*.35,side,side,0,0,size,size);
  bitmap.close?.();
  let image=canvas.toDataURL('image/webp',.84);
  if(!image.startsWith('data:image/webp'))image=canvas.toDataURL('image/jpeg',.86);
  for(let quality=.7;image.length>58000&&quality>.2;quality-=.15)image=canvas.toDataURL('image/jpeg',quality);
  return image;
 }
 const say=text=>{el('portraitStatus').textContent=text};
 function choose(photo){
  pending=photo;
  const preview=el('portraitOwn');
  preview.hidden=!photo;
  preview.setAttribute('aria-pressed',String(!!photo));
  if(photo){paint(preview,{photo});for(const button of el('portraitList').children)button.setAttribute('aria-pressed','false')}
 }
 el('portraitUpload').onclick=()=>el('portraitFile').click();
 el('portraitFile').onchange=async event=>{
  const [file]=event.target.files;
  event.target.value='';
  if(!file)return;
  say('Preparando a foto…');
  try{choose(await crop(file));say('')}catch(error){say(error.message)}
 };
 /* Saves the choice. Returns false when the dialog must stay open. */
 async function apply(portrait){
  const id=accounts?.id,photo=pending,before=own().photo;
  if(!id)return false;
  if(photo!==before){
   say('Salvando…');
   try{await accounts.setPhoto(photo)}
   catch(error){
    // Before the server update the picture still works on this device.
    if(!['PGRST202','42883'].includes(error?.code)){say('Não foi possível salvar a foto. Confira a conexão.');return false}
   }
   if(accounts?.id!==id)return false;
   remember(id,photo);faces.set(id,{portrait,photo});
  }
  say('');return true;
 }
 /* Picture picked while signing up, saved as soon as the account is open. */
 async function adopt(photo){
  const id=accounts?.id;
  if(!id||!safe.test(photo??''))return false;
  const show=value=>{remember(id,value);faces.set(id,{portrait:data?.portrait??8,photo:value});renderPortrait()};
  show(photo);
  try{await accounts.setPhoto(photo);return true}
  catch{if(accounts?.id===id)show(null);return false}
 }
 return {paint,crop,adopt,load,own,refreshOwn,apply,
  of:id=>id===accounts?.id?own():faces.get(id)??null,
  open(){say('');choose(own().photo)},
  // A drawn portrait was picked instead of the picture.
  drop(){choose(null)},
  get picked(){return pending}};
})();
