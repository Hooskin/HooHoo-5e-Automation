import {MODULE_ID} from '../../core/constants.mjs';
import {FORMS,hiddenIds,shapeStats,overflowDamage,restoreHP,normalizeArtwork,artworkOverrides,activityForm} from './rules.mjs';
const KEY='dragonShape',CONFIG_KEY='dragonShapeConfig',EFFECT='dragonForm',ID='HooDragonShape01';
const lock=new Set(), recovery=new Set();
const getClass=a=>a?.items?.find(i=>i.type==='class'&&i.system.identifier==='dragon'&&i.system.source?.book==='MCII');
export const isDragonActor=a=>a?.type==='character'&&!!getClass(a)&&a.items.some(i=>i.type==='subclass'&&i.system.classIdentifier==='dragon'&&i.system.identifier==='gold-dragon'&&i.system.source?.book==='MCII');
export const isChangeShape=i=>i?.type==='feat'&&i.system.identifier==='change-shape'&&isDragonActor(i.actor)&&i.system.source?.book==='MCII';
const state=a=>a.getFlag(MODULE_ID,KEY);
const config=a=>a.getFlag(MODULE_ID,CONFIG_KEY)??{};
const managed=e=>e.getFlag(MODULE_ID,EFFECT)===true;
const feat=a=>a.items.find(isChangeShape);
const updateFlag=(k,v)=>'flags.'+MODULE_ID+'.'+k;
const change=(key,type,value,priority=80,phase='initial')=>({key,type,value,priority,phase,conditions:'{}',replacement:''});
const distance=(a,n,units=a.system.attributes.movement.units)=>units&&units!=='ft'?dnd5e.utils.convertLength(n,'ft',{to:units,legacy:false}).value:n;
export function formEffect(a,form){
    const cls=getClass(a),level=Number(cls.system.levels),s=shapeStats(form,level),item=feat(a),cfg=config(a);
    const subs=a.items.filter(i=>i.type==='subclass'&&i.system.classIdentifier==='dragon').map(i=>i.id);
    const hide=hiddenIds(a.items,form,cls.id,subs);
    const changes=hide.map(id=>change('items.hidden','add',id,10));
    for(const k of ['walk','fly','climb','swim','burrow'])changes.push(change('system.attributes.movement.speeds.'+k,'override',String(distance(a,k==='walk'?s.walk:k==='fly'?s.fly:0))));
    changes.push(change('system.traits.size','override',s.size));
    // Native token effect overrides, rather than writing permanent dimensions to placed tokens.
    for(const key of ['width','height','depth'])changes.push(change('token.'+key,'override',s.tokenSize,90));
    changes.push(change('system.attributes.senses.ranges.darkvision','override',distance(a,s.darkvision,a.system.attributes.senses.units)));
    if(s.physical!==null){
        for(const ability of ['str','dex','con'])changes.push(change('system.abilities.'+ability+'.value','override',s.physical,90));
        changes.push(change('system.attributes.hp.max','override',s.hpMax,90));
        changes.push(change('system.traits.dr.value','subtract','fire'));
        changes.push(change('system.traits.di.value','subtract','fire'));
    }else{
        changes.push(change('system.attributes.ac.override','override',14+Number(a.system.attributes.prof),90));
        if(s.fire==='immune'){changes.push(change('system.traits.dr.value','subtract','fire'));changes.push(change('system.traits.di.value','add','fire'));}
        else changes.push(change('system.traits.dr.value','add','fire'));
    }
    // Keep the Tabaxi item itself (its advancement and proficiencies); prevent its climb transfer from overriding the form.
    // The ring subject is independent of token.texture.src. Preserve all other ring settings.
    for(const [key,value] of Object.entries(artworkOverrides(cfg[form])))changes.push(change(key,'override',value,90));
    return {_id:ID,name:FORMS[form],type:'base',img:!item?.img||item.img==='icons/svg/dragon.svg'?'icons/svg/book.svg':item.img,origin:item?.uuid,transfer:false,disabled:false,
        duration:{value:null,units:'seconds',expiry:null},system:{magical:false,changes},
        flags:{[MODULE_ID]:{[EFFECT]:true,form,revision:1}}};
}
async function upsertEffect(a,form){
    const data=formEffect(a,form),old=a.effects.filter(managed);
    const current=old.find(e=>e.id===ID)??old[0];
    const dup=old.filter(e=>e.id!==current?.id);
    if(dup.length)await a.deleteEmbeddedDocuments('ActiveEffect',dup.map(e=>e.id));
    if(current){const {_id,...update}=data;await current.update(update);}
    else{
        if(a.effects.get(ID))throw Error('Dragon form effect ID collision');
        await a.createEmbeddedDocuments('ActiveEffect',[data],{keepId:true});
    }
}
function notify(a,form){ui.notifications.info(a.name+' — '+FORMS[form]);}
export async function changeForm(a,form,{overflow=0,quiet=false}={}){
    if(!isDragonActor(a)||!a.isOwner||!feat(a)||!Object.hasOwn(FORMS,form))throw Error('Dragon Change Shape requires an owned Monster Classes II Dragon.');
    if(lock.has(a.uuid))return false;
    lock.add(a.uuid);
    try{
        const before=state(a),hp=a.system.attributes.hp;
        const previous=before?.form;
        if(previous===form){await upsertEffect(a,form);return true;}
        if(previous==='commoner'&&!Number.isFinite(before?.dragonHP))throw Error('Missing stored dragon HP. Ask the GM to recover the form manually.');
        if(!previous&&hp.value<=0)throw Error('Cannot initialize a dragon form at 0 HP.');
        const dragonHP=previous==='commoner'?before.dragonHP:hp.value;
        const next={form,dragonHP:form==='commoner'?dragonHP:null};
        // Save the original HP before entering the temporary pool. Do not touch spell slots, uses, base abilities or inventory.
        if(form==='commoner'){
            await a.update({[updateFlag(KEY)]:next,'system.attributes.hp.value':4},{hooDragonShape:true});
            await upsertEffect(a,form);
        }else{
            await upsertEffect(a,form);
            const value=previous==='commoner'?Math.min(a.system.attributes.hp.max,restoreHP(dragonHP,overflow)):Math.min(a.system.attributes.hp.max,hp.value);
            await a.update({[updateFlag(KEY)]:next,'system.attributes.hp.value':value},{hooDragonShape:true});
        }
        if(!quiet)notify(a,form);
        return true;
    }finally{lock.delete(a.uuid);}
}
export async function configureDragon(a,images){
    if(!game.user.isGM||!isDragonActor(a)||!a.isOwner)throw Error('GM and Monster Classes II Dragon required.');
    const next={...config(a)};
    for(const k of Object.keys(FORMS))if(Object.hasOwn(images??{},k))next[k]=normalizeArtwork(images[k]);
    await a.setFlag(MODULE_ID,CONFIG_KEY,next);
    if(state(a)?.form)await upsertEffect(a,state(a).form);
}
export async function use({document:item,workflow:w}){
    if(!isChangeShape(item)||w?.item?.uuid!==item.uuid)return;
    const form=activityForm(w.activity);
    if(!form){
        ui.notifications.warn('HooHoo: unrecognized Change Shape activity. Check the automation.');
        console.warn('HooHoo | Change Shape: unrecognized activity',w.activity?.id,w.activity?.identifier,w.activity?.visibility?.identifier);
        return;
    }
    try{await changeForm(item.actor,form);}
    catch(error){console.error('HooHoo | Change Shape failed',error);ui.notifications.error('Change Shape failed: '+error.message);throw error;}
}
export const dragonMacros=[{source:MODULE_ID,identifier:'dragon-change-shape',rules:'2014',roll:[{pass:'itemRollFinished',macro:use,priority:50}]}];
const report=e=>console.error('HooHoo | Dragon Change Shape',e);
function writer(a,userId){return userId===game.user.id&&a.isOwner;}
async function recheck(a){
    if(!isDragonActor(a)||!feat(a)||!state(a)?.form||lock.has(a.uuid))return;
    lock.add(a.uuid);try{await upsertEffect(a,state(a).form);}finally{lock.delete(a.uuid);}
}
// Tidy Quadrone constructs its own item partitions and does not consistently consult Item.isHidden.
export function filterDragonSheet(a,context){
    if(!isDragonActor(a)||!state(a)?.form)return;
    const effect=a.effects.find(e=>managed(e)&&e.active);
    if(!effect)return;
    const hidden=new Set(effect.system.changes.filter(c=>c.key==='items.hidden').map(c=>c.value));
    const visible=i=>!hidden.has(i?.item?.id??i?.id);
    for(const key of ['features','inventory','actions','sheetTabSections']){
        if(!Array.isArray(context[key]))continue;
        for(const section of context[key]){
            if(Array.isArray(section.items))section.items=section.items.filter(visible);
            if(Array.isArray(section.activities))section.activities=section.activities.filter(visible);
        }
    }
    for(const id of hidden)if(context.itemContext?.[id])context.itemContext[id].includeInCharacterSheetTab=false;
}
export function registerDragonHooks(){
    Hooks.on('tidy5e-sheet.prepareSheetContext',(a,app,context)=>filterDragonSheet(a,context));
    // Native D&D5e damage path reports the uncapped damage amount. Persist excess in the same HP update.
    Hooks.on('dnd5e.preApplyDamage',(a,amount,updates)=>{
        if(!isDragonActor(a)||state(a)?.form!=='commoner'||!a.isOwner||amount<=0)return;
        const hp=a.system.attributes.hp;
        if(updates['system.attributes.hp.value']<=0)updates[updateFlag(KEY)+'.overflow']=overflowDamage(amount,hp.temp,hp.value);
    });
    Hooks.on('updateActor',(a,changes,options,userId)=>{
        if(!writer(a,userId)||options.hooDragonShape||!isDragonActor(a)||state(a)?.form!=='commoner'||lock.has(a.uuid))return;
        const value=foundry.utils.getProperty(changes,'system.attributes.hp.value')??changes['system.attributes.hp.value'];
        if(value==null||a.system.attributes.hp.value>0||recovery.has(a.uuid))return;
        const overflow=state(a)?.overflow;
        recovery.add(a.uuid);
        changeForm(a,'dragon',{overflow:Number.isFinite(overflow)?overflow:Math.max(0,-Number(value))}).then(()=>{
            if(!Number.isFinite(overflow)&&Number(value)>=0)ui.notifications.warn('Commoner reverted. Check excess damage manually if the damage workflow capped HP at zero.');
        }).catch(report).finally(()=>recovery.delete(a.uuid));
    });
    const onItem=(i,options,userId)=>{if(i.actor&&writer(i.actor,userId)&&state(i.actor)?.form)recheck(i.actor).catch(report);};
    Hooks.on('createItem',onItem);Hooks.on('deleteItem',onItem);
    Hooks.on('updateItem',(i,changes,options,userId)=>{
        if(['system.levels','system.identifier','system.source','flags.dnd5e.advancementOrigin'].some(k=>Object.hasOwn(changes,k)||foundry.utils.hasProperty(changes,k)))onItem(i,options,userId);
    });
    // D&D5e skips hidden items at rest; restore ordinary recoverAll SR/LR uses for our hidden features, not unrelated hidden items.
    Hooks.on('dnd5e.restCompleted',(a,result,restConfig)=>{
        if(!a.isOwner||!isDragonActor(a)||state(a)?.form!=='commoner')return;
        const effect=a.effects.find(managed);if(!effect)return;
        const hidden=new Set(effect.system.changes.filter(c=>c.key==='items.hidden').map(c=>c.value));
        const periods=restConfig?.type==='long'?['sr','lr']:['sr'];
        const updates=a.items.filter(i=>hidden.has(i.id)&&i.system.uses?.spent>0&&i.system.uses.recovery?.some(r=>periods.includes(r.period)&&r.type==='recoverAll')).map(i=>({_id:i.id,'system.uses.spent':0}));
        if(updates.length)a.updateEmbeddedDocuments('Item',updates).catch(report);
    });
    Hooks.once('ready',()=>{
        if(game.user.isGM&&game.users.activeGM?.id===game.user.id)for(const a of game.actors){
            if(!isDragonActor(a))continue;
            const item=feat(a);
            // Repair only the missing icon introduced by HooHoo's own CAT record.
            const repair=item?.img==='icons/svg/dragon.svg'&&item.flags.cat?.automation?.source===MODULE_ID
                ?item.update({img:'icons/svg/book.svg'}):Promise.resolve();
            repair.then(()=>{if(state(a)?.form)return recheck(a);}).catch(report);
        }
    });
}
