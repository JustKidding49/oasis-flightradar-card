const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  const page=await browser.newPage({viewport:{width:1200,height:1000}});
  await page.route('**/*',route=>route.abort());
  await page.setContent('<!doctype html><body style="margin:20px;background:#1a1a17"></body>');
  await page.addScriptTag({content:fs.readFileSync(path.join(root,'dist/oasis-flightradar-card.js'),'utf8')});
  await page.addScriptTag({content:fs.readFileSync(path.join(root,'tests/fixture.js'),'utf8')});
  await page.waitForFunction(()=>document.querySelector('oasis-flightradar-card')?._rendered);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const flights=Array.from({length:30},(_,i)=>({time_scheduled_departure:1791025200+i*600,time_scheduled_arrival:1791028800+i*600,airport_city:'SAINT PETERSBURG',flight_number:'AB1234',status_text:'ESTIMATED DEPARTURE 17:45'}));mockHass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'30',attributes:{flights}},'sensor.demo_arrivals':{state:'30',attributes:{flights}}}};c.hass=mockHass;});
  await page.setViewportSize({width:390,height:1000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.locator('oasis-flightradar-card .boards').screenshot({path:path.join(root,'..','Rapport','tableaux-mobile-scroll.png')});
  await browser.close();
})();
