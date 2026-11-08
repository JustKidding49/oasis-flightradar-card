// Éditeur autonome : uniquement le brouillon de la carte, jamais de service HA.
const OASIS_EDITOR_ENTITIES = [
  ['airport_entity','Aéroport (text / input_text)',['text','input_text'],/airport|aeroport|oaci|icao/],
  ['departures_entity','Capteur des départs',['sensor'],/depart/],
  ['arrivals_entity','Capteur des arrivées',['sensor'],/arriv/],
  ['followed_entity','Capteur des vols suivis',['sensor'],/follow|track|suiv/],
  ['add_entity','Ajouter un vol (text / input_text)',['text','input_text'],/add|ajout/],
  ['remove_entity','Retirer un vol (text / input_text)',['text','input_text'],/remove|retir/],
  ['clear_entity','Effacer les suivis (button / input_button)',['button','input_button'],/clear|effac/]
];
class OasisFlightradarCardEditor extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this._fields=new Map();this._airportSequence=0;}
  _t(key,params){return oasisTranslate(this._language||'en',key,params);}
  set hass(hass){
    const language=oasisLanguage(hass),changed=language!==this._language;
    this._hass=hass;this._language=language;this.lang=language;this.dir=['ar','ur'].includes(language)?'rtl':'ltr';
    if(!this._config)return;
    if(changed)this._render(true);else{this._refreshOptions();this._diagnose();}
  }
  setConfig(config){
    // L'écho du parent ne doit pas remplacer le champ pendant son blur :
    // le clic destiné au contrôle suivant serait alors perdu.
    if(this._config&&JSON.stringify(config)===JSON.stringify(this._config))return;
    if(JSON.stringify([config.local_images,config.airport_timezones])!==JSON.stringify([this._config?.local_images,this._config?.airport_timezones]))this._airportDrafts=null;
    this._config={...config};this._suggestions=null;this._render();
  }
  _node(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
  _section(key,title,open=false){
    const section=this._node('details');section.dataset.section=key;section.open=this._openSections?.[key]??open;
    section.append(this._node('summary',this._t(title)));this.shadowRoot.append(section);return section;
  }
  _render(preserveDraft=false){
    const active=this.shadowRoot.activeElement,focused=active?.dataset.key;
    const airportFocus=active?.dataset.airportField,airportUid=active?.closest('[data-airport-row]')?.dataset.airportRow;
    const drafts=preserveDraft?[...this._fields].map(([key,field])=>[key,field.input.value]):[];
    this._openSections=Object.fromEntries([...this.shadowRoot.querySelectorAll('details')].map(s=>[s.dataset.section,s.open]));
    // Une proposition non validée n'est jamais appliquée lors d'un changement de langue.
    const suggestions=this._suggestions;
    this.shadowRoot.innerHTML=`<style>
      :host{display:block;color:var(--primary-text-color,#eee);font:14px system-ui;min-width:0}
      *{box-sizing:border-box}details{border:1px solid var(--divider-color,#555);border-radius:12px;margin:10px 0;padding:0 14px 14px}
      summary{cursor:pointer;font-weight:650;padding:14px 0}label{display:block;margin:12px 0 5px}
      input:not([type=checkbox]),select{display:block;width:100%;min-width:0;min-height:44px;padding:10px;border:1px solid var(--divider-color,#666);border-radius:8px;background:var(--card-background-color,#222);color:inherit;font:inherit}
      input:focus-visible,select:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--primary-color,#03a9f4);outline-offset:2px}
      label.toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px}
      input[type=checkbox]{width:22px;height:22px;flex:none}button{font:inherit;min-height:44px;padding:10px 14px;margin:6px 6px 0 0;border-radius:8px;border:1px solid var(--primary-color,#03a9f4);color:var(--primary-color,#03a9f4);background:transparent;cursor:pointer}
      button:disabled{opacity:.5;cursor:default}p{line-height:1.5}.hint,.diagnostic{font-size:12px;color:var(--secondary-text-color,#aaa);overflow-wrap:anywhere}.diagnostic{margin:4px 0 10px}.diagnostic[data-status=error]{color:var(--error-color,#db4437)}
      .diagnostic[data-status=ok]{color:var(--success-color,#43a047)}.suggestions{border-inline-start:3px solid var(--primary-color,#03a9f4);padding-inline-start:12px;margin-top:12px}
      fieldset{min-width:0;margin:14px 0;padding:12px;border:1px solid var(--divider-color,#555);border-radius:8px}legend{font-weight:600;padding:0 5px;overflow-wrap:anywhere}
      .airport-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 10px}.airport-grid .wide{grid-column:1/-1}
      @media(max-width:440px){.airport-grid{grid-template-columns:minmax(0,1fr)}.airport-grid .wide{grid-column:auto}}
      [hidden]{display:none!important}.footer{font-size:12px}
    </style>`;
    this._fields=new Map();this._optionsSignature='';
    const data=this._section('data','Données',true);
    data.append(this._node('p',this._t('Choisissez les entités par nom ou identifiant.')));
    const detect=this._node('button',this._t('Détecter les entités'));detect.type='button';detect.dataset.action='detect';detect.disabled=!this._hass;
    detect.addEventListener('click',()=>this._detect());data.append(detect);
    this._suggestionBox=this._node('div');this._suggestionBox.className='suggestions';this._suggestionBox.hidden=true;data.append(this._suggestionBox);
    for(const def of OASIS_EDITOR_ENTITIES.slice(0,3))this._entityField(data,def);
    const display=this._section('display','Affichage');
    this._textField(display,'visible_rows','Lignes visibles (1–30)',10,'number');
    this._toggle(display,'table_animations','Animations des tableaux Départs et Arrivées',this._config.table_animations!==false);
    const tracking=this._section('tracking','Vols suivis');
    this._entityField(tracking,OASIS_EDITOR_ENTITIES[3]);
    this._toggle(tracking,'read_only','Autoriser les actions de suivi',this._config.read_only===false,true);
    tracking.append(this._node('p',this._t('Autorise le changement d’aéroport et l’ajout ou le retrait de vols.')));
    this._actionFields=this._node('div');this._actionFields.hidden=this._config.read_only!==false;tracking.append(this._actionFields);
    for(const def of OASIS_EDITOR_ENTITIES.slice(4))this._entityField(this._actionFields,def);
    const online=this._section('online','Bannière et horloges');
    this._toggle(online,'online_images','Rechercher des photos en ligne',this._config.online_images!==false);
    this._toggle(online,'online_timezones','Rechercher les fuseaux en ligne',this._config.online_timezones!==false);
    this._airportForms(online);
    const advanced=this._section('advanced','Avancé');
    this._textField(advanced,'flights_attribute','Attribut contenant les vols','flights');
    this._mappingForms(advanced);
    const hint=this._node('p',this._t('Les réglages avancés existants sont conservés.'));hint.className='hint';advanced.append(hint);
    for(const [key,value]of drafts)if(this._fields.has(key))this._fields.get(key).input.value=value;
    this._suggestions=suggestions;if(suggestions)this._renderSuggestions();
    this._refreshOptions();this._diagnose();
    if(focused)this.shadowRoot.querySelector(`[data-key="${focused}"]`)?.focus();
    if(airportFocus)this.shadowRoot.querySelector(`[data-airport-row="${airportUid}"] [data-airport-field="${airportFocus}"]`)?.focus();
  }
  _airportForms(parent){
    parent.append(this._node('h4',this._t('Photos et fuseaux par aéroport')));
    const hint=this._node('p',this._t('Chemin local ou URL HTTPS. Aucun fichier téléversé ni supprimé.'));hint.className='hint';parent.append(hint);
    if(!this._airportDrafts){
      const codes=new Set([...Object.keys(this._config.local_images||{}),...Object.keys(this._config.airport_timezones||{})]);
      this._airportDrafts=[...codes].map(code=>this._airportDraft(code));
    }
    const zones=new Set(['UTC','Europe/Paris','Europe/Budapest','Europe/London','America/New_York','Asia/Tokyo','Australia/Sydney']);
    try{for(const zone of Intl.supportedValuesOf('timeZone'))zones.add(zone);}catch(_){}
    for(const zone of Object.values(this._config.airport_timezones||{}))zones.add(zone);
    const list=this._node('datalist');list.id='airport-timezones';
    for(const zone of [...zones].sort()){const option=this._node('option');option.value=zone;list.append(option);}parent.append(list);
    this._airportContainer=this._node('div');parent.append(this._airportContainer);this._renderAirportRows();
    const add=this._node('button',this._t('Ajouter un aéroport personnalisé'));add.type='button';add.dataset.airportAction='add';
    add.addEventListener('click',()=>{this._airportDrafts.push(this._airportDraft(''));this._renderAirportRows();this._airportContainer.lastElementChild.querySelector('input').focus();});parent.append(add);
  }
  _airportDraft(code){
    const photo=this._config.local_images?.[code];
    return {uid:String(++this._airportSequence),original:code,code,city:photo?.city??'',url:photo?.url??'',zone:this._config.airport_timezones?.[code]??'',message:''};
  }
  _renderAirportRows(){
    this._airportContainer.replaceChildren();
    for(const draft of this._airportDrafts){
      const row=this._node('fieldset');row.dataset.airportRow=draft.uid;row.append(this._node('legend',draft.original||this._t('Nouvel aéroport')));
      const grid=this._node('div');grid.className='airport-grid';row.append(grid);
      for(const [key,title]of [['code','Code OACI'],['city','Ville'],['url','Chemin ou URL de la photo'],['zone','Fuseau horaire']]){
        const label=this._node('label',this._t(title)),input=this._node('input');input.value=draft[key];input.dataset.airportField=key;input.autocomplete='off';
        if(['url','zone'].includes(key))label.className='wide';
        if(key!=='city'){input.dir='ltr';input.spellcheck=false;}
        if(key==='code'){input.maxLength=4;input.placeholder='LFPB';}
        if(key==='url')input.placeholder='/local/photos/paris.jpg';
        if(key==='zone'){input.setAttribute('list','airport-timezones');input.placeholder='Europe/Paris';}
        input.addEventListener('input',()=>{draft[key]=input.value;draft.message='';status.textContent='';});label.append(input);grid.append(label);
      }
      const status=this._node('p',draft.message?this._t(draft.message):'');status.className='diagnostic';status.setAttribute('role','status');status.dataset.status=draft.error?'error':'ok';row.append(status);
      const save=this._node('button',this._t('Enregistrer ces réglages'));save.type='button';save.dataset.airportAction='save';save.addEventListener('click',()=>this._saveAirport(draft,status));
      const remove=this._node('button',this._t('Retirer ces réglages'));remove.type='button';remove.dataset.airportAction='remove';remove.addEventListener('click',()=>this._removeAirport(draft));
      row.append(save,remove);this._airportContainer.append(row);
    }
  }
  _saveAirport(draft,status){
    const code=draft.code.trim().toUpperCase(),url=draft.url.trim(),city=draft.city.trim(),zone=draft.zone.trim();
    let error='';
    if(!/^[A-Z]{4}$/.test(code))error='Code OACI invalide';
    else if(this._airportDrafts.some(row=>row!==draft&&(row.original===code||row.code.trim().toUpperCase()===code)))error='Ce code OACI existe déjà';
    else if(url){
      const local=url.startsWith('/')&&!url.startsWith('//')&&!url.includes('\\');let remote=false;
      try{const parsed=new URL(url);remote=parsed.protocol==='https:'&&!!parsed.hostname&&!parsed.username&&!parsed.password&&!url.includes('\\');}catch(_){}
      if(!local&&!remote)error='Photo invalide : chemin local ou URL HTTPS requis';
    }
    if(!error&&zone)try{new Intl.DateTimeFormat('en',{timeZone:zone});}catch(_){error='Fuseau horaire invalide';}
    if(!error&&!url&&!zone)error='Renseignez une photo ou un fuseau horaire';
    if(error){draft.message=error;draft.error=true;status.dataset.status='error';status.textContent=this._t(error);return;}
    const images={...this._config.local_images},zones={...this._config.airport_timezones};
    const previous=images[draft.original];delete images[draft.original];delete zones[draft.original];
    if(url){const image={...previous,url};if(city)image.city=city;else delete image.city;images[code]=image;}
    if(zone)zones[code]=zone;
    const changed=JSON.stringify([images,zones])!==JSON.stringify([this._config.local_images||{},this._config.airport_timezones||{}]);
    if(Object.keys(images).length)this._config.local_images=images;else delete this._config.local_images;
    if(Object.keys(zones).length)this._config.airport_timezones=zones;else delete this._config.airport_timezones;
    Object.assign(draft,{original:code,code,url,city,zone,message:'Réglages enregistrés',error:false});this._renderAirportRows();if(changed)this._emit();
  }
  _removeAirport(draft){
    const saved=draft.original;
    if(saved){
      for(const key of ['local_images','airport_timezones']){
        if(!Object.hasOwn(this._config[key]||{},saved))continue;
        const values={...this._config[key]};delete values[saved];
        if(Object.keys(values).length)this._config[key]=values;else delete this._config[key];
      }
    }
    this._airportDrafts=this._airportDrafts.filter(row=>row!==draft);this._renderAirportRows();if(saved)this._emit();
  }
  _mappingForms(parent){
    parent.append(this._node('h4',this._t('Correspondances des champs')));
    const hint=this._node('p',this._t('Chemins imbriqués acceptés. Vider un champ rétablit sa valeur par défaut.'));hint.className='hint';parent.append(hint);
    for(const [kind,title]of [['departures','Capteur des départs'],['arrivals','Capteur des arrivées']]){
      const group=this._node('fieldset');group.append(this._node('legend',this._t(title)));parent.append(group);
      for(const [field,title]of [['time','Heure'],['city',kind==='departures'?'Destination':'Origine'],['flight','Vol'],['status','Statut']]){
        const key=kind+'_fields',label=this._node('label',this._t(title)),input=this._node('input');
        input.value=this._config[key]?.[field]??'';input.placeholder=OASIS_FIELDS[kind][field];input.dataset.key=key+'.'+field;input.dir='ltr';input.spellcheck=false;
        // Une chaîne vide représente un champ de vol volontairement absent dans un ancien YAML.
        // Elle n'est retirée qu'après une modification explicite de cet input.
        input.pattern='[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)*';
        input.addEventListener('change',()=>{
          input.value=input.value.trim();if(!input.reportValidity())return;
          const values={...this._config[key]};if(input.value)values[field]=input.value;else delete values[field];
          if(Object.keys(values).length)this._config[key]=values;else delete this._config[key];this._emit();
        });
        label.append(input);group.append(label);this._fields.set(key+'.'+field,{input});
      }
    }
  }
  _textField(parent,key,title,fallback='',type='text'){
    const label=this._node('label',this._t(title)),input=this._node('input');input.type=type;input.dataset.key=key;input.value=this._config[key]??fallback;
    if(type==='number'){input.min=1;input.max=30;input.step=1;}
    input.addEventListener('change',()=>{
      if(!input.reportValidity())return;
      const value=input.value.trim();if(value)this._config[key]=type==='number'?Number(value):value;else delete this._config[key];
      this._diagnose();this._emit();
    });
    label.append(input);parent.append(label);this._fields.set(key,{input});return {label,input};
  }
  _entityField(parent,def){
    const [key,title,domains]=def,{label,input}=this._textField(parent,key,title);
    input.type='search';input.autocomplete='off';input.spellcheck=false;
    input.pattern=`(${domains.join('|')})\\.[a-z0-9_]+`;input.dir='ltr';
    const list=this._node('datalist');list.id='list-'+key;input.setAttribute('list',list.id);
    const diagnostic=this._node('p');diagnostic.className='diagnostic';diagnostic.id='status-'+key;diagnostic.setAttribute('role','status');diagnostic.setAttribute('aria-live','polite');input.setAttribute('aria-describedby',diagnostic.id);
    parent.append(list,diagnostic);this._fields.set(key,{input,list,diagnostic,domains});
    const hint=this._node('small',this._t('Facultatif'));if(key!=='airport_entity')label.prepend(hint,this._node('br'));
  }
  _toggle(parent,key,title,checked,inverse=false){
    const label=this._node('label',this._t(title));label.className='toggle';const input=this._node('input');input.type='checkbox';input.dataset.key=key;input.checked=checked;
    input.addEventListener('change',()=>{this._config[key]=inverse?!input.checked:input.checked;if(key==='read_only')this._actionFields.hidden=this._config.read_only!==false;this._emit();});
    label.append(input);parent.append(label);
  }
  _refreshOptions(){
    const states=this._hass?.states||{};
    const entries=Object.entries(states).map(([id,state])=>[id,String(state.attributes?.friendly_name||id)]);
    const signature=JSON.stringify(entries);if(signature===this._optionsSignature)return;this._optionsSignature=signature;
    for(const field of this._fields.values())if(field.list){
      const options=entries.filter(([id])=>field.domains.includes(id.split('.')[0])).sort((a,b)=>a[1].localeCompare(b[1],this._language)).map(([id,name])=>{const option=this._node('option');option.value=id;option.label=name+' — '+id;return option;});
      field.list.replaceChildren(...options);
    }
  }
  _diagnose(){
    for(const [key,field]of this._fields)if(field.diagnostic){
      const id=this._config[key],state=this._hass?.states?.[id];let message,status='info';
      if(!id)message=this._t(key==='airport_entity'?'Choisir une entité':'Facultatif');
      else if(!field.domains.includes(id.split('.')[0])){message=this._t('Type d’entité incompatible');status='error';}
      else if(!this._hass)message=this._t('En attente de Home Assistant');
      else if(!state){message=this._t('Entité introuvable');status='error';}
      else if(state.state==='unavailable'||state.state==='unknown'&&!['button','input_button'].includes(id.split('.')[0])){message=this._t('Entité indisponible');status='error';}
      else if(id.startsWith('sensor.')){
        const attribute=this._config.flights_attribute||'flights',flights=state.attributes?.[attribute];
        if(!Array.isArray(flights)){message=this._t('Attribut de vols absent ou invalide')+' : '+attribute;status='error';}
        else {message=this._t('Vols disponibles')+' : '+flights.length;status='ok';}
      }else if(key==='airport_entity'&&!/^[A-Z]{4}$/.test(String(state.state).trim().toUpperCase())){message=this._t('Code OACI invalide');status='error';}
      else {message=this._t('Entité disponible');status='ok';}
      if(field.diagnostic.textContent!==message)field.diagnostic.textContent=message;field.diagnostic.dataset.status=status;
    }
  }
  _detect(){
    this._suggestions={};
    for(const [key,,domains,role]of OASIS_EDITOR_ENTITIES){
      const candidates=Object.entries(this._hass?.states||{}).filter(([id,state])=>{
        const name=(id+' '+(state.attributes?.friendly_name||'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
        return domains.includes(id.split('.')[0])&&/flightradar|fr24/.test(name)&&role.test(name);
      }).map(([id])=>id).sort();
      this._suggestions[key]={candidates,value:this._config[key]||(candidates.length===1?candidates[0]:'')};
    }
    this._renderSuggestions();
  }
  _renderSuggestions(){
    this._suggestionBox.replaceChildren();this._suggestionBox.hidden=false;
    this._suggestionBox.append(this._node('p',this._t('Propositions à vérifier : choisissez les entités de la même instance. Aucune modification avant validation.')));
    for(const [key,title]of OASIS_EDITOR_ENTITIES){
      const draft=this._suggestions[key],label=this._node('label',this._t(title)),select=this._node('select');select.dataset.suggestion=key;
      const empty=this._node('option',this._t('Conserver la configuration'));empty.value='';select.append(empty);
      // Les associations déjà présentes sont toujours conservées, même sans correspondance de nom.
      for(const id of new Set([this._config[key],...draft.candidates].filter(Boolean))){const option=this._node('option',(this._hass?.states?.[id]?.attributes?.friendly_name||id)+' — '+id);option.value=id;select.append(option);}
      select.value=draft.value;select.addEventListener('change',()=>draft.value=select.value);label.append(select);this._suggestionBox.append(label);
    }
    const apply=this._node('button',this._t('Appliquer les propositions'));apply.type='button';apply.dataset.action='apply';apply.addEventListener('click',()=>{
      let changed=false;
      for(const [key,draft]of Object.entries(this._suggestions))if(draft.value&&this._config[key]!==draft.value){this._config[key]=draft.value;changed=true;}
      this._suggestions=null;this._render();if(changed)this._emit();
    });
    const cancel=this._node('button',this._t('Annuler'));cancel.type='button';cancel.addEventListener('click',()=>{this._suggestions=null;this._suggestionBox.hidden=true;});
    this._suggestionBox.append(apply,cancel);
  }
  _emit(){this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:{...this._config}},bubbles:true,composed:true}));}
}
