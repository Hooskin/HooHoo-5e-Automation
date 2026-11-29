import {MODULE_ID} from '../../../core/constants.mjs';
import {CATALOG,BOOK_URL,catalogEntry,capacity,knowledgeAllowance,preparationCost,normalizeName} from './catalog.mjs';
export const PACK=MODULE_ID+'.blue-mage';
const FLAG='azureJournal';
const locked=new Set();
export function blueClass(actor){return actor?.items?.find(i=>i.type==='class'&&i.system.identifier==='blue-mage');}
export function isBlueMage(actor){return actor?.type==='character'&&(!!blueClass(actor)||actor.items.some(i=>i.type==='feat'&&i.system.identifier==='azure-lore'));}
export function classLevel(actor){return Number(blueClass(actor)?.system.levels??0);}
export function castingAbility(actor){return blueClass(actor)?.system.spellcasting.ability||actor.system.attributes.spellcasting||'wis';}
export function preparedValue(){return CONFIG.DND5E.spellPreparationStates.prepared.value;}
export function isPrepared(item){return item.system.prepared===preparedValue()||item.system.prepared===CONFIG.DND5E.spellPreparationStates.always?.value;}
export function isMimicry(item){return !!catalogEntry(item)||typeof item?.getFlag?.(MODULE_ID,'blueMageMimicry')==='string';}
export function isBlueSpell(item){return item.type==='spell'&&(item.system.sourceItem==='class:blue-mage'||isMimicry(item));}
export function known(actor){return actor.items.filter(i=>isBlueSpell(i)&&(isMimicry(i)||i.system.level>0));}
export function budget(actor){return capacity(classLevel(actor),Number(actor.system.abilities[castingAbility(actor)]?.mod??0));}
export function settings(actor){return actor.getFlag(MODULE_ID,FLAG)??{};}
export async function openPreparation(actor){if(!isBlueMage(actor)||!actor.isOwner)return;await actor.setFlag(MODULE_ID,FLAG,{...settings(actor),open:true});}
function assertOwner(actor){if(!isBlueMage(actor)||!actor.isOwner)throw Error('Blue Mage owner required.');}
function assertGM(actor){assertOwner(actor);if(!game.user.isGM)throw Error('GM required.');}
async function exclusive(actor,fn){if(locked.has(actor.uuid))throw Error('Another journal operation is running.');locked.add(actor.uuid);try{return await fn();}finally{locked.delete(actor.uuid);}}
export function spellEligible(actor,item){if(isMimicry(item))return classLevel(actor)>=(catalogEntry(item)?.level??Number(item.getFlag(MODULE_ID,'mimicryLevel')??1));return item.system.level<=Math.min(9,Math.ceil(classLevel(actor)/2));}
export async function prepare(actor,ids){
    assertOwner(actor);
    return exclusive(actor,async()=>{
        if(!game.user.isGM&&!settings(actor).open)throw Error('Preparation changes require a completed long rest.');
        const list=known(actor),selected=list.filter(i=>ids.includes(i.id));
        if(new Set(ids).size!==selected.length||selected.some(i=>!spellEligible(actor,i)))throw Error('Invalid preparation selection.');
        const cost=preparationCost(selected.map(i=>({mimicry:isMimicry(i)})));
        if(cost>budget(actor))throw Error('Preparation capacity exceeded.');
        const unprepared=CONFIG.DND5E.spellPreparationStates.unprepared.value;
        const updates=list.map(i=>({_id:i.id,'system.prepared':ids.includes(i.id)?preparedValue():unprepared}));
        if(updates.length)await actor.updateEmbeddedDocuments('Item',updates);
        // Only touch the clearly identified Opo-opo effect; preserve other effects.
        for(const i of list.filter(i=>catalogEntry(i)?.id==='opo-opos-agility')){
            const effects=i.effects.filter(e=>e.name==='Opo-opo\'s Agility'||e.getFlag(MODULE_ID,'opoAgility'));
            if(effects.length)await i.updateEmbeddedDocuments('ActiveEffect',effects.map(e=>({_id:e.id,disabled:!ids.includes(i.id)})));
        }
        await actor.setFlag(MODULE_ID,FLAG,{...settings(actor),open:false});
    });
}
export async function migrate(actor){
    assertGM(actor);
    return exclusive(actor,async()=>{
        const updates=[];
        for(const i of actor.items.filter(i=>i.type==='spell'&&i.system.sourceItem==='class:blue-mage')){
            const entry=catalogEntry(i);if(!entry)continue;
            if(actor.items.some(other=>other.id!==i.id&&catalogEntry(other)?.id===entry.id))throw Error('Duplicate mimicry: '+entry.name);
            updates.push({_id:i.id,'system.identifier':entry.id,['flags.'+MODULE_ID+'.blueMageMimicry']:entry.id});
        }
        if(updates.length)await actor.updateEmbeddedDocuments('Item',updates);
        return updates.length;
    });
}
export async function learn(actor,id,reward=false){
    assertGM(actor);
    return exclusive(actor,async()=>{
        const entry=CATALOG.find(e=>e.id===id);
        if(!entry||classLevel(actor)<entry.level)throw Error('Level prerequisite not met.');
        if(known(actor).some(i=>catalogEntry(i)?.id===id))throw Error('Already recorded.');
        if(!reward&&known(actor).filter(i=>i.getFlag(MODULE_ID,'researchReward')!==true).length>=knowledgeAllowance(classLevel(actor)))throw Error('Level-up knowledge allowance reached. GM rewards are separate.');
        let data;
        if(entry.automated){
            const pack=game.packs.get(PACK),index=await pack?.getIndex({fields:['system.identifier']});
            const match=index?.find(i=>i.system.identifier===id);
            const doc=match&&await pack.getDocument(match._id);if(!doc)throw Error('Mimicry compendium unavailable.');
            data=doc.toObject();delete data._id;delete data._stats;delete data.folder;
        }else{
            data={name:entry.name,type:'spell',img:'icons/svg/book.svg',system:{identifier:id,sourceItem:'class:blue-mage',source:{book:'FFXIV5E',rules:'2014'},level:1,method:'spell',prepared:0,description:{value:'<p>Monstrous Mimicry — refer to the <a href="'+BOOK_URL+'">source book</a>. Manual resolution.</p>'},activities:{}},flags:{}};
        }
        data.system.prepared=CONFIG.DND5E.spellPreparationStates.unprepared.value;
        data.flags??={};data.flags[MODULE_ID]={...data.flags[MODULE_ID],blueMageMimicry:id,researchReward:reward};
        for(const e of data.effects??[])e.disabled=true;
        await actor.createEmbeddedDocuments('Item',[data]);
    });
}
export async function registerCustom(actor,itemId,minLevel){
    assertGM(actor);
    const item=actor.items.get(itemId);
    if(!item||item.type!=='spell'||item.system.sourceItem!=='class:blue-mage'||catalogEntry(item))throw Error('Choose an existing custom Blue Mage spell.');
    const id=normalizeName(item.name);if(!id||!Number.isInteger(minLevel)||minLevel<1||minLevel>20||classLevel(actor)<minLevel)throw Error('Invalid mimicry or unmet prerequisite.');
    if(known(actor).some(i=>i.id!==item.id&&(i.getFlag(MODULE_ID,'blueMageMimicry')===id||catalogEntry(i)?.id===id)))throw Error('Duplicate mimicry identifier.');
    await item.update({'system.identifier':id,['flags.'+MODULE_ID+'.blueMageMimicry']:id,['flags.'+MODULE_ID+'.mimicryLevel']:minLevel,['flags.'+MODULE_ID+'.researchReward']:true});
}
