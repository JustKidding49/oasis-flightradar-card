// Mesure reproductible hors ligne : 50 vols fictifs par tableau, aucun service HA.
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const page=await browser.newPage({viewport:{width:1200,height:1000}});
    await page.route('**/*',route=>route.abort());
    await page.setContent('<body style="margin:20px"></body>');
    await page.addScriptTag({content:fs.readFileSync(path.join(root,'dist/oasis-flightradar-card.js'),'utf8')});
    await page.addScriptTag({content:fs.readFileSync(path.join(root,'tests/fixture.js'),'utf8')});
    await page.waitForFunction(()=>document.querySelector('oasis-flightradar-card')?._rendered);
    const result=await page.evaluate(()=>{
      const flights=Array.from({length:50},(_,i)=>({time_scheduled_departure:1791025200+i*600,time_scheduled_arrival:1791025200+i*600,airport_city:'SAINT PETERSBURG',flight_number:'AB1234',status_text:'ESTIMATED DEPARTURE 17:45'}));
      const states={...mockHass.states};for(const id of ['sensor.demo_departures','sensor.demo_arrivals'])states[id]={state:'50',attributes:{flights}};
      mockHass={...mockHass,states};const begin=performance.now(),card=mountCard({visible_rows:3,table_animations:false});
      const mountMs=performance.now()-begin;
      const samples=[];for(let i=0;i<10;i++){
        const state={state:'50',attributes:{flights:flights.map(f=>({...f,status_text:'ESTIMATED DEPARTURE 17:'+String(40+i)}))}};
        const start=performance.now();card.hass={...mockHass,states:{...states,'sensor.demo_departures':state,'sensor.demo_arrivals':state}};samples.push(performance.now()-start);
      }
      const boards=card.shadowRoot.querySelector('.boards');
      return {flightsPerBoard:50,visibleRows:3,boardNodes:boards.querySelectorAll('*').length,flaps:boards.querySelectorAll('.flap').length,mountMs,medianUpdateMs:samples.sort((a,b)=>a-b)[5],calls:mockCalls.length};
    });
    console.log(JSON.stringify(result));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
