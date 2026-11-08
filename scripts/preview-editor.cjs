// Aperçus du brouillon : données fictives, réseau bloqué, aucun accès HA.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const advanced=process.argv.includes('--advanced');
const releasePreview=process.argv.includes('--release');
(async()=>{
  const browser=await chromium.launch({channel:process.env.OASIS_BROWSER_CHANNEL||'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1180,height:1100},reducedMotion:'reduce'});
    await page.route('**/*',route=>route.abort());
    await page.setContent('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;padding:24px;background:#111820;color:#e6edf4;font:14px system-ui;--card-background-color:#17212b;--primary-text-color:#e6edf4;--secondary-text-color:#b6c4cf;--divider-color:#344553;--primary-color:#46bde8}header{margin-bottom:20px}main{display:grid;grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:24px}oasis-flightradar-card-editor{min-width:0}@media(max-width:650px){body{padding:14px}main{grid-template-columns:minmax(0,1fr)}oasis-flightradar-card{display:none}}h1{font-size:22px}p{line-height:1.5}</style><header><h1>Configuration simplifiée</h1><p>Prototype local · Données fictives · Aucun accès à Home Assistant</p></header><main></main></html>');
    if(releasePreview)await page.evaluate(()=>{document.querySelector('header h1').textContent='Visual editor';document.querySelector('header p').textContent='Synthetic data · French interface example · No Home Assistant connection';});
    await page.addScriptTag({content:fs.readFileSync(path.join(root,'dist/oasis-flightradar-card.js'),'utf8')});
    await page.addScriptTag({content:fs.readFileSync(path.join(root,'tests/fixture.js'),'utf8')});
    await page.waitForFunction(()=>document.querySelector('oasis-flightradar-card')?._rendered);
    await page.evaluate(advanced=>{
      const card=document.querySelector('oasis-flightradar-card'),main=document.querySelector('main');
      const states={...mockHass.states};for(const [id,title]of [['text.demo_airport','Aéroport suivi'],['sensor.demo_departures','Départs de Paris'],['sensor.demo_arrivals','Arrivées à Paris'],['sensor.demo_followed','Vols suivis']])states[id]={...states[id],attributes:{...states[id].attributes,friendly_name:title}};
      mockHass={...mockHass,states};card.hass=mockHass;
      const editor=document.createElement('oasis-flightradar-card-editor');editor.setConfig(advanced?{...mockConfig,local_images:{LFPB:{city:'Paris',url:'/local/photos/paris.jpg'}},airport_timezones:{LFPB:'Europe/Paris'}}:mockConfig);editor.hass=mockHass;main.append(editor,card);
      if(advanced){editor.shadowRoot.querySelector('[data-section=data]').open=false;editor.shadowRoot.querySelector('[data-section=online]').open=true;}
      editor.addEventListener('config-changed',event=>{card.setConfig({...event.detail.config,read_only:true});card.hass=mockHass;});
    },advanced);
    await page.screenshot({path:path.join(root,'..','Rapport',advanced?'editeur-formulaires-desktop.png':'editeur-simplifie-desktop.png'),fullPage:true});
    await page.setViewportSize({width:390,height:900});
    await page.screenshot({path:path.join(root,'..','Rapport',advanced?'editeur-formulaires-mobile.png':'editeur-simplifie-mobile.png'),fullPage:true});
    if(advanced){
      await page.locator('oasis-flightradar-card-editor [data-section=online] summary').click();
      await page.locator('oasis-flightradar-card-editor [data-section=advanced] summary').click();
      await page.screenshot({path:path.join(root,'..','Rapport','editeur-correspondances-mobile.png'),fullPage:true});
    }
    const result=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,calls:mockCalls.length}));
    if(result.overflow||result.calls)throw Error(JSON.stringify(result));
    console.log('Aperçus éditeur enregistrés ; aucun débordement mobile et aucun service appelé.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
