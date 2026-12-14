// Render the playlist away from the gameplay thread.
importScripts('sound-design.js?v=20261213-synthpop');
self.onmessage=({data:name})=>{
 const channels=GearLineSoundDesign.music(name);
 self.postMessage({name,channels},channels.map(channel=>channel.buffer));
};
