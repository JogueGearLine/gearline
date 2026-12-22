// The packaged feature flag controls both availability and network requests.
let civicAssetsRequested=false;
function loadCivicAssets(){
 if(civicAssetsRequested||window.GEARLINE_CIVIC_AVAILABLE!==true)return;
 loadRefreshedLayers('civic');
 civicAssetsRequested=true;
}
