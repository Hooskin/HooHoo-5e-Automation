import {MODULE_ID} from '../../../core/constants.mjs';
import {catalogEntry} from './catalog.mjs';
const KEY='opoPassive';
const EFFECT_ID='HooBlueOpoActor1';
const SKILL_KEYS=['system.skills.ath.value','system.skills.acr.value'];
const jobs=new Map();

export function isOpo(item){
    return item?.type==='spell' && item.system.sourceItem==='class:blue-mage' &&
        catalogEntry(item)?.id==='opo-opos-agility';
}
const hasClass=actor=>actor?.type==='character'&&actor.items.some(i=>i.type==='class'&&i.system.identifier==='blue-mage');
const attuned=item=>{
    const states=CONFIG.DND5E.spellPreparationStates;
    return item.system.prepared===states.prepared.value||item.system.prepared===states.always?.value;
};
const managed=e=>e.getFlag(MODULE_ID,KEY)===true;
// Only disable the old Opo effect, never unrelated or mixed-purpose effects.
export function isLegacyOpoEffect(e){
    if(e.getFlag(MODULE_ID,'opoAgility')===true)return true;
    const changes=e.system?.changes??[];
    return /^opo[- ]opo['’]s agility$/i.test(e.name)&&changes.length===2&&
        SKILL_KEYS.every(k=>changes.some(c=>c.key===k))&&!(e.statuses?.size);
}
export function passiveData(item){
    return {_id:EFFECT_ID,name:"Opo-opo's Agility",type:'base',img:item.img||'icons/svg/wing.svg',
        transfer:false,disabled:false,origin:item.uuid,duration:{value:null,units:'seconds',expiry:null},
        system:{magical:true,origin:{item:item.uuid},changes:SKILL_KEYS.map(key=>({
            key,type:'upgrade',value:1,phase:'initial',priority:40,conditions:'{}',replacement:''
        }))},flags:{[MODULE_ID]:{[KEY]:true,sourceItem:item.uuid}}};
}
async function reconcile(actor){
    if(!actor?.isOwner||actor.type!=='character')return;
    const items=actor.items.filter(isOpo);
    const active=hasClass(actor)?items.find(attuned):undefined;
    const effects=actor.effects.filter(managed);
    if(!items.length&&!effects.length)return;
    for(const i of items){
        const legacy=i.effects.filter(e=>!e.disabled&&isLegacyOpoEffect(e));
        if(legacy.length)await i.updateEmbeddedDocuments('ActiveEffect',legacy.map(e=>({_id:e.id,disabled:true})));
    }
    if(!active){
        if(effects.length)await actor.deleteEmbeddedDocuments('ActiveEffect',effects.map(e=>e.id));
        return;
    }
    // A stable embedded ID makes repeated synchronization idempotent.
    const current=effects.find(e=>e.id===EFFECT_ID);
    const duplicates=effects.filter(e=>e.id!==EFFECT_ID);
    if(duplicates.length)await actor.deleteEmbeddedDocuments('ActiveEffect',duplicates.map(e=>e.id));
    const data=passiveData(active);
    if(current){
        const changes=current.system.changes??[];
        const valid=current.type==='base'&&!current.disabled&&!current.duration?.expired&&
            current.duration?.expiry==null&&current.duration?.value==null&&
            current.getFlag(MODULE_ID,'sourceItem')===active.uuid&&changes.length===2&&
            SKILL_KEYS.every(key=>changes.some(c=>c.key===key&&c.type==='upgrade'&&Number(c.value)===1&&c.phase==='initial'));
        if(!valid)await current.update(data);
    }else{
        // Do not overwrite an unrelated effect, even in the unlikely case of an ID collision.
        if(actor.effects.get(EFFECT_ID))throw Error('Opo-opo passive effect ID collision.');
        await actor.createEmbeddedDocuments('ActiveEffect',[data],{keepId:true});
    }
}
export function syncOpo(actor){
    if(!actor?.isOwner)return Promise.resolve();
    const key=actor.uuid;
    const task=(jobs.get(key)??Promise.resolve()).catch(()=>{}).then(()=>reconcile(actor));
    jobs.set(key,task);
    return task.finally(()=>{if(jobs.get(key)===task)jobs.delete(key);});
}
const report=error=>console.error('HooHoo | Opo-opo passive',error);
export function registerOpoHooks(){
    const changed=(item,options,userId)=>{
        if(userId!==game.user.id||!item.actor)return;
        if(isOpo(item)||item.type==='class'&&item.system.identifier==='blue-mage')syncOpo(item.actor).catch(report);
    };
    Hooks.on('createItem',changed);
    Hooks.on('deleteItem',changed);
    Hooks.on('updateItem',(item,changes,options,userId)=>{
        if(!foundry.utils.hasProperty(changes,'system.prepared')&&!Object.hasOwn(changes,'system.prepared')&&
            !foundry.utils.hasProperty(changes,'system.identifier')&&!Object.hasOwn(changes,'system.identifier')&&
            !foundry.utils.hasProperty(changes,'system.sourceItem')&&!Object.hasOwn(changes,'system.sourceItem'))return;
        changed(item,options,userId);
    });
    // Repair the existing world actors once on the active GM, without changing their prepared selections.
    Hooks.once('ready',()=>{
        if(!game.user.isGM||game.users.activeGM?.id!==game.user.id)return;
        for(const actor of game.actors)if(actor.type==='character'&&(actor.items.some(isOpo)||actor.effects.some(managed)))syncOpo(actor).catch(report);
    });
}
