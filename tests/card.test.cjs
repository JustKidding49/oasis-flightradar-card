const {test,before,after,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');

test('Changement aéroport : premier rafraîchissement instantané par tableau, puis animations',async()=>{
  const result=await page.evaluate(()=>{
    const c=mountCard();c.shadowRoot.querySelector('.boards').scrollIntoView();
    const rows=city=>[{airport_city:city,flight_number:'AA1234',status_text:'OK'}];
    const state=city=>({state:'1',attributes:{flights:rows(city)}});
    let states={...mockHass.states,'sensor.demo_departures':state('A'),'sensor.demo_arrivals':state('A')};
    c.hass={...mockHass,states};
    const snapshot=()=>[...c._boardViews.values()].map(v=>({queue:v.engine.queue.length,city:[...v.engine.body.querySelectorAll('td:nth-child(2) .flap')].map(n=>n.dataset.char).join('')}));
    states={...states,'text.demo_airport':{state:'LHBP',attributes:{}}};c.hass={...mockHass,states};
    states={...states,'sensor.demo_departures':state('D')};c.hass={...mockHass,states};const departure=snapshot();
    states={...states,'sensor.demo_arrivals':{state:'unavailable',attributes:{}}};c.hass={...mockHass,states};
    states={...states,'sensor.demo_arrivals':state('D')};c.hass={...mockHass,states};const arrival=snapshot();
    states={...states,'sensor.demo_departures':state('G'),'sensor.demo_arrivals':state('G')};c.hass={...mockHass,states};const normal=snapshot();
    states={...states,'text.demo_airport':{state:'EGLL',attributes:{}},'sensor.demo_departures':state('Z'),'sensor.demo_arrivals':state('Z')};c.hass={...mockHass,states};const simultaneous=snapshot();
    c.remove();return {departure,arrival,normal,simultaneous,calls:mockCalls.length};
  });
  assert.deepEqual(result.departure,[{queue:0,city:'D'},{queue:0,city:'A'}]);
  assert.deepEqual(result.arrival,[{queue:0,city:'D'},{queue:0,city:'D'}]);
  assert.ok(result.normal.every(b=>b.queue===1&&b.city==='D'));
  assert.deepEqual(result.simultaneous,[{queue:0,city:'Z'},{queue:0,city:'Z'}]);
  assert.equal(result.calls,0);
});
let browser,page;

test('Catalogue hongrois : recherche Bécs, Ausztria, noms originaux et codes',async()=>{
  const result=await page.evaluate(()=>{
    const c=mountCard();c.hass={...mockHass,locale:{language:'hu-HU'}};
    const s=c._selector,before=JSON.stringify(s._airports);s._open();
    const searches={};for(const query of ['Bécs','becs','Ausztria','Vienna','Vienne','Austria','Autriche','LOWW','VIE']){
      s._search.value=query;s._renderResults();searches[query]=[...s.shadowRoot.querySelectorAll('.airport')].map(b=>({code:b.dataset.code,text:b.textContent,label:b.getAttribute('aria-label')}));
    }
    s._select('LOWW');const selection=s.shadowRoot.querySelector('.selection').textContent;
    s._search.value='Budapest';s._renderResults();const draft=s._draft;
    c.hass={...mockHass,locale:{language:'de'}};
    const afterSwitch={search:s._search.value,draft:s._draft,text:s.shadowRoot.querySelector('.selection').textContent};
    const unchanged=JSON.stringify(s._airports)===before,calls=mockCalls.length,disabled=s._apply.disabled;c.remove();
    return {searches,selection,draft,afterSwitch,unchanged,calls,disabled};
  });
  for(const[query,results]of Object.entries(result.searches)){const vienna=results.find(a=>a.code==='LOWW');assert.ok(vienna,query);assert.match(vienna.text,/Bécs/);assert.match(vienna.text,/Ausztria/);assert.match(vienna.label,/Bécs/);}
  assert.match(result.selection,/Bécs.*Ausztria/);assert.match(result.afterSwitch.text,/Wien.*Österreich/);
  assert.equal(result.afterSwitch.search,'Budapest');assert.equal(result.afterSwitch.draft,'LOWW');
  assert.equal(result.unchanged,true);assert.equal(result.calls,0);assert.equal(result.disabled,true);
});
test('Catalogue multilingue : chinois/arabe, repli et textes personnalisés sûrs',async()=>{
  const result=await page.evaluate(()=>{
    const c=mountCard();const s=c._selector,results=[];
    for(const[language,query]of [['zh','罗马'],['ar','فيينا'],['hu','Olaszország']]){
      c.hass={...mockHass,locale:{language}};s._open();s._search.value=query;s._renderResults();results.push({language,codes:[...s.shadowRoot.querySelectorAll('.airport')].map(b=>b.dataset.code)});s._close();
    }
    s.setConfig({entity:'text.demo_airport',read_only:true,airports:[{code:'ZZZZ',name:'Original',city:'Original',country:'France',city_names:{en:'<img src=x onerror=alert(1)>',hu:'Magyar'}}]});
    s.hass={...mockHass,locale:{language:'de'}};s._open();const text=s.shadowRoot.querySelector('.results').textContent,images=s.shadowRoot.querySelector('.results').querySelectorAll('img').length;
    const calls=mockCalls.length;c.remove();return {results,text,images,calls};
  });
  assert.ok(result.results[0].codes.includes('LIRF'));assert.ok(result.results[1].codes.includes('LOWW'));assert.ok(result.results[2].codes.includes('LIRF'));
  assert.match(result.text,/<img src=x/);assert.equal(result.images,0);assert.equal(result.calls,0);
});

test('Langue HA : changement à chaud, enfants, confirmation et éditeur sans service',async()=>{
  const result=await page.evaluate(()=>{
    const c=mountCard({read_only:false});c.hass={...mockHass,locale:{language:'en-GB'},language:'fr'};
    c._selector._open();c._selector._select('LHBP');c._selector._search.value='Budapest';c._selector._renderResults();
    c._openAction('add');c._input.value='OA123';
    const editor=document.createElement('oasis-flightradar-card-editor');editor.hass=c._hass;editor.setConfig({...mockConfig,table_animations:false,airport_timezones:{LFPB:'Europe/Paris'}});document.body.append(editor);
    let events=0;editor.addEventListener('config-changed',()=>events++);
    const initial={button:c.shadowRoot.querySelector('[data-action=add]').textContent,heading:c.shadowRoot.querySelector('h3').textContent,clock:c._localClock.shadowRoot.querySelector('.title').textContent,banner:c._banner.shadowRoot.querySelector('.status').textContent,selector:c._selector.shadowRoot.querySelector('h2').textContent,editor:editor.shadowRoot.textContent};
    c.hass={...mockHass,locale:{language:'hu'}};editor.hass=c._hass;
    const changed={heading:c.shadowRoot.querySelector('h3').textContent,dialog:c.shadowRoot.querySelector('#flight-dialog-title').textContent,input:c._input.value,draft:c._selector._draft,search:c._selector._search.value,open:c._dialog.open,editor:editor.shadowRoot.textContent,banner:c._banner.shadowRoot.querySelector('.status').textContent,events,animations:editor._config.table_animations,zone:editor._config.airport_timezones.LFPB,calls:mockCalls.length};
    c.remove();return {initial,changed};
  });
  assert.equal(result.initial.button,'✈ Add a flight');assert.equal(result.initial.heading,'DEPARTURES');
  assert.match(result.initial.clock,/LOCAL TIME/);assert.equal(result.initial.banner,'Photo not configured');
  assert.equal(result.initial.selector,'Choose an airport');assert.match(result.initial.editor,/Departures sensor/);
  assert.equal(result.changed.heading,'INDULÁSOK / DEPARTURES');assert.equal(result.changed.dialog,'Járat hozzáadása');
  assert.equal(result.changed.input,'OA123');assert.equal(result.changed.draft,'LHBP');assert.equal(result.changed.search,'Budapest');assert.equal(result.changed.open,true);
  assert.match(result.changed.editor,/Indulási érzékelő/);assert.equal(result.changed.banner,'Nincs beállított fotó');
  assert.equal(result.changed.events,0);assert.equal(result.changed.calls,0);assert.equal(result.changed.animations,false);assert.equal(result.changed.zone,'Europe/Paris');
});

test('Treize langues, données inchangées, écriture RTL et codes/horloges LTR',async()=>{
  const result=await page.evaluate(()=>{
    const c=mountCard();const rows=[];
    for(const language of ['fr','en','de','es','it','hu','pt-BR','id','zh-Hans','hi','bn','ar','ur']){
      c.hass={...mockHass,locale:{language}};
      rows.push({language:c.lang,dir:c.dir,title:c.shadowRoot.querySelector('h3').textContent,time:c._localClock._value,boards:getComputedStyle(c.shadowRoot.querySelector('.boards')).direction,clocks:getComputedStyle(c.shadowRoot.querySelector('.clocks')).direction,flight:c.shadowRoot.querySelector('.flight strong').textContent});
    }
    c.hass={...mockHass,locale:{language:'xx'}};const fallback=c.shadowRoot.querySelector('[data-action=add]').textContent;
    c.remove();return {rows,fallback,calls:mockCalls.length};
  });
  assert.equal(new Set(result.rows.map(r=>r.title)).size,13);
  for(const row of result.rows){assert.equal(row.dir,['ar','ur'].includes(row.language)?'rtl':'ltr');assert.match(row.time,/^[0-9]{6}$/);assert.equal(row.boards,'ltr');assert.equal(row.clocks,'ltr');assert.equal(row.flight,'OA101');}
  assert.equal(result.fallback,'✈ Add a flight');assert.equal(result.calls,0);
});
test('Option animations : valeur par défaut, arrêt immédiat et réactivation des deux tableaux',async()=>{
  const result=await page.evaluate(()=>{
    const c=mountCard();c.shadowRoot.querySelector('.boards').scrollIntoView();
    const engines=[...c._boardViews.values()].map(v=>v.engine);
    const defaults=engines.map(e=>e.animate);
    const refresh=city=>{mockHass.states={...mockHass.states};for(const kind of ['departures','arrivals'])mockHass.states['sensor.demo_'+kind]={state:'1',attributes:{flights:[{airport_city:city,flight_number:'AA1234',status_text:'OK'}]}};c.hass=mockHass;};
    const snapshot=()=>engines.map(e=>({animate:e.animate,queue:e.queue.length,city:[...e.body.querySelectorAll('td:nth-child(2) .flap')].map(n=>n.dataset.char).join('').trim()}));
    refresh('A');refresh('Z');const queued=engines.map(e=>e.queue.length);
    c.setConfig({...mockConfig,table_animations:false});const stopped=snapshot();
    refresh('D');const immediate=snapshot();
    c.setConfig({...mockConfig,table_animations:true});refresh('G');const resumed=snapshot();
    let invalid=false;try{c.setConfig({...mockConfig,table_animations:'false'});}catch(_){invalid=true;}
    c.remove();return {defaults,queued,stopped,immediate,resumed,invalid,calls:mockCalls.length};
  });
  assert.deepEqual(result.defaults,[true,true]);assert.deepEqual(result.queued,[1,1]);
  assert.deepEqual(result.stopped,[{animate:false,queue:0,city:'Z'},{animate:false,queue:0,city:'Z'}]);
  assert.deepEqual(result.immediate,[{animate:false,queue:0,city:'D'},{animate:false,queue:0,city:'D'}]);
  assert.deepEqual(result.resumed,[{animate:true,queue:1,city:'D'},{animate:true,queue:1,city:'D'}]);
  assert.equal(result.invalid,true);assert.equal(result.calls,0);
});
test('Éditeur : option animations persistée sans modifier les autres réglages',async()=>{
  const result=await page.evaluate(()=>{
    const editor=document.createElement('oasis-flightradar-card-editor');editor.setConfig({...mockConfig,airport_timezones:{LFPB:'Europe/Paris'}});document.body.append(editor);
    let last;editor.addEventListener('config-changed',e=>last=e.detail.config);
    const label=[...editor.shadowRoot.querySelectorAll('label')].find(l=>l.textContent.includes('Departures and Arrivals table animations'));
    const check=label.querySelector('input');const initial=check.checked;
    check.checked=false;check.dispatchEvent(new Event('change'));const disabled=last.table_animations;
    editor.setConfig(last);const persisted=[...editor.shadowRoot.querySelectorAll('label')].find(l=>l.textContent.includes('Departures and Arrivals table animations')).querySelector('input');
    const restored=persisted.checked;persisted.checked=true;persisted.dispatchEvent(new Event('change'));
    return {initial,disabled,restored,enabled:last.table_animations,read_only:last.read_only,zone:last.airport_timezones.LFPB};
  });
  assert.deepEqual(result,{initial:true,disabled:false,restored:false,enabled:true,read_only:true,zone:'Europe/Paris'});
});
before(async()=>{browser=await chromium.launch({headless:true,channel:process.env.OASIS_BROWSER_CHANNEL||'msedge'});});
after(async()=>{await browser?.close();});
beforeEach(async()=>{await page?.close();page=await browser.newPage({viewport:{width:1200,height:1000},timezoneId:'America/New_York'});await page.route('**/*',route=>route.abort());await page.setContent('<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body style="margin:20px;background:#1a1a17"></body></html>');await page.addScriptTag({content:fs.readFileSync(path.join(root,'dist/oasis-flightradar-card.js'),'utf8')});await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,'fixture.js'),'utf8')});await page.waitForFunction(()=>document.querySelector('oasis-flightradar-card')?._rendered);await page.evaluate(()=>{for(const view of document.querySelector('oasis-flightradar-card')._boardViews.values()){view.engine.animate=true;view.engine.rotate=true;const update=view.engine.update.bind(view.engine);view.engine.update=(values,message)=>update(values,message);}});});
test('Carte autonome : catalogue, fuseaux, tables et suivi',async()=>{
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');return {airports:c._selector._airports.length,bourget:c._selector._airports.find(a=>a.code==='LFPB').name,local:c._localClock._zone,airport:c._airportClock._zone,rows:c.shadowRoot.querySelectorAll('tbody tr').length,flight:c.shadowRoot.querySelector('.followed').textContent,link:c.shadowRoot.querySelector('.followed a').href,calls:mockCalls.length};});
  assert.equal(result.airports,1154);assert.equal(result.bourget,'Paris Le Bourget');assert.equal(result.local,'America/New_York');assert.equal(result.airport,'Europe/Paris');assert.equal(result.rows,60);assert.match(result.flight,/OA101/);assert.match(result.link,/abcd1234/);assert.equal(result.calls,0);
});

test('Sydney Ouest : recherches OACI/IATA/noms localisés et fuseau embarqué sans service',async()=>{
  const result=await page.evaluate(()=>{
    const c=mountCard(),s=c._selector,searches={};s._open();
    for(const [language,query] of [['fr','YSWS'],['en','WSI'],['fr','Sydney Ouest'],['en','Western Sydney'],['es','Sídney'],['zh','悉尼'],['hu','Sydney']]){
      c.hass={...mockHass,locale:{language}};s._search.value=query;s._renderResults();
      searches[language+':'+query]=[...s.shadowRoot.querySelectorAll('.airport')].map(b=>b.dataset.code);
    }
    s._select('YSWS');const disabled=s._apply.disabled;
    const hass={...mockHass,states:{...mockHass.states,'text.demo_airport':{state:'YSWS',attributes:{}}}};
    c.hass=hass;const zone=c._airportClock._zone;
    const time=month=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'}).format(new Date('2026-'+month+'-15T00:00:00Z'));
    const airport=s._airports.find(a=>a.code==='YSWS');
    const result={searches,disabled,zone,january:time('01'),july:time('07'),iata:airport.iata,existing:s._airports.some(a=>a.code==='YSSY'&&a.iata==='SYD'),count:s._airports.filter(a=>a.code==='YSWS').length,calls:mockCalls.length};c.remove();return result;
  });
  for(const [query,codes]of Object.entries(result.searches))assert.ok(codes.includes('YSWS'),query);
  assert.equal(result.disabled,true);assert.equal(result.zone,'Australia/Sydney');assert.equal(result.january,'11');assert.equal(result.july,'10');
  assert.equal(result.iata,'WSI');assert.equal(result.existing,true);assert.equal(result.count,1);assert.equal(result.calls,0);
});
test('Bannière YSWS : photo de Sydney sans lien aéroport, crédits et licence conservés',async()=>{
  const requests=[];
  await page.route('https://www.wikidata.org/w/api.php?*',async route=>{requests.push(route.request().url());await route.fulfill({json:{entities:{Q3130:{labels:{fr:{value:'Sydney'}},claims:{P18:[{rank:'deprecated',mainsnak:{datavalue:{value:'Old.jpg'}}},{rank:'normal',mainsnak:{datavalue:{value:'Sydney.jpg'}}}]}}}}});});
  await page.route('https://commons.wikimedia.org/w/api.php?*',async route=>{requests.push(route.request().url());await route.fulfill({json:{query:{pages:{1:{imageinfo:[{mime:'image/jpeg',thumburl:'https://upload.wikimedia.org/sydney.jpg',descriptionurl:'https://commons.wikimedia.org/wiki/File:Sydney.jpg',extmetadata:{Artist:{value:'<b>Auteur Sydney</b>'},LicenseShortName:{value:'CC BY-SA 4.0'}}}]}}}}});});
  const result=await page.evaluate(async()=>{const c=document.querySelector('oasis-flightradar-card');const data=await c._banner.lookup('YSWS',new AbortController().signal);return {data,calls:mockCalls.length};});
  assert.equal(requests.length,2);assert.equal(new URL(requests[0]).searchParams.get('ids'),'Q3130');assert.equal(new URL(requests[1]).searchParams.get('titles'),'File:Sydney.jpg');
  assert.deepEqual(result.data,{city:'Sydney',url:'https://upload.wikimedia.org/sydney.jpg',page:'https://commons.wikimedia.org/wiki/File:Sydney.jpg',artist:'Auteur Sydney',license:'CC BY-SA 4.0'});assert.equal(result.calls,0);
});

test('Bannière YSWS : rejet des photos sans licence et des sources externes non autorisées',async()=>{
  const result=await page.evaluate(async()=>{
    const b=document.querySelector('oasis-flightradar-card')._banner,errors=[];
    for(const mode of ['license','host','missing']){
      b.json=async url=>url.includes('www.wikidata.org')?{entities:{Q3130:{labels:{en:{value:'Sydney'}},claims:{P18:mode==='missing'?[]:[{mainsnak:{datavalue:{value:'Sydney.jpg'}}}]}}}}:{query:{pages:{1:{imageinfo:[{mime:'image/jpeg',url:mode==='host'?'https://untrusted.invalid/photo.jpg':'https://upload.wikimedia.org/sydney.jpg',descriptionurl:'https://commons.wikimedia.org/wiki/File:Sydney.jpg',extmetadata:{Artist:{value:'Auteur'},LicenseShortName:{value:mode==='license'?'':'CC BY-SA 4.0'}}}]}}}};
      try{await b.lookup('YSWS',new AbortController().signal);}catch(e){errors.push(e.message);}
    }
    return {errors,calls:mockCalls.length};
  });
  assert.deepEqual(result.errors,['Crédit ou licence manquant','Source inattendue','Ville ou photo non référencée']);assert.equal(result.calls,0);
});

test('Bannière YSWS : photo locale prioritaire et recherches désactivées respectées',async()=>{
  const result=await page.evaluate(async()=>{
    const b=document.querySelector('oasis-flightradar-card')._banner;let requests=0;b.json=async()=>{requests++;throw Error('Requête inattendue');};
    b.code='YSWS';b.config={local_images:{YSWS:{city:'Sydney locale',url:'/local/sydney.jpg'}},online_images:false};
    await b.update('YSWS',new AbortController().signal);const local={...b._photoData};
    b.config={online_images:false};await b.update('YSWS',new AbortController().signal);
    return {local,status:b.shadowRoot.querySelector('.status').textContent,requests,calls:mockCalls.length};
  });
  assert.equal(result.local.city,'Sydney locale');assert.equal(result.local.local,true);assert.equal(result.status,'Photo non configurée');assert.equal(result.requests,0);assert.equal(result.calls,0);
});

test('Lecture seule : boutons et validation aéroport bloqués',async()=>{
  const result=await page.evaluate(async()=>{const c=document.querySelector('oasis-flightradar-card');c._openAction('clear');c._selector._open();c._selector._select('LHBP');await c._selector._save();return {disabled:[...c.shadowRoot.querySelectorAll('[data-action]')].every(b=>b.disabled),airport:c._selector._apply.disabled,dialog:c._dialog.open,calls:mockCalls.length};});assert.deepEqual(result,{disabled:true,airport:true,dialog:false,calls:0});
});
test('Recherche par nom/OACI/IATA, choix provisoire sans écriture',async()=>{
  for(const query of ['Le Bourget','LFPB','LBG']){const result=await page.evaluate(query=>{const c=document.querySelector('oasis-flightradar-card');c._selector._open();c._selector._search.value=query;c._selector._renderResults();return c._selector.shadowRoot.querySelector('.results').textContent;},query);assert.match(result,/LFPB/);}
  assert.equal(await page.evaluate(()=>mockCalls.length),0);
});
test('Actions uniquement après confirmation ; services simulés',async()=>{
  const result=await page.evaluate(async()=>{const c=mountCard({read_only:false});c._openAction('add');const before=mockCalls.length;c._input.value='oa123';await c._submitAction();c._openAction('remove');c._input.value='OA123';await c._submitAction();c._openAction('clear');await c._submitAction();c._selector._open();c._selector._select('LHBP');const provisional=mockCalls.length;await c._selector._save();return {before,provisional,calls:mockCalls};});
  assert.equal(result.before,0);assert.equal(result.provisional,3);assert.deepEqual(result.calls,[['text','set_value',{entity_id:'text.demo_add',value:'OA123'}],['text','set_value',{entity_id:'text.demo_remove',value:'OA123'}],['button','press',{entity_id:'button.demo_clear'}],['text','set_value',{entity_id:'text.demo_airport',value:'LHBP'}]]);
});
test('Code invalide, erreur de service et double validation',async()=>{
  const result=await page.evaluate(async()=>{const c=mountCard({read_only:false});c._openAction('add');c._input.value='<script>';await c._submitAction();const invalid=mockCalls.length;c._input.value='OA123';mockHass.callService=async()=>{throw Error('Test hors ligne');};await c._submitAction();const error=c.shadowRoot.querySelector('.feedback').textContent;const remains=c._dialog.open;let resolve;mockHass.callService=(...args)=>{mockCalls.push(args);return new Promise(r=>resolve=r);};const pending=c._submitAction();await c._submitAction();const during=mockCalls.length;resolve();await pending;return {invalid,error,remains,during,busy:c._busy};});assert.equal(result.invalid,0);assert.match(result.error,/Action impossible/);assert.equal(result.remains,true);assert.equal(result.during,1);assert.equal(result.busy,false);
});
test('Rendu mobile, dix lignes et en-têtes fixes',async()=>{
  await page.setViewportSize({width:390,height:900});
  await page.evaluate(()=>document.querySelector('oasis-flightradar-card').shadowRoot.querySelector('.scroll').getBoundingClientRect());
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('oasis-flightradar-card').shadowRoot.querySelector('.scroll')).maxHeight==='370px');
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),r=c.shadowRoot;return {overflow:document.documentElement.scrollWidth>innerWidth,boards:getComputedStyle(r.querySelector('.boards')).gridTemplateColumns.split(' ').length,scroll:r.querySelector('.scroll').clientHeight,max:getComputedStyle(r.querySelector('.scroll')).maxHeight,sticky:getComputedStyle(r.querySelector('th')).position,clock:c._localClock.getBoundingClientRect().width};});assert.equal(result.overflow,false);assert.equal(result.boards,1);assert.equal(result.max,'370px');assert.equal(result.sticky,'sticky');assert.ok(result.clock>100);
  await page.locator('oasis-fr24-internal-selector .launch').click();
  assert.equal(await page.locator('oasis-fr24-internal-selector dialog').evaluate(n=>n.getBoundingClientRect().right<=innerWidth),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('oasis-fr24-internal-selector dialog').evaluate(n=>n.open),false);
});
test('Données manquantes, code inconnu et aucun HTML de capteur exécuté',async()=>{
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const states={...mockHass.states,'text.demo_airport':{state:'ZZZZ',attributes:{}},'sensor.demo_departures':{state:'1',attributes:{flights:[{airport_city:'<img src=x onerror="window.hacked=true">',flight_number:'XSS'}]}},'sensor.demo_arrivals':{state:'unavailable',attributes:{}}};c.hass={...mockHass,states};return {text:c.shadowRoot.querySelector('.boards').textContent,images:c.shadowRoot.querySelectorAll('.boards img').length,zone:c._airportClock._zone,calls:mockCalls.length};});assert.match(result.text,/Données indisponibles/);assert.match(result.text,/<img/);assert.equal(result.images,0);assert.equal(result.zone,null);assert.equal(result.calls,0);
});
test('Validation configuration, deux cartes et nettoyage horloges',async()=>{
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const errors=[];for(const extra of [{airport_entity:'light.test'},{visible_rows:0},{read_only:'false'},{airport_timezones:{LFPB:'Not/AZone'}},{local_images:{LFPB:{url:'javascript:alert(1)'}}}])try{c.setConfig({...mockConfig,...extra});}catch(e){errors.push(e.message);}const other=document.createElement('oasis-flightradar-card');other.setConfig({...mockConfig,airport_timezones:{LFPB:'Asia/Tokyo'}});other.hass=mockHass;document.body.append(other);const independent=[c._airportClock._zone,other._airportClock._zone];const clock=other._airportClock;other.remove();return {errors:errors.length,independent,clean:clock._timers.size,dialog:other._dialog.open};});assert.equal(result.errors,5);assert.deepEqual(result.independent,['Europe/Paris','Asia/Tokyo']);assert.equal(result.clean,0);assert.equal(result.dialog,false);
});
test('Éditeur conserve les options avancées',async()=>{
  const result=await page.evaluate(()=>{const editor=document.createElement('oasis-flightradar-card-editor');editor.setConfig({...mockConfig,airport_timezones:{LFPB:'Europe/Paris'}});document.body.append(editor);let last;editor.addEventListener('config-changed',e=>last=e.detail.config);const check=editor.shadowRoot.querySelector('[data-key=read_only]');check.checked=true;check.dispatchEvent(new Event('change'));return {read_only:last.read_only,zone:last.airport_timezones.LFPB};});assert.deepEqual(result,{read_only:false,zone:'Europe/Paris'});
});

test('Nouvel éditeur : sélecteurs filtrés, diagnostics actualisés et aucun service',async()=>{
  const result=await page.evaluate(()=>{
    const e=document.createElement('oasis-flightradar-card-editor');e.hass=mockHass;e.setConfig(mockConfig);document.body.append(e);
    let events=0;e.addEventListener('config-changed',()=>events++);
    const r=e.shadowRoot,field=r.querySelector('[data-key=departures_entity]'),list=r.querySelector('#list-departures_entity');
    const snapshot={sections:r.querySelectorAll('details').length,open:r.querySelector('details').open,optional:r.querySelector('[data-key=arrivals_entity]').closest('label').textContent,options:[...list.options].map(o=>o.value),initial:r.querySelector('#status-departures_entity').textContent};
    field.focus();field.value='sensor.pending';
    e.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'0',attributes:{flights:[]}}}};
    const empty=r.querySelector('#status-departures_entity').textContent,focus=r.activeElement===field,draft=field.value;
    e.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'unavailable',attributes:{}}}};
    const unavailable=r.querySelector('#status-departures_entity').textContent;
    e.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{}}}};
    const missing=r.querySelector('#status-departures_entity').textContent;
    // Une entité absente est représentée par l'absence de sa clé dans HA.
    const states={...mockHass.states};delete states['sensor.demo_departures'];e.hass={...mockHass,states};
    const absent=r.querySelector('#status-departures_entity').textContent;e.remove();return {snapshot,empty,unavailable,missing,absent,focus,draft,events,calls:mockCalls.length};
  });
  assert.equal(result.snapshot.sections,5);assert.equal(result.snapshot.open,true);assert.match(result.snapshot.optional,/Facultatif/);
  assert.ok(result.snapshot.options.every(id=>id.startsWith('sensor.')));assert.match(result.snapshot.initial,/30/);
  assert.match(result.empty,/: 0$/);assert.match(result.unavailable,/indisponible/);assert.match(result.missing,/absent/);assert.match(result.absent,/introuvable/);
  assert.equal(result.focus,true);assert.equal(result.draft,'sensor.pending');assert.equal(result.events,0);assert.equal(result.calls,0);
});

test('Détection assistée : ambiguïtés, validation explicite et conservation des options',async()=>{
  const result=await page.evaluate(()=>{
    const states={...mockHass.states,'text.fr24_airport_a':{state:'LFPB',attributes:{friendly_name:'Aéroport A'}},'text.fr24_airport_b':{state:'LOWW',attributes:{friendly_name:'Aéroport B'}},'sensor.fr24_departures':{state:'0',attributes:{flights:[]}},'sensor.fr24_arrivals':{state:'0',attributes:{flights:[]}},'sensor.fr24_track':{state:'0',attributes:{flights:[]}},'text.fr24_add':{state:'',attributes:{}},'text.fr24_remove':{state:'',attributes:{}},'button.fr24_clear':{state:'',attributes:{}},'light.fr24_departures':{state:'off',attributes:{}}};
    const e=document.createElement('oasis-flightradar-card-editor');e.hass={...mockHass,states};e.setConfig({type:mockConfig.type,airport_timezones:{LOWW:'Europe/Vienna'},local_images:{LOWW:{url:'/local/vienna.jpg'}},table_animations:false});document.body.append(e);
    const updates=[];e.addEventListener('config-changed',event=>updates.push(event.detail.config));e.shadowRoot.querySelector('[data-action=detect]').click();
    const before=updates.length,airport=e.shadowRoot.querySelector('[data-suggestion=airport_entity]'),ambiguous=airport.value,candidates=[...airport.options].map(o=>o.value),departure=e.shadowRoot.querySelector('[data-suggestion=departures_entity]').value;
    airport.value='text.fr24_airport_b';airport.dispatchEvent(new Event('change'));
    e.hass={...mockHass,states,locale:{language:'hu'}};const draftPreserved=e.shadowRoot.querySelector('[data-suggestion=airport_entity]').value;
    e.shadowRoot.querySelector('[data-action=apply]').click();const config=updates[0];
    e.shadowRoot.querySelector('[data-action=detect]').click();const kept=e.shadowRoot.querySelector('[data-suggestion=airport_entity]').value;
    e.remove();return {before,ambiguous,candidates,departure,draftPreserved,kept,config,events:updates.length,calls:mockCalls.length};
  });
  assert.equal(result.before,0);assert.equal(result.ambiguous,'');assert.deepEqual(result.candidates,['','text.fr24_airport_a','text.fr24_airport_b']);
  assert.equal(result.departure,'sensor.fr24_departures');assert.equal(result.draftPreserved,'text.fr24_airport_b');assert.equal(result.kept,'text.fr24_airport_b');
  assert.equal(result.config.airport_entity,'text.fr24_airport_b');assert.equal(result.config.departures_entity,'sensor.fr24_departures');assert.equal(result.config.table_animations,false);
  assert.deepEqual(result.config.airport_timezones,{LOWW:'Europe/Vienna'});assert.equal(result.config.local_images.LOWW.url,'/local/vienna.jpg');assert.equal(result.config.read_only,undefined);assert.equal(result.events,1);assert.equal(result.calls,0);
});

test('Éditeur : bascule de sécurité, valeurs conservées et saisies invalides bloquées',async()=>{
  const result=await page.evaluate(()=>{
    const e=document.createElement('oasis-flightradar-card-editor');e.hass=mockHass;e.setConfig({...mockConfig,departures_fields:{city:'custom.city'},extra_option:{keep:true}});document.body.append(e);let events=0;e.addEventListener('config-changed',()=>events++);
    const r=e.shadowRoot,check=r.querySelector('[data-key=read_only]'),container=r.querySelector('[data-key=add_entity]').closest('div');
    const hidden=container.hidden;check.checked=true;check.dispatchEvent(new Event('change'));const enabled=e._config.read_only===false&&!container.hidden;
    check.checked=false;check.dispatchEvent(new Event('change'));const preserved=e._config.add_entity;
    const input=r.querySelector('[data-key=departures_entity]');input.value='light.kitchen';input.dispatchEvent(new Event('change'));const invalidEntity=e._config.departures_entity;
    const rows=r.querySelector('[data-key=visible_rows]');rows.value='31';rows.dispatchEvent(new Event('change'));const invalidRows=e._config.visible_rows;
    const attr=r.querySelector('[data-key=flights_attribute]');attr.value='journeys';attr.dispatchEvent(new Event('change'));
    e.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{journeys:[{}]}}}};
    const diagnostic=r.querySelector('#status-departures_entity').textContent,config=e._config;e.remove();return {hidden,enabled,preserved,invalidEntity,invalidRows,config,diagnostic,events,calls:mockCalls.length};
  });
  assert.equal(result.hidden,true);assert.equal(result.enabled,true);assert.equal(result.preserved,'text.demo_add');assert.equal(result.invalidEntity,'sensor.demo_departures');assert.equal(result.invalidRows,undefined);
  assert.deepEqual(result.config.departures_fields,{city:'custom.city'});assert.deepEqual(result.config.extra_option,{keep:true});assert.equal(result.config.read_only,true);assert.match(result.diagnostic,/: 1$/);assert.equal(result.events,3);assert.equal(result.calls,0);
});

test('Éditeur : noms malveillants, langues et accordéons',async()=>{
  const result=await page.evaluate(()=>{
    const e=document.createElement('oasis-flightradar-card-editor');e.hass={...mockHass,states:{...mockHass.states,'sensor.fr24_departures':{state:'0',attributes:{friendly_name:'<img src=x onerror=alert(1)>',flights:[]}}}};e.setConfig(mockConfig);document.body.append(e);
    const r=e.shadowRoot;r.querySelector('[data-section=advanced]').open=true;
    e.hass={...mockHass,locale:{language:'ar'}};const rtl=e.dir,opened=e.shadowRoot.querySelector('[data-section=advanced]').open;
    e.hass={...mockHass,locale:{language:'xx'}};const english=e.shadowRoot.querySelector('summary').textContent;
    const images=e.shadowRoot.querySelectorAll('img').length,events=mockCalls.length;e.remove();return {rtl,opened,english,images,events};
  });assert.equal(result.rtl,'rtl');assert.equal(result.opened,true);assert.equal(result.english,'Data');assert.equal(result.images,0);assert.equal(result.events,0);
});

test('Éditeur mobile : sections utilisables, listes nommées et aucun débordement',async()=>{
  await page.setViewportSize({width:390,height:900});
  await page.evaluate(()=>{const e=document.createElement('oasis-flightradar-card-editor');e.setConfig(mockConfig);e.hass={...mockHass,states:{...mockHass.states,'sensor.named_departures':{state:'0',attributes:{friendly_name:'Départs Budapest',flights:[]}},'button.demo_clear':{state:'unknown',attributes:{}}}};document.querySelector('oasis-flightradar-card').remove();document.body.append(e);});
  const editor=page.locator('oasis-flightradar-card-editor');
  await editor.locator('summary').filter({hasText:'Affichage'}).click();
  await editor.locator('[data-key=visible_rows]').fill('12');await editor.locator('[data-key=visible_rows]').press('Tab');
  await editor.locator('summary').filter({hasText:'Vols suivis'}).click();
  await editor.locator('[data-key=read_only]').check();
  assert.equal(await editor.locator('[data-key=add_entity]').isVisible(),true);
  const result=await page.evaluate(()=>{const e=document.querySelector('oasis-flightradar-card-editor'),r=e.shadowRoot;return {overflow:document.documentElement.scrollWidth>innerWidth,rows:e._config.visible_rows,option:r.querySelector('option[value="sensor.named_departures"]').label,button:r.querySelector('#status-clear_entity').textContent,calls:mockCalls.length};});
  assert.equal(result.overflow,false);assert.equal(result.rows,12);assert.match(result.option,/Départs Budapest/);assert.match(result.button,/disponible/);assert.equal(result.calls,0);
});
test('Photos et fuseaux : validation atomique, métadonnées conservées et configuration source intacte',async()=>{
  const result=await page.evaluate(()=>{
    const source={...mockConfig,local_images:{LFPB:{city:'Paris',url:'/local/paris.jpg',credit:'Auteur',custom:{keep:true}},LOWW:{url:'/local/vienna.jpg'}},airport_timezones:{LFPB:'Europe/Paris',LOWW:'Europe/Vienna'},extra:{keep:true}};
    const before=JSON.stringify(source),e=document.createElement('oasis-flightradar-card-editor');e.setConfig(source);e.hass=mockHass;document.body.append(e);let events=0;e.addEventListener('config-changed',()=>events++);
    const row=e.shadowRoot.querySelector('[data-airport-row]');
    const input=(key,value)=>{const n=row.querySelector(`[data-airport-field=${key}]`);n.value=value;n.dispatchEvent(new Event('input'));};
    input('city','Paris Le Bourget');input('url','https://example.org/paris.jpg');input('zone','America/New_York');
    const draftEvents=events;row.querySelector('[data-airport-action=save]').click();
    const saved=JSON.parse(JSON.stringify(e._config));
    const c=mountCard(saved),zone=c._airportClock._zone;c.remove();
    const clean=JSON.stringify(source)===before;e.remove();return {draftEvents,events,saved,zone,clean,calls:mockCalls.length};
  });
  assert.equal(result.draftEvents,0);assert.equal(result.events,1);assert.equal(result.clean,true);assert.equal(result.zone,'America/New_York');
  assert.deepEqual(result.saved.local_images.LFPB,{city:'Paris Le Bourget',url:'https://example.org/paris.jpg',credit:'Auteur',custom:{keep:true}});
  assert.equal(result.saved.local_images.LOWW.url,'/local/vienna.jpg');assert.equal(result.saved.airport_timezones.LOWW,'Europe/Vienna');assert.deepEqual(result.saved.extra,{keep:true});assert.equal(result.calls,0);
});

test('Photos et fuseaux : doublons, OACI, URL et fuseaux invalides sans événement',async()=>{
  const result=await page.evaluate(()=>{
    const e=document.createElement('oasis-flightradar-card-editor');e.setConfig({...mockConfig,local_images:{LFPB:{url:'/local/p.jpg'}}});e.hass=mockHass;document.body.append(e);let events=0;e.addEventListener('config-changed',()=>events++);
    const before=JSON.stringify(e._config);e.shadowRoot.querySelector('[data-airport-action=add]').click();
    const row=e.shadowRoot.querySelectorAll('[data-airport-row]')[1];
    const fill=(code,url,zone)=>{for(const [key,value]of Object.entries({code,url,zone})){const n=row.querySelector(`[data-airport-field=${key}]`);n.value=value;n.dispatchEvent(new Event('input'));}row.querySelector('[data-airport-action=save]').click();return row.querySelector('[role=status]').textContent;};
    const messages=[fill('LFPB','/local/p.jpg','UTC'),fill('XYZ','/local/p.jpg','UTC'),fill('LOWW','javascript:alert(1)','UTC'),fill('LOWW','//evil.test/p.jpg','UTC'),fill('LOWW','http://evil.test/p.jpg','UTC'),fill('LOWW','https://','UTC'),fill('LOWW','https://user:secret@example.org/p.jpg','UTC'),fill('LOWW','/local/p.jpg','Not/AZone'),fill('LOWW','','')];
    const unchanged=JSON.stringify(e._config)===before,images=e.shadowRoot.querySelectorAll('img').length;e.remove();return {messages,events,unchanged,images,calls:mockCalls.length};
  });
  assert.match(result.messages[0],/existe déjà/);assert.match(result.messages[1],/OACI invalide/);for(const message of result.messages.slice(2,7))assert.match(message,/Photo invalide/);
  assert.match(result.messages[7],/Fuseau horaire invalide/);assert.match(result.messages[8],/Renseignez/);assert.equal(result.events,0);assert.equal(result.unchanged,true);assert.equal(result.images,0);assert.equal(result.calls,0);
});

test('Aéroports personnalisés : ajout, renommage et retrait ciblé sans toucher aux autres entrées',async()=>{
  const result=await page.evaluate(()=>{
    const e=document.createElement('oasis-flightradar-card-editor');e.setConfig({...mockConfig,local_images:{LFPB:{url:'/local/p.jpg',city:'Paris'},LOWW:{url:'/local/v.jpg'}},airport_timezones:{LFPB:'Europe/Paris',LOWW:'Europe/Vienna'}});document.body.append(e);let events=0;e.addEventListener('config-changed',()=>events++);
    let row=e.shadowRoot.querySelector('[data-airport-row]');const code=row.querySelector('[data-airport-field=code]');code.value=' lfbo ';code.dispatchEvent(new Event('input'));row.querySelector('[data-airport-action=save]').click();
    const renamed=JSON.parse(JSON.stringify(e._config));
    e.shadowRoot.querySelector('[data-airport-action=add]').click();row=e.shadowRoot.querySelectorAll('[data-airport-row]')[2];
    for(const [key,value]of Object.entries({code:'KJFK',zone:'UTC'})){const n=row.querySelector(`[data-airport-field=${key}]`);n.value=value;n.dispatchEvent(new Event('input'));}row.querySelector('[data-airport-action=save]').click();
    const added=e._config.airport_timezones.KJFK;
    e.shadowRoot.querySelector('[data-airport-row] [data-airport-action=remove]').click();
    const removed=JSON.parse(JSON.stringify(e._config)),before=events;
    e.shadowRoot.querySelector('[data-airport-action=add]').click();e.shadowRoot.querySelectorAll('[data-airport-row]')[2].querySelector('[data-airport-action=remove]').click();
    const discarded=events===before;e.remove();return {renamed,added,removed,discarded,events,calls:mockCalls.length};
  });
  assert.equal(result.renamed.local_images.LFPB,undefined);assert.equal(result.renamed.airport_timezones.LFPB,undefined);assert.equal(result.renamed.local_images.LFBO.city,'Paris');assert.equal(result.renamed.airport_timezones.LFBO,'Europe/Paris');
  assert.equal(result.added,'UTC');assert.equal(result.removed.local_images.LFBO,undefined);assert.equal(result.removed.airport_timezones.LFBO,undefined);assert.equal(result.removed.local_images.LOWW.url,'/local/v.jpg');assert.equal(result.removed.airport_timezones.KJFK,'UTC');assert.equal(result.discarded,true);assert.equal(result.events,3);assert.equal(result.calls,0);
});

test('Éditeur : le clic suivant une saisie survit à l’écho de configuration HA',async()=>{
  await page.evaluate(()=>{
    document.querySelector('oasis-flightradar-card').remove();
    const e=document.createElement('oasis-flightradar-card-editor');e.hass=mockHass;e.setConfig(mockConfig);document.body.append(e);
    e.shadowRoot.querySelector('[data-section=display]').open=true;
    e.addEventListener('config-changed',event=>e.setConfig(event.detail.config));
  });
  const editor=page.locator('oasis-flightradar-card-editor');
  await editor.locator('[data-key=visible_rows]').fill('3');
  await editor.locator('[data-key=table_animations]').click();
  const result=await page.evaluate(()=>{
    const e=document.querySelector('oasis-flightradar-card-editor');
    return {rows:e._config.visible_rows,animations:e._config.table_animations,calls:mockCalls.length};
  });
  assert.deepEqual(result,{rows:3,animations:false,calls:0});
});

test('Formulaires : brouillons préservés lors des langues, états HA et échos de configuration',async()=>{
  const result=await page.evaluate(()=>{
    const e=document.createElement('oasis-flightradar-card-editor');e.setConfig(mockConfig);e.hass=mockHass;document.body.append(e);let events=0;e.addEventListener('config-changed',event=>{events++;e.setConfig(event.detail.config);});
    e.shadowRoot.querySelector('[data-section=online]').open=true;e.shadowRoot.querySelector('[data-airport-action=add]').click();
    const type=(key,value)=>{const input=e.shadowRoot.querySelector(`[data-airport-field=${key}]`);input.value=value;input.dispatchEvent(new Event('input'));};
    type('code','LHBP');type('city','<img src=x onerror=alert(1)>');type('url','/local/b.jpg');type('zone','Europe/Budapest');
    e.hass={...mockHass,locale:{language:'hu'}};const translated=e.shadowRoot.querySelector('[data-airport-action=save]').textContent;
    e.hass={...mockHass,locale:{language:'hu'},states:{...mockHass.states}};
    const before=events;e.shadowRoot.querySelector('[data-key=table_animations]').click();
    const kept=e.shadowRoot.querySelector('[data-airport-field=city]').value,open=e.shadowRoot.querySelector('[data-section=online]').open;
    e.shadowRoot.querySelector('[data-airport-action=save]').click();
    const city=e._config.local_images.LHBP.city,images=e.shadowRoot.querySelectorAll('img').length;
    e.setConfig({...e._config,local_images:{LFPB:{url:'/local/new.jpg'}},airport_timezones:{LFPB:'Europe/Paris'}});
    const external=[...e.shadowRoot.querySelectorAll('[data-airport-field=code]')].map(n=>n.value);e.remove();return {translated,before,kept,open,city,images,external,events,calls:mockCalls.length};
  });
  assert.equal(result.translated,'Beállítások mentése');assert.equal(result.before,0);assert.match(result.kept,/<img/);assert.equal(result.city,result.kept);assert.equal(result.open,true);assert.equal(result.images,0);assert.deepEqual(result.external,['LFPB']);assert.equal(result.events,2);assert.equal(result.calls,0);
});

test('Correspondances : chemins imbriqués, validation, retour aux valeurs par défaut et extras conservés',async()=>{
  const result=await page.evaluate(()=>{
    const source={...mockConfig,departures_fields:{time:'custom.time',city:'',extra:'keep'},arrivals_fields:{city:'route.city'},extra:'unchanged'},before=JSON.stringify(source);
    const e=document.createElement('oasis-flightradar-card-editor');e.setConfig(source);e.hass=mockHass;document.body.append(e);let events=0;e.addEventListener('config-changed',()=>events++);
    const field=key=>e.shadowRoot.querySelector(`[data-key="${key}"]`),input=field('departures_fields.time');input.value='schedule.departure';input.dispatchEvent(new Event('change'));
    const invalid=field('departures_fields.flight');invalid.value='flight..number';invalid.dispatchEvent(new Event('change'));const rejected=!Object.hasOwn(e._config.departures_fields,'flight');
    input.value='';input.dispatchEvent(new Event('change'));const placeholder=input.placeholder;
    const c=mountCard(e._config);c.remove();
    const config=e._config,clean=JSON.stringify(source)===before;e.remove();return {config,rejected,placeholder,clean,events,calls:mockCalls.length};
  });
  assert.equal(result.config.departures_fields.time,undefined);assert.equal(result.config.departures_fields.city,'');assert.equal(result.config.departures_fields.extra,'keep');assert.equal(result.config.arrivals_fields.city,'route.city');assert.equal(result.config.extra,'unchanged');assert.equal(result.rejected,true);assert.equal(result.placeholder,'time_scheduled_departure');assert.equal(result.clean,true);assert.equal(result.events,2);assert.equal(result.calls,0);
});

test('Photos et correspondances : saisie mobile sans débordement ni requête réseau',async()=>{
  await page.setViewportSize({width:390,height:900});
  await page.evaluate(()=>{document.querySelector('oasis-flightradar-card').remove();const e=document.createElement('oasis-flightradar-card-editor');e.hass=mockHass;e.setConfig(mockConfig);document.body.append(e);});
  const editor=page.locator('oasis-flightradar-card-editor');await editor.locator('[data-section=online] summary').click();await editor.locator('[data-airport-action=add]').click();
  await editor.locator('[data-airport-field=code]').fill('LOWW');await editor.locator('[data-airport-field=zone]').fill('Europe/Vienna');await editor.locator('[data-airport-action=save]').click();
  await editor.locator('[data-section=advanced] summary').click();await editor.locator('[data-key="arrivals_fields.city"]').fill('route.destination.city');await editor.locator('[data-key="arrivals_fields.city"]').press('Tab');
  const result=await page.evaluate(()=>{const e=document.querySelector('oasis-flightradar-card-editor');return {overflow:document.documentElement.scrollWidth>innerWidth,zone:e._config.airport_timezones.LOWW,city:e._config.arrivals_fields.city,zones:e.shadowRoot.querySelector('#airport-timezones').options.length,calls:mockCalls.length};});
  assert.equal(result.overflow,false);assert.equal(result.zone,'Europe/Vienna');assert.equal(result.city,'route.destination.city');assert.ok(result.zones>=7);assert.equal(result.calls,0);
});

test('Premier choix d’aéroport et bouton jamais utilisé',async()=>{
  const result=await page.evaluate(async()=>{mockHass.states['text.demo_airport']={state:'',attributes:{}};mockHass.states['button.demo_clear']={state:'unknown',attributes:{}};const c=mountCard({read_only:false});c._selector._open();c._selector._select('LFPB');const initial=c._selector._apply.disabled;await c._selector._save();const clearAvailable=c._actionAvailable('clear');return {initial,clearAvailable,calls:mockCalls.length};});assert.equal(result.initial,false);assert.equal(result.clearAvailable,true);assert.equal(result.calls,1);
});
test('Dix lignes complètes dans chaque tableau et heure selon le fuseau',async()=>{
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),scroll=c.shadowRoot.querySelector('.scroll');const header=c.shadowRoot.querySelector('thead').getBoundingClientRect().height;const row=c.shadowRoot.querySelector('tbody tr').getBoundingClientRect().height;const first=c.shadowRoot.querySelector('tbody td').textContent;const source=mockHass.states['sensor.demo_departures'].attributes.flights[0].time_scheduled_departure;const expected=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(source*1000));return {complete:Math.floor((scroll.clientHeight-header)/row),first,expected};});assert.equal(result.complete,10);assert.equal(result.first,result.expected);
});
test('Panneaux : roue exacte, ligne suivante après la précédente, hors écran immédiat',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const flights=mockHass.states['sensor.demo_departures'].attributes.flights.map(f=>({...f,airport_city:'A'}));mockHass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'30',attributes:{flights}}}};c.hass=mockHass;c.shadowRoot.querySelector('.scroll').scrollIntoView();});
  await page.emulateMedia({reducedMotion:'no-preference'});
  const result=await page.evaluate(()=>{
    const c=document.querySelector('oasis-flightradar-card'),engine=c._boardViews.get('departures').engine;
    const flights=mockHass.states['sensor.demo_departures'].attributes.flights.map((f,i)=>({...f,airport_city:[0,1,29].includes(i)?'D':f.airport_city}));
    c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'30',attributes:{flights}}}};
    const row=i=>engine.body.children[i].children[1].querySelector('.flap')?.dataset.char||engine.body.children[i].children[1]._target.trim();
    const queue=engine.queue.map(j=>j.row.sectionRowIndex),trace=[];
    // Horloge synthétique : aucune attente ni service réel.
    for(const time of [0,70,140,210]){cancelAnimationFrame(engine.frame);engine.tick(time);trace.push(row(0));}
    const nextBefore=row(1),hidden=row(29);cancelAnimationFrame(engine.frame);engine.tick(280);const nextAfter=row(1);
    engine.stop();return {queue,trace,nextBefore,nextAfter,hidden,calls:mockCalls.length};
  });
  assert.deepEqual(result.queue,[0,1]);assert.deepEqual(result.trace,['B','C','D','D']);assert.equal(result.nextBefore,'A');assert.equal(result.nextAfter,'B');assert.equal(result.hidden,'D');assert.equal(result.calls,0);
});
test('Panneaux : boucle Z → 0 … 9 → : → - → vide → A et normalisation',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const flights=[{airport_city:'Z',flight_number:'A',status_text:'é-!'}];mockHass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights}}}};c.hass=mockHass;c.shadowRoot.querySelector('.scroll').scrollIntoView();});
  await page.emulateMedia({reducedMotion:'no-preference'});
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),e=c._boardViews.get('departures').engine;c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights:[{airport_city:'A',flight_number:'A',status_text:'é-!'}]}}}};const trace=[];for(let i=0;i<14;i++){cancelAnimationFrame(e.frame);e.tick(i*70);trace.push(e.body.children[0].children[1].querySelector('.flap').dataset.char);}const normalized=[...e.body.children[0].children[3].querySelectorAll('.flap')].map(n=>n.dataset.char).join('');e.stop();return {trace,normalized};});
  assert.deepEqual(result.trace,['0','1','2','3','4','5','6','7','8','9',':','-',' ','A']);assert.equal(result.normalized,'E- ');
});
test('Panneaux : identité DOM, scroll conservé, arrêt hors zone et nettoyage',async()=>{
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),e=c._boardViews.get('departures').engine;e.scroll.scrollIntoView();const old=e.body.children[0];e.scroll.scrollTop=160;const position=e.scroll.scrollTop;const flights=mockHass.states['sensor.demo_departures'].attributes.flights.map(f=>({...f,airport_city:'ZZZZ'}));c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'30',attributes:{flights}}}};const queued=e.queue.length;const same=old===e.body.children[0],preserved=e.scroll.scrollTop===position;e.scroll.scrollTop=850;e.scroll.dispatchEvent(new Event('scroll'));const onlyVisible=e.queue.every(j=>e.visible(j.row));c.remove();return {same,preserved,queued,onlyVisible,queue:e.queue.length,frame:e.frame};});assert.equal(result.same,true);assert.equal(result.preserved,true);assert.ok(result.queued>0);assert.equal(result.onlyVisible,true);assert.equal(result.queue,0);assert.equal(result.frame,0);
});
test('Panneaux : nouvelle cible remplace la précédente et mouvement réduit sans animation',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),e=c._boardViews.get('departures').engine;for(const city of ['B','PARIS'])c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights:[{airport_city:city}]}}}};return {queue:e.queue.length,frame:e.frame,text:[...e.body.querySelectorAll('td:nth-child(2) .flap')].map(n=>n.dataset.char).join(''),calls:mockCalls.length};});assert.deepEqual(result,{queue:0,frame:0,text:'PARIS',calls:0});
});
test('Panneaux : cinq heures, six vol et maximum des colonnes sur toutes les lignes',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),e=c._boardViews.get('departures').engine;const flights=mockHass.states['sensor.demo_departures'].attributes.flights.map((f,i)=>({...f,airport_city:i===29?'ABCDEFGHIJKLMNOPQRST':'PARIS',flight_number:'AB12345',status_text:i===29?'ANNULATION CONFIRMEE':'OK'}));c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'30',attributes:{flights}}}};return {counts:[...e.body.children[0].children].map(td=>td.querySelectorAll('.flap').length),same:[...e.body.children[29].children].map(td=>td._target.length),flight:[...e.body.children[0].children[2].querySelectorAll('.flap')].map(n=>n.dataset.char).join(''),title:e.body.children[0].children[2].title};});assert.deepEqual(result.counts,[5,20,6,20]);assert.deepEqual(result.same,result.counts);assert.equal(result.flight,'AB1234');assert.equal(result.title,'AB12345');
});
test('Départs entièrement avant Arrivées, sans animations simultanées',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');for(const id of ['sensor.demo_departures','sensor.demo_arrivals'])mockHass.states[id]={state:'1',attributes:{flights:[{airport_city:'A',flight_number:'A',status_text:'OK'}]}};c.hass=mockHass;c.shadowRoot.querySelector('.boards').scrollIntoView();});
  await page.emulateMedia({reducedMotion:'no-preference'});
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),s=c._boardScheduler;const states={...mockHass.states};for(const id of ['sensor.demo_departures','sensor.demo_arrivals'])states[id]={state:'1',attributes:{flights:[{airport_city:'D',flight_number:'A',status_text:'OK'}]}};c.hass={...mockHass,states};const trace=[];for(const t of [0,70,140,210,280]){cancelAnimationFrame(s.frame);s.tick(t);trace.push([...c._boardViews.values()].map(v=>v.engine.body.querySelector('td:nth-child(2) .flap').dataset.char));if(c.shadowRoot.querySelectorAll('[data-flipping]').length>1)throw Error('Animations simultanées');}c.remove();return {trace,frame:s.frame,calls:mockCalls.length};});assert.deepEqual(result.trace,[['B','A'],['C','A'],['D','A'],['D','A'],['D','B']]);assert.equal(result.frame,0);assert.equal(result.calls,0);
});
test('Chemin minimal dans les deux sens pour toutes les paires de la roue',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights:[{airport_city:'A',flight_number:'A',status_text:'OK'}]}},'sensor.demo_arrivals':{state:'0',attributes:{flights:[]}}}};});
  await page.emulateMedia({reducedMotion:'no-preference'});
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),e=c._boardViews.get('departures').engine;e.scroll.scrollIntoView();e.stop();const row=e.body.children[0],el=row.children[1].querySelector('.flap'),sequence=' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-';e.visible=()=>true;let pairs=0;for(let a=0;a<sequence.length;a++)for(let b=0;b<sequence.length;b++){el.dataset.char=sequence[a];const forward=(b-a+sequence.length)%sequence.length,backward=(a-b+sequence.length)%sequence.length;const direction=forward<=backward?1:-1;e.queue=[{row,start:null,slots:[{el,target:sequence[b],start:0,last:0,steps:0}]}];let count=0;while(el.dataset.char!==sequence[b]&&count<sequence.length){e.tick(count*70);count++;if(el.dataset.char!==sequence[(a+direction*count+sequence.length*2)%sequence.length])throw Error('Ordre incorrect');}if(count!==Math.min(forward,backward))throw Error('Chemin non minimal');if(count&&el.dataset.direction!==(direction===1?'forward':'reverse'))throw Error('Sens incorrect');e.stop();pairs++;}c.remove();return {pairs,calls:mockCalls.length};});assert.equal(result.pairs,39*39);assert.equal(result.calls,0);
});
test('Proportions et police des panneaux identiques à celles des horloges',async()=>{
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),el=c.shadowRoot.querySelector('.flap'),style=getComputedStyle(el),clock=c._localClock.shadowRoot.querySelector('.digit'),cs=getComputedStyle(clock);return {height:parseFloat(style.height)/parseFloat(style.width),font:parseFloat(style.fontSize)/parseFloat(style.width),family:style.fontFamily,clock:cs.fontFamily};});assert.ok(Math.abs(result.height-1.45)<.01);assert.ok(Math.abs(result.font-1.35)<.01);assert.equal(result.family,result.clock);
});
test('Une cellule à la fois : heure, destination, vol, statut puis ligne suivante',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const flights=Array.from({length:2},()=>({time_scheduled_departure:'2026-10-03T10:00:00Z',airport_city:'A',flight_number:'A',status_text:'A'}));mockHass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'2',attributes:{flights}}}};c.hass=mockHass;c.shadowRoot.querySelector('.scroll').scrollIntoView();});
  await page.emulateMedia({reducedMotion:'no-preference'});
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),e=c._boardViews.get('departures').engine,s=c._boardScheduler;const flights=mockHass.states['sensor.demo_departures'].attributes.flights.map(f=>({...f,time_scheduled_departure:'2026-10-03T10:01:00Z',airport_city:'B',flight_number:'B',status_text:'B'}));c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'2',attributes:{flights}}}};const trace=[];for(let time=0;time<3000&&e.queue.length;time+=70){cancelAnimationFrame(s.frame);s.tick(time);const cells=[...e.body.querySelectorAll('td')].filter(td=>td.querySelector('.flip-a,.flip-b'));if(cells.length>1)throw Error('Plusieurs cellules animées');if(cells.length){const cell=cells[0],key=cell.parentElement.sectionRowIndex+':'+cell.cellIndex;if(trace.at(-1)!==key)trace.push(key);}}const finished=e.queue.length===0;c.remove();return {trace,finished,calls:mockCalls.length};});assert.deepEqual(result.trace,['0:0','0:1','0:2','0:3','1:0','1:1','1:2','1:3']);assert.equal(result.finished,true);assert.equal(result.calls,0);
});
test('Aucun défilement horizontal avec destination et statut longs, ordinateur et tablette',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const flights=[{airport_city:'SAINT PETERSBURG',flight_number:'AB1234',status_text:'ESTIMATED DEPARTURE 17:45'}];c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights}},'sensor.demo_arrivals':{state:'1',attributes:{flights}}}};});
  for(const width of [1200,1080,820,601]){await page.setViewportSize({width,height:1000});const result=await page.evaluate(()=>[...document.querySelector('oasis-flightradar-card').shadowRoot.querySelectorAll('.scroll')].map(s=>({client:s.clientWidth,scroll:s.scrollWidth,flap:getComputedStyle(s.querySelector('.flap')).width,cells:[...s.querySelectorAll('td')].map(td=>({width:td.clientWidth,word:td.querySelector('.flap-word').getBoundingClientRect().width})),fit:[...s.querySelectorAll('tbody td')].every(td=>td.querySelector('.flap-word').getBoundingClientRect().width<=td.clientWidth-8)})));for(const r of result){assert.ok(r.scroll<=r.client+1,JSON.stringify({width,...r}));assert.equal(r.fit,true);}}
});

test('Téléphone uniquement : caractères lisibles et défilement horizontal limité aux tableaux',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const flights=Array.from({length:30},()=>({airport_city:'SAINT PETERSBURG',flight_number:'AB1234',status_text:'ESTIMATED DEPARTURE 17:45'}));mockHass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'30',attributes:{flights}},'sensor.demo_arrivals':{state:'30',attributes:{flights}}}};c.hass=mockHass;});
  for(const width of [320,390,600]){
    await page.setViewportSize({width,height:1000});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('oasis-flightradar-card').shadowRoot.querySelector('.flap')).width==='12px');
    const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');return {pageOverflow:document.documentElement.scrollWidth>innerWidth,calls:mockCalls.length,boards:[...c.shadowRoot.querySelectorAll('.scroll')].map(s=>{const flap=getComputedStyle(s.querySelector('.flap')),head=s.querySelector('thead').getBoundingClientRect().height,row=s.querySelector('tbody tr').getBoundingClientRect().height;s.scrollLeft=s.scrollWidth;s.scrollTop=32;return {overflow:s.scrollWidth>s.clientWidth,left:s.scrollLeft,top:s.scrollTop,font:parseFloat(flap.fontSize),width:parseFloat(flap.width),complete:Math.floor((s.clientHeight-head)/row),sticky:getComputedStyle(s.querySelector('th')).position,fit:[...s.querySelectorAll('tbody tr:first-child td')].every(td=>td.querySelector('.flap-word').getBoundingClientRect().width<=td.clientWidth-8)};})};});
    assert.equal(result.pageOverflow,false,JSON.stringify({width,...result}));assert.equal(result.calls,0);
    for(const board of result.boards){assert.equal(board.overflow,true);assert.ok(board.left>0);assert.equal(board.top,32);assert.equal(board.width,12,JSON.stringify({width,...result}));assert.ok(board.font>=16);assert.equal(board.complete,10);assert.equal(board.sticky,'sticky');assert.equal(board.fit,true);}
    assert.deepEqual(result.boards[0],result.boards[1]);
  }
  await page.setViewportSize({width:820,height:1000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.waitForFunction(()=>[...document.querySelector('oasis-flightradar-card').shadowRoot.querySelectorAll('.scroll')].every(s=>s.scrollWidth<=s.clientWidth+1));
  const tablet=await page.evaluate(()=>[...document.querySelector('oasis-flightradar-card').shadowRoot.querySelectorAll('.scroll')].map(s=>({client:s.clientWidth,scroll:s.scrollWidth,flap:getComputedStyle(s.querySelector('.flap')).width,left:s.scrollLeft})));
  assert.ok(tablet.every(s=>s.scroll<=s.client+1),JSON.stringify(tablet));
});
test('Panneaux légers : toutes les données conservées, décoration bornée et scroll vers la dernière ligne',async()=>{
  const result=await page.evaluate(()=>{
    const flights=Array.from({length:50},(_,i)=>({airport_city:'DESTINATION '+i,flight_number:'AB1234',status_text:'ESTIMATED DEPARTURE 17:45'}));
    const states={...mockHass.states};for(const id of ['sensor.demo_departures','sensor.demo_arrivals'])states[id]={state:'50',attributes:{flights}};
    mockHass={...mockHass,states};const c=mountCard({visible_rows:3,table_animations:false}),e=c._boardViews.get('departures').engine;
    const rows=e.body.children.length,initial=c.shadowRoot.querySelectorAll('.boards .flap').length;
    const last=e.body.children[49],hiddenPanels=last.querySelectorAll('.flap').length,label=last.children[1].querySelector('.sr-only').textContent;
    const changed=flights.map((f,i)=>i===49?{...f,airport_city:'LATEST DESTINATION'}:f);
    c.hass={...mockHass,states:{...states,'sensor.demo_departures':{state:'50',attributes:{flights:changed}}}};
    const scrollHeight=e.scroll.scrollHeight;e.scroll.scrollTop=scrollHeight;e.scroll.dispatchEvent(new Event('scroll'));
    const shown=[...last.children[1].querySelectorAll('.flap')].map(el=>el.dataset.char).join('').trim();
    const detached=e.body.children[0].querySelectorAll('.flap').length;
    const bottom={position:e.scroll.scrollTop,height:e.scroll.scrollHeight,panels:c.shadowRoot.querySelectorAll('.boards .flap').length,queue:e.queue.length};
    e.scroll.scrollTop=0;e.scroll.dispatchEvent(new Event('scroll'));
    const restored=e.body.children[0].querySelectorAll('.flap').length>0;
    c.remove();return {rows,initial,hiddenPanels,label,shown,detached,bottom,scrollHeight,restored,calls:mockCalls.length};
  });
  assert.equal(result.rows,50);assert.ok(result.initial<1500,result.initial);assert.equal(result.hiddenPanels,0);assert.equal(result.label,'DESTINATION 49');
  assert.equal(result.shown,'LATEST DESTINATION');assert.equal(result.detached,0);assert.ok(result.bottom.position>1000);assert.equal(result.bottom.height,result.scrollHeight);
  assert.ok(result.bottom.panels<1500,result.bottom.panels);assert.equal(result.bottom.queue,0);assert.equal(result.restored,true);assert.equal(result.calls,0);
});

test('Secondes instantanées sur les deux horloges ; heures et minutes toujours animées',async()=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card');const results=[c._localClock,c._airportClock].map(clock=>{clock._stop();clock._syncZone=()=>false;let fields=['12','34','59'];clock._formatter={formatToParts:()=>['hour','minute','second'].map((type,i)=>({type,value:fields[i]}))};clock._tick(false);fields=['12','35','00'];clock._tick(true);const minute=clock.shadowRoot.querySelectorAll('.minutes .flipping').length;const seconds=[...clock.shadowRoot.querySelectorAll('.seconds .digit')].map(d=>({animated:d.classList.contains('flipping'),top:d.querySelector('.top.base span').textContent,bottom:d.querySelector('.bottom.base span').textContent}));clock._stop();fields=['13','35','01'];clock._tick(true);const hour=clock.shadowRoot.querySelectorAll('.hours .flipping').length,secondAnimated=clock.shadowRoot.querySelectorAll('.seconds .flipping').length;clock._stop();return {minute,hour,seconds,secondAnimated};});c.remove();return {results,calls:mockCalls.length};});for(const r of result.results){assert.ok(r.minute>0);assert.ok(r.hour>0);assert.equal(r.secondAnimated,0);assert.deepEqual(r.seconds,[{animated:false,top:'0',bottom:'0'},{animated:false,top:'0',bottom:'0'}]);}assert.equal(result.calls,0);
});
test('Moteur sans animation : les deux tableaux changent instantanément, sans basculement',async()=>{
  const result=await page.evaluate(()=>{const c=mountCard();for(const v of c._boardViews.values())v.engine.animate=false;c.shadowRoot.querySelector('.boards').scrollIntoView();const flights=[{airport_city:'PARIS',flight_number:'AB1234',status_text:'LANDED'}];c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights}},'sensor.demo_arrivals':{state:'1',attributes:{flights}}}};const boards=[...c._boardViews.values()].map(v=>({animate:v.engine.animate,queue:v.engine.queue.length,city:[...v.engine.body.querySelector('td:nth-child(2)').querySelectorAll('.flap')].map(n=>n.dataset.char).join(''),flipping:v.engine.body.querySelectorAll('.flip-a,.flip-b').length}));const frame=c._boardScheduler.frame;c.remove();return {boards,frame,calls:mockCalls.length};});for(const b of result.boards)assert.deepEqual(b,{animate:false,queue:0,city:'PARIS',flipping:0});assert.equal(result.frame,0);assert.equal(result.calls,0);
});
test('Départs et Arrivées : mêmes caractères, panneaux, colonnes et espacements',async()=>{
  const result=await page.evaluate(()=>{const c=mountCard();c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights:[{airport_city:'PARIS',flight_number:'AF1234',status_text:'ESTIMATED DEPARTURE 18:45'}]}},'sensor.demo_arrivals':{state:'1',attributes:{flights:[{airport_city:'SAINT PETERSBURG',flight_number:'BA1234',status_text:'LANDED'}]}}}};const boards=[...c.shadowRoot.querySelectorAll('.scroll')].map(s=>{const f=getComputedStyle(s.querySelector('.flap'));return {font:f.font,fontSize:f.fontSize,width:f.width,height:f.height,cells:[...s.querySelectorAll('tbody tr:first-child td')].map(td=>({width:td.getBoundingClientRect().width,padding:getComputedStyle(td).padding,gap:getComputedStyle(td.querySelector('.flap-word')).gap,count:td.querySelectorAll('.flap').length})),horizontal:s.scrollWidth>s.clientWidth};});c.remove();return boards;});assert.deepEqual(result[0],result[1]);assert.deepEqual(result[0].cells.map(x=>x.count),[5,16,6,25]);assert.equal(result[0].horizontal,false);
});
test('Carte : cycle intermédiaire et séquence conservés, aucune rotation',async()=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{const c=mountCard();const flights=[{airport_city:'A',flight_number:'A',status_text:'A'}];mockHass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights}},'sensor.demo_arrivals':{state:'1',attributes:{flights}}}};c.hass=mockHass;c.shadowRoot.querySelector('.boards').scrollIntoView();});
  await page.emulateMedia({reducedMotion:'no-preference'});
  const result=await page.evaluate(()=>{const c=document.querySelector('oasis-flightradar-card'),s=c._boardScheduler;const flights=[{airport_city:'D',flight_number:'B',status_text:'C'}];c.hass={...mockHass,states:{...mockHass.states,'sensor.demo_departures':{state:'1',attributes:{flights}},'sensor.demo_arrivals':{state:'1',attributes:{flights}}}};const trace=[];for(let t=0;t<4000&&s.engines.some(e=>e.queue.length);t+=70){cancelAnimationFrame(s.frame);s.tick(t);const v=s.engines.map(e=>[...e.body.querySelectorAll('td:nth-child(2) .flap')].map(n=>n.dataset.char).join(''));if(trace.length<5)trace.push(v);if(c.shadowRoot.querySelector('.flip-a,.flip-b'))throw Error('Rotation active');}const finished=s.engines.every(e=>!e.queue.length);const flags=s.engines.map(e=>({animate:e.animate,rotate:e.rotate}));c.remove();return {trace,finished,flags,calls:mockCalls.length};});assert.deepEqual(result.trace.slice(0,4),[['B','A'],['C','A'],['D','A'],['D','A']]);assert.equal(result.finished,true);assert.deepEqual(result.flags,[{animate:true,rotate:false},{animate:true,rotate:false}]);assert.equal(result.calls,0);
});
