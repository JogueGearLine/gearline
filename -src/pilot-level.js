/* Pilot levels: 500 XP each. Every five levels bring a new name, and the numeral
   tells the steps inside it, so no two levels below 100 share a name. */
const GearLineLevel=(()=>{
 const names=['Novato','Carteira Provisória','Domingueiro','Manobrista','Pé de Breque','Piloto de Rolê','Rei do Semáforo','Pé de Chumbo',
  'Rebaixado','Mão de Graxa','Cola Pneu','Preparador','Turbinado','Queima Asfalto','Terror da Marginal','Destracionado',
  'Rei dos 402','Dono da Rua','Lenda da Madrugada','Quase Lasanheiro'];
 const numerals=['I','II','III','IV','V'],step=500;
 const of=xp=>1+Math.floor(Math.max(0,Number(xp)||0)/step);
 function title(level){
  if(level>=200)return 'Lenda do GearLine';
  if(level>=150)return 'Chef das Lasanhas';
  if(level>=100)return 'Lasanheiro';
  const group=Math.floor(level/5);
  return names[group]+' '+numerals[group?level%5:level-1];
 }
 return {of,title,step,text:level=>'Nível '+level+' · '+title(level),into:xp=>Math.max(0,Number(xp)||0)%step};
})();
if(typeof module==='object'&&module.exports)module.exports=GearLineLevel;
