import {MODULE_ID} from '../../core/constants.mjs';
import {SIGILS,TECHNIQUES,SCHOOLS,sigilMax,techniqueMax,traceLive} from './rules.mjs';
import {isCalligraphe,level,state,ink,available,known,sigil,initialize,chooseSigils,chooseTechniques,absorbSlot,awakened,legacyClass,techniquesKnown,setRemaining} from './core.mjs';
import {canonicalItem} from './legacy.mjs';
import {esc,renderRosace,renderSigilDetail} from './rosace.mjs';
let registered=false;
const views=new WeakMap(),roots=new Map(),queued=new Set();
const btn=(a,t,id='')=>'<button type="button" data-calligraphy-action="'+a+'" data-id="'+esc(id)+'">'+esc(t)+'</button>';
function view(a){
    if(!views.has(a))views.set(a,{selected:null,dialogOpen:false,motion:!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,progressOpen:false,busy:false,sigilsDraft:null,techDraft:null});
    return views.get(a);
}
function live(a){
    const st=state(a),t=st.trace,c=t&&game.combats?.get(t.combatId);
    return c?.started&&traceLive(t,c.id,Number(st.ended??0))?{trace:t,used:st.lastConjunction===c.id+':'+c.round+':'+c.turn}:{trace:null,used:false};
}
function render(a){
    if(!isCalligraphe(a))return '';
    const v=view(a),l=level(a),pool=ink(a),gm=game.user.isGM&&a.isOwner,items=known(a),selected=new Set(items.map(i=>sigil(i).id)),tech=new Set(techniquesKnown(a)),legacy=legacyClass(a),edit=gm&&!legacy;
    const {trace,used}=live(a),awake=awakened(a),awakeItem=a.items.find(i=>canonicalItem(i)==='calligraphe-encrage'),awakeMax=Number(awakeItem?.system.uses?.max??0),awakeRemaining=Math.max(0,awakeMax-Number(awakeItem?.system.uses?.spent??0));
    const sigilDraft=v.sigilsDraft??selected,techDraft=v.techDraft??tech;
    const rows=edit?Object.entries(SCHOOLS).map(([id,name])=>'<section class="calligraphy-school" data-school="'+id+'"><h4>'+esc(name)+'</h4>'+SIGILS.filter(s=>s.school===id).map(s=>'<label class="calligraphy-row"><input type="checkbox" data-sigil="'+s.id+'" '+(sigilDraft.has(s.id)?'checked':'')+'><span>'+esc(s.name)+'</span></label>').join('')+'</section>').join(''):'';
    const art=renderRosace({actor:a,items:items.map(i=>({...sigil(i),name:i.name,itemId:i.id})),selected:v.selected,trace,awake,inkAvailable:available(a),inkMaximum:pool?.system.uses?.max??0,inkItem:pool,awakeItem,awakeRemaining,awakeMax,awakeDisabled:v.busy||!a.isOwner||!awakeItem||awake||awakeRemaining<1||a.statuses?.has('incapacitated')||!awakeItem.system.activities?.size,motion:v.motion,used,busy:v.busy});
    return '<div class="hoohoo-calligraphy"><header><h2>Calligraphie</h2><small>Niveau '+l+' · '+selected.size+' / '+sigilMax(l)+' Sigils de progression</small></header>'+art+
    (pool&&a.isOwner?'<div class="calligraphy-row"><select data-slot aria-label="Niveau de l’emplacement">'+Array.from({length:9},(_,i)=>i+1).filter(n=>a.system.spells['spell'+n]?.value>0).map(n=>'<option value="'+n+'">Niveau '+n+'</option>').join('')+'</select>'+btn('absorb','Absorber un emplacement')+'</div>':'')+
    '<details data-progression'+(v.progressOpen?' open':'')+'><summary>Progression, techniques et gestion</summary>'+
    (gm?btn('init',legacy?'Rattacher / actualiser les automatisations':'Initialiser / compléter les capacités'):'')+(legacy?'<p>Progression et choix gérés par les avancements d’origine. Rattachez les automatismes après chaque montée de niveau.</p>':'')+
    (edit?'<h3>Sigils connus · '+selected.size+' / '+sigilMax(l)+'</h3>'+rows+btn('sigils','Valider les Sigils'):'')+
    '<h3>Techniques connues · '+tech.size+' / '+techniqueMax(l)+'</h3><small>Application manuelle dans cette version.</small>'+TECHNIQUES.filter(t=>edit||tech.has(t.id)).map(t=>'<label class="calligraphy-row">'+(edit?'<input type="checkbox" data-technique="'+t.id+'" '+(techDraft.has(t.id)?'checked':'')+'>':'')+'<span>'+esc(t.name)+'</span><small>'+t.cost+' Encre</small></label>').join('')+(edit?btn('techniques','Valider les Techniques'):'')+'</details></div>';
}
function redraw(root,a){
    if(!root.isConnected)return;
    view(a).progressOpen=root.querySelector('[data-progression]')?.open??view(a).progressOpen;
    root.innerHTML=render(a);
}

async function showSigil(a,id){
    const v=view(a);
    if(v.dialogOpen||v.busy)return;
    const entry=SIGILS.find(s=>s.id===id);if(!entry)return;
    const item=known(a).find(i=>sigil(i).id===id),{trace,used}=live(a);
    const buttons=[];
    if(item&&a.isOwner)buttons.push({action:'cast',label:'Lancer',icon:'fa-solid fa-wand-sparkles',default:true,callback:()=> 'cast'});
    if(item)buttons.push({action:'sheet',label:'Fiche du sort',icon:'fa-solid fa-book-open',callback:()=> 'sheet'});
    buttons.push({action:'close',label:'Fermer',default:!item||!a.isOwner,callback:()=> 'close'});
    v.dialogOpen=true;
    try{
        const result=await foundry.applications.api.DialogV2.wait({
            window:{title:entry.name.toLocaleUpperCase('fr')},
            position:{width:420},modal:false,rejectClose:false,
            content:renderSigilDetail({id,items:known(a).map(i=>({...sigil(i),name:i.name,itemId:i.id})),trace,used,inkAvailable:available(a)}),
            buttons
        });
        const current=known(a).find(i=>sigil(i).id===id);
        if(result==='sheet'&&current)current.sheet.render(true);
        if(result==='cast'&&current&&a.isOwner&&!v.busy){
            v.busy=true;
            try{await [...current.system.activities][0]?.use();}finally{v.busy=false;refresh(a);}
        }
    }finally{v.dialogOpen=false;}
}

function wire(root,a){
    if(!root||!isCalligraphe(a))return;
    roots.set(root,a);
    root.onchange=ev=>{
        if(ev.target.matches('[data-sigil]'))view(a).sigilsDraft=new Set([...root.querySelectorAll('[data-sigil]:checked')].map(e=>e.dataset.sigil));
        if(ev.target.matches('[data-technique]'))view(a).techDraft=new Set([...root.querySelectorAll('[data-technique]:checked')].map(e=>e.dataset.technique));
    };
    root.onclick=async ev=>{
        const b=ev.target.closest('[data-calligraphy-action]');if(!b||b.disabled)return;
        ev.preventDefault();ev.stopPropagation();
        const v=view(a),id=b.dataset.id,action=b.dataset.calligraphyAction;
        if(action==='select'){try{await showSigil(a,id);}catch(e){ui.notifications.warn(e.message);console.error('HooHoo | Calligraphie',e);}return;}
        if(action==='motion'){v.motion=!v.motion;redraw(root,a);return;}
        if(v.busy)return;
        v.busy=true;b.disabled=true;
        try{
            switch(action){
                case 'sheet':a.items.get(id)?.sheet.render(true);return;
                case 'cast':if(a.isOwner){const i=a.items.get(id);if(known(a).includes(i))await [...i.system.activities][0]?.use();}return;
                case 'awaken':{
                    const i=a.items.get(id);
                    if(a.isOwner&&i&&canonicalItem(i)==='calligraphe-encrage'&&!awakened(a)&&!a.statuses?.has('incapacitated')&&Number(i.system.uses.max)>Number(i.system.uses.spent))await [...i.system.activities][0]?.use();
                    return;
                }
                case 'resource':{
                    const item=a.items.get(id);if(!a.isOwner||!item)break;
                    const max=Number(item.system.uses.max),remaining=Math.max(0,max-Number(item.system.uses.spent));
                    const n=await foundry.applications.api.DialogV2.wait({window:{title:'Modifier '+item.name},position:{width:320},rejectClose:false,content:'<div class="form-group"><label>Quantité restante (max. '+max+')</label><input name="remaining" type="number" min="0" max="'+max+'" step="1" value="'+remaining+'" required></div>',buttons:[{action:'save',label:'Valider',default:true,callback:(_e,b)=>{const input=b.form.elements.remaining;return input.value.trim()===''?NaN:Number(input.value);}},{action:'cancel',label:'Annuler',callback:()=>null}]});
                    if(n!==null&&n!==undefined&&n!==false)await setRemaining(a,id,n);
                    break;
                }
                case 'init':{const n=await initialize(a);if(legacyClass(a))ui.notifications.info(n+' Items rattachés à HooHoo.');break;}
                case 'sigils':await chooseSigils(a,[...root.querySelectorAll('[data-sigil]:checked')].map(e=>e.dataset.sigil));v.sigilsDraft=null;break;
                case 'techniques':await chooseTechniques(a,[...root.querySelectorAll('[data-technique]:checked')].map(e=>e.dataset.technique));v.techDraft=null;break;
                case 'absorb':await absorbSlot(a,Number(root.querySelector('[data-slot]')?.value));break;
            }
        }catch(e){ui.notifications.warn(e.message);console.error('HooHoo | Calligraphie',e);}finally{v.busy=false;b.disabled=false;redraw(root,a);}
    };
}
function refresh(actor){
    for(const [root,a] of roots){
        if(!root.isConnected){roots.delete(root);queued.delete(root);continue;}
        if(actor&&a.uuid!==actor.uuid||queued.has(root))continue;
        queued.add(root);
        requestAnimationFrame(()=>{queued.delete(root);if(root.isConnected)redraw(root,a);else roots.delete(root);});
    }
}
function documentActor(doc){return doc.parent?.documentName==='Actor'?doc.parent:doc.parent?.actor??doc.actor;}
function register(api){if(registered||!api?.models?.HtmlTab||!api.registerCharacterTab)return;
    api.registerCharacterTab(new api.models.HtmlTab({tabId:MODULE_ID+'-calligraphy',title:'Calligraphie',iconClass:'fa-solid fa-pen-nib',enabled:c=>isCalligraphe(c?.actor??c?.document),getData:c=>({actor:c?.actor??c?.document}),html:({actor})=>'<div data-calligraphy-root>'+render(actor)+'</div>',onRender:({app,data,tabContentsElement})=>wire(tabContentsElement?.querySelector('[data-calligraphy-root]'),app?.actor??app?.document??data?.actor)}),{includeAsDefaultTab:true});
    registered=true;
    Hooks.on('updateActor',a=>refresh(a));
    for(const type of ['Item','ActiveEffect'])for(const action of ['create','update','delete'])Hooks.on(action+type,doc=>{const a=documentActor(doc);if(a)refresh(a);});
    Hooks.on('updateToken',t=>{if(t.actor)refresh(t.actor);});
    Hooks.on('updateCombat',()=>refresh());
    Hooks.on('deleteCombat',()=>refresh());
}
Hooks.once('tidy5e-sheet.ready',register);
Hooks.once('ready',()=>register(game.modules.get('tidy5e-sheet')?.api));
