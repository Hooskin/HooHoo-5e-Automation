import {syncOpo,inspectSkillPassives} from '../automations/classes/blue-mage/opo-passive.mjs';
import {syncPassives} from '../automations/classes/blue-mage/passives.mjs';
import {MODULE_ID} from '../core/constants.mjs';
import {CATALOG,BOOK_URL,catalogEntry,knowledgeAllowance,preparationCost} from '../automations/classes/blue-mage/catalog.mjs';
import {isBlueMage,classLevel,known,budget,isPrepared,isMimicry,settings,spellEligible,prepare,migrate,learn,openPreparation,registerCustom} from '../automations/classes/blue-mage/journal.mjs';
const TAB=MODULE_ID+'-azure-journal';
let registered=false;
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const actorOf=c=>c?.actor??c?.document;
const btn=(action,label,id='',disabled=false)=>'<button type="button" data-azure-action="'+action+'" data-id="'+esc(id)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
const draft=new Map(), filters=new Map(), saving=new Set();
function render(actor){
    if(!isBlueMage(actor))return '';
    const items=known(actor),cap=budget(actor),level=classLevel(actor),canEdit=actor.isOwner&&(game.user.isGM||settings(actor).open);
    const applied=new Set(items.filter(isPrepared).map(i=>i.id));
    const chosen=draft.get(actor.uuid)??applied;
    const pending=items.filter(i=>chosen.has(i.id)!==applied.has(i.id)).length;
    const dirty=pending>0||[...chosen].some(id=>!items.some(i=>i.id===id));
    const busy=saving.has(actor.uuid);
    const invalid=items.some(i=>chosen.has(i.id)&&!spellEligible(actor,i))||[...chosen].some(id=>!items.some(i=>i.id===id));
    const used=preparationCost(items.filter(i=>chosen.has(i.id)).map(i=>({mimicry:isMimicry(i)})));
    const gm=game.user.isGM&&actor.isOwner;
    const filter=filters.get(actor.uuid)??{q:'',eligible:false};
    const list=CATALOG.filter(e=>(!filter.eligible||e.level<=level)&&e.name.toLowerCase().includes(filter.q.toLowerCase()));
    const row=i=>{const mimic=isMimicry(i),entry=catalogEntry(i),prepared=isPrepared(i),selected=chosen.has(i.id),changed=selected!==prepared;
        const status=changed?(selected?'Pending activation':'Pending removal'):prepared?(mimic?'Attuned':'Prepared'):(mimic?'Not attuned':'Not prepared');
        return '<div class="azure-row'+(changed?' azure-row-pending':'')+'"><div><button type="button" class="azure-name" data-azure-action="sheet" data-id="'+esc(i.id)+'">'+esc(i.name)+'</button><small>'+ (mimic?'Mimicry · 2':'Spell · 1')+' · '+(entry?.passive?(entry.automated?'Passive effect':'Partial automation'):entry?.partial?'Partial automation':entry?.automated?'CAT automation':mimic?'Manual':'Native')+(i.system.uses?.max>0?' · '+esc(i.system.uses.value)+' / '+esc(i.system.uses.max):'')+'</small><span class="azure-state '+(changed?'azure-state-pending':prepared?'azure-state-active':'')+'">'+esc(status)+'</span></div><input aria-label="Prepare '+esc(i.name)+'" type="checkbox" data-azure-prepare="'+esc(i.id)+'" '+(chosen.has(i.id)?'checked ':'')+(!canEdit||busy||(!chosen.has(i.id)&&(!spellEligible(actor,i)||used+(mimic?2:1)>cap))?'disabled':'')+'>'+(prepared&&i.system.activities?.size?btn('use','Use',i.id,!actor.isOwner):'')+'</div>';};
    return '<div class="hoohoo-azure"><header><i class="fa-solid fa-book-open"></i><div><h2>Azure Research Journal</h2><small>Blue Mage · Level '+level+'</small></div><a href="'+BOOK_URL+'" target="_blank" rel="noopener">Source book</a></header>'+
    '<div class="azure-metrics"><div><small>Preparation</small><strong class="'+(used>cap?'azure-over':'')+'">'+used+' / '+cap+'</strong><progress max="'+cap+'" value="'+Math.min(cap,used)+'"></progress></div><div><small>Level-up knowledge</small><strong>'+items.filter(i=>i.getFlag(MODULE_ID,'researchReward')!==true).length+' / '+knowledgeAllowance(level)+'</strong><small>GM rewards are additional.</small></div></div>'+
    '<section class="azure-preparation-bar'+(dirty?' azure-preparation-dirty':'')+'" aria-label="Preparation controls">'+
    '<div class="azure-preparation-status" role="status"><strong>'+ (busy?'Saving preparation…':dirty?'Unsaved preparation changes': 'Preparation saved')+'</strong><small>'+
    (busy?'Applying your selected spells and Mimicries.':dirty?'Selections are not active until you apply them.':canEdit?'Select spells and Mimicries, then apply your preparation.':'Preparation unlocks after a long rest.')+'</small></div>'+
    (canEdit?'<button type="button" class="azure-apply" data-azure-action="apply" '+(busy||used>cap||invalid?'disabled':'')+'><i class="fa-solid fa-check" aria-hidden="true"></i> '+(busy?'Applying…':'Apply preparation'+(dirty?' ('+pending+')':''))+'</button>'+
    (dirty?btn('reset','Discard changes','',busy):''):'')+
    (invalid||used>cap?'<small class="azure-over">Resolve invalid selections or preparation capacity before applying.</small>':'')+'</section>'+
    (gm?'<div class="azure-actions azure-gm-actions"><small>GM tools</small>'+btn('unlock','Open preparation','',busy)+btn('migrate','Recognize existing Mimicries','',busy)+btn('repair','Repair passive effects','',busy)+'</div>':'')+
    '<h3>Known Mimicries <span>'+items.filter(isMimicry).length+'</span></h3>'+ (items.filter(isMimicry).map(row).join('')||'<p>No mimicries recorded.</p>')+
    '<h3>Known Spells</h3>'+(items.filter(i=>!isMimicry(i)).map(row).join('')||'<p>No leveled Blue Mage spells recorded.</p>')+
    '<h3>Book catalogue <span>'+CATALOG.length+'</span></h3><div class="azure-filters"><input type="search" placeholder="Search mimicries" data-azure-search value="'+esc(filter.q)+'"><label><input type="checkbox" data-azure-eligible '+(filter.eligible?'checked':'')+'> Eligible only</label></div>'+
    '<div class="azure-catalog">'+list.map(e=>{const owned=items.some(i=>catalogEntry(i)?.id===e.id);return '<div class="azure-row"><div><strong>'+esc(e.name)+'</strong><small>Level '+e.level+' · '+esc(e.category)+' · '+(e.passive?esc(e.automationNote):e.partial?'Partial automation':e.automated?'CAT automation':'Manual reference')+'</small></div>'+(owned?'<span>Known</span>':gm?btn('learn','Record',e.id,e.level>level)+btn('reward','Reward',e.id,e.level>level):'<span>'+(e.level>level?'Locked':'Available')+'</span>')+'</div>';}).join('')+'</div>'+
    (gm?'<h3>Custom Mimicry</h3><p>Register an existing Blue Mage spell as a custom reward; its activities are preserved.</p><div class="azure-actions"><select data-azure-custom>'+items.filter(i=>!isMimicry(i)).map(i=>'<option value="'+esc(i.id)+'">'+esc(i.name)+'</option>').join('')+'</select><input type="number" min="1" max="20" value="1" data-azure-min aria-label="Minimum level">'+btn('custom','Register')+'</div>':'')+'</div>';
}
function wire(root,actor){
    if(!root||!isBlueMage(actor))return;
    const repaint=()=>{root.innerHTML=render(actor);wire(root,actor);};
    root.onclick=async ev=>{
        const b=ev.target.closest('[data-azure-action]');if(!b||b.disabled)return;
        const {azureAction:action,id}=b.dataset;
        try{
            if(action==='sheet'){actor.items.get(id)?.sheet.render(true);return;}
            if(action==='use'){const item=actor.items.get(id);if(!actor.isOwner||!item||!isPrepared(item))return;const acts=[...item.system.activities];if(acts.length===1)await acts[0].use();else item.sheet.render(true);return;}
            if(action==='repair'&&game.user.isGM&&actor.isOwner){await syncOpo(actor);await syncPassives(actor);console.log('HooHoo | Azure diagnostic',inspectSkillPassives(actor));ui.notifications.info('Azure passive effects reconciled. Diagnostic in console.');}
            if(action==='reset'){draft.delete(actor.uuid);}
            if(action==='apply'){
                if(saving.has(actor.uuid))return;
                const selection=[...(draft.get(actor.uuid)??new Set(known(actor).filter(isPrepared).map(i=>i.id)))];
                saving.add(actor.uuid);repaint();
                try{
                    await prepare(actor,selection);
                    draft.delete(actor.uuid);
                    ui.notifications.info('Preparation applied. Selected Mimicries are now attuned.');
                }finally{saving.delete(actor.uuid);repaint();}
                return;
            }
            if(action==='unlock')await openPreparation(actor);
            if(action==='migrate'){const n=await migrate(actor);ui.notifications.info(n+' mimicries recognized. Apply matching CAT automations in Medkit.');}
            if(action==='learn'||action==='reward')await learn(actor,id,action==='reward');
            if(action==='custom')await registerCustom(actor,root.querySelector('[data-azure-custom]')?.value,Number(root.querySelector('[data-azure-min]')?.value));
            repaint();
        }catch(error){ui.notifications.warn(error.message);console.error('Azure Journal',error);}
    };
    root.onchange=ev=>{
        const el=ev.target;
        if(el.matches('[data-azure-prepare]')){
            if(saving.has(actor.uuid))return;
            const set=new Set(draft.get(actor.uuid)??known(actor).filter(isPrepared).map(i=>i.id));
            if(el.checked)set.add(el.dataset.azurePrepare);else set.delete(el.dataset.azurePrepare);
            draft.set(actor.uuid,set);repaint();
        }else if(el.matches('[data-azure-eligible]')){filters.set(actor.uuid,{...filters.get(actor.uuid),q:filters.get(actor.uuid)?.q??'',eligible:el.checked});repaint();}
    };
    root.oninput=ev=>{
        if(!ev.target.matches('[data-azure-search]'))return;
        const q=ev.target.value,pos=ev.target.selectionStart;
        filters.set(actor.uuid,{...filters.get(actor.uuid),q});repaint();const next=root.querySelector('[data-azure-search]');next?.focus();next?.setSelectionRange(pos,pos);
    };
}
export function registerTidy(api){
    if(registered||!api?.models?.HtmlTab||!api.registerCharacterTab)return;
    api.registerCharacterTab(new api.models.HtmlTab({tabId:TAB,title:'Azure',iconClass:'fa-solid fa-book-open',enabled:ctx=>isBlueMage(actorOf(ctx)),getData:ctx=>({actor:actorOf(ctx)}),html:({actor})=>'<div data-azure-root>'+render(actor)+'</div>',onRender:({app,data,tabContentsElement})=>{const actor=app?.actor??app?.document??actorOf(data);const root=tabContentsElement?.querySelector('[data-azure-root]');if(root&&isBlueMage(actor))wire(root,actor);}}),{includeAsDefaultTab:true});
    registered=true;
}
Hooks.once('tidy5e-sheet.ready',registerTidy);
Hooks.once('ready',()=>registerTidy(game.modules.get('tidy5e-sheet')?.api));
