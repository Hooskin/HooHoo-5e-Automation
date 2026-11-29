import {combatMimicryMacros} from './combat-mimicries.mjs';
import {passiveMacro} from './passives.mjs';
import {syncOpo} from './opo-passive.mjs';
import {MODULE_ID} from '../../../core/constants.mjs';
import {blueClass,isBlueMage,isPrepared,isMimicry,castingAbility,classLevel,openPreparation} from './journal.mjs';
const U=()=>globalThis.cat.utils;
const ref=id=>({source:MODULE_ID,identifier:'blue-mage-'+id,rules:'2014'});
const pass=(pass,macro,priority=50)=>({pass,macro,priority});
const macro=(id,descriptor)=>({...ref(id),...descriptor});
const owner=a=>U().queryUtils.firstOwner(a,true);
const targets=w=>w.targets?.documents??[];
const tokenOf=a=>U().actorUtils.getFirstToken(a);
const dc=a=>8+Number(a.system.attributes.prof)+Number(a.system.abilities[castingAbility(a)].mod);
const flag=(d,k)=>d.getFlag(MODULE_ID,k);
const stamp=t=>{const c=t?.combatant?.combat;return c?.started?c.id+':'+c.round+':'+c.turn:undefined;};
const own=(item,w)=>item?.actor&&isBlueMage(item.actor)&&w.item?.uuid===item.uuid&&isPrepared(item);
function guard({document:item}) {
    if(!isBlueMage(item?.actor)||!isPrepared(item)){ui.notifications.warn('This mimicry must be attuned in the Azure Research Journal.');return true;}
}
async function pom({document:item,workflow}){
    if(!own(item,workflow))return;
    const t=targets(workflow)[0],source=tokenOf(item.actor);
    if(targets(workflow).length!==1||!t?.actor||!source||!U().tokenUtils.isWithinDistance(source,t,30))return;
    const remaining=Number(item.system.uses.value);
    if(!Number.isInteger(remaining)||remaining<1)return;
    const options=Array.from({length:remaining},(_,i)=>({value:String(i+1),label:String(i+1)+' HP'}));
    const amount=Number(await U().dialogUtils.selectDialog(item.name,'Choose healing from your remaining pool.',{label:'Hit points',name:'hp',options:{options}},{userId:owner(item.actor)}));
    if(!Number.isInteger(amount)||amount<1||amount>Number(item.system.uses.value))return;
    if(!await U().documentUtils.update(item,{'system.uses.spent':item.system.uses.spent+amount}))return;
    await U().workflowUtils.applyDamage([t],-amount,'healing');
}
function sonicGuard({document:item}){
    if(guard({document:item}))return true;
    const token=tokenOf(item.actor),s=stamp(token);
    if(s&&classLevel(item.actor)<5&&flag(item,'sonicTurn')===s){ui.notifications.warn('Sonic Boom: already used this turn.');return true;}
}
async function sonicConfig({document:item,workflow}){
    if(!own(item,workflow))return;
    const a=item.actor,slots=Object.entries(a.system.spells).filter(([k,v])=>/^spell[1-9]$/.test(k)&&v.value>0&&v.max>0);
    if(!slots.length)return;
    const options=[{value:'none',label:'No spell slot'},...slots.map(([k,v])=>({value:k,label:'Level '+k.slice(5)+' slot ('+v.value+' remaining)'}))];
    const k=await U().dialogUtils.selectDialog(item.name,'Optionally empower this attack with a spell slot.',{label:'Spell slot',name:'slot',options:{options}},{userId:owner(a)});
    if(!slots.some(([id])=>id===k)||a.system.spells[k].value<1)return;
    if(!await U().documentUtils.update(a,{['system.spells.'+k+'.value']:a.system.spells[k].value-1}))return;
    workflow.tracker?.advantage?.add('blue-mage-sonic-boom',item.name);
    U().workflowUtils.setWorkflowProperty(workflow,'hoohooSonicSlot',Number(k.slice(5)));
}
async function sonicDamage({document:item,workflow}){
    if(!own(item,workflow))return;
    const n=U().workflowUtils.getWorkflowProperty(workflow,'hoohooSonicSlot');
    if(Number.isInteger(n)&&n>0)await U().workflowUtils.bonusDamage(workflow,(n*2)+'d6',{damageType:'thunder',source:item.name});
}
async function sonicEnd({document:item,workflow}){
    if(!own(item,workflow))return;
    const s=stamp(workflow.token?.document);if(s)await U().documentUtils.update(item,{['flags.'+MODULE_ID+'.sonicTurn']:s});
}
async function shriek({document:item,workflow}){
    if(!own(item,workflow))return;
    const source=tokenOf(item.actor);if(!source)return;
    for(const t of targets(workflow)){
        if(!t.actor||t.actor.uuid===item.actor.uuid||!U().tokenUtils.isWithinDistance(source,t,20)||t.actor.statuses.has('deafened'))continue;
        const a=t.actor,immune=a.effects.some(e=>flag(e,'shriekImmunity')===item.actor.uuid&&!e.disabled);
        const roll=await U().rollUtils.requestRoll(a,'save','cha',{rollDC:dc(item.actor)});
        if(!roll)continue;
        if(roll.total>=dc(item.actor)){await immunity(item,a);continue;}
        const statuses=['deafened',...(!immune?['frightened']:[])].filter(s=>!U().actorUtils.checkTrait(a,'ci',s));
        if(!statuses.length)continue;
        await U().effectUtils.createEffects(a,[{name:'Mandragora’s Shriek',img:item.img,origin:item.uuid,transfer:false,statuses,duration:{rounds:10,seconds:60},flags:{[MODULE_ID]:{shriekSource:item.actor.uuid,shriekDC:dc(item.actor)},cat:{macros:{combat:[ref('shriek-effect')]}}}}]);
    }
}
async function immunity(item,actor){
    if(actor.effects.some(e=>flag(e,'shriekImmunity')===item.actor.uuid&&!e.disabled))return;
    await U().effectUtils.createEffects(actor,[{name:'Shriek — Fear Immunity',img:item.img,origin:item.uuid,transfer:false,duration:{seconds:3600},flags:{[MODULE_ID]:{shriekImmunity:item.actor.uuid}}}]);
}
async function repeat({document:effect}){
    const item=await fromUuid(effect.origin),a=effect.parent,threshold=flag(effect,'shriekDC');
    if(!item||!Number.isFinite(threshold))return;
    const r=await U().rollUtils.requestRoll(a,'save','cha',{rollDC:threshold});
    if(r&&r.total>=threshold){await U().documentUtils.deleteDocument(effect);await immunity(item,a);}
}
async function opoSync({document:item}){
    await syncOpo(item.actor);
}
async function libra({document:item,workflow}){
    if(!isBlueMage(item.actor)||workflow.item?.uuid!==item.uuid||targets(workflow).length!==1)return;
    const t=targets(workflow)[0],a=item.actor,b=t.actor;if(!b)return;
    if(workflow.token?.document?.combatant?.combat?.started){ui.notifications.warn('Libra requires one minute outside combat in this revision.');return;}
    const stats=[['Strength',a.system.abilities.str.value,b.system.abilities.str.value],['Dexterity',a.system.abilities.dex.value,b.system.abilities.dex.value],['Constitution',a.system.abilities.con.value,b.system.abilities.con.value],['Armor Class',a.system.attributes.ac.value,b.system.attributes.ac.value],['Current HP',a.system.attributes.hp.value,b.system.attributes.hp.value],['Class levels',a.system.details.level,b.type==='character'?b.system.details.level:undefined]];
    const options=stats.map(([name],i)=>({value:String(i),label:name}));
    const selected=[];
    for(let i=0;i<2;i++){
        const v=await U().dialogUtils.selectDialog(item.name,'Choose comparison '+(i+1)+' of 2.',{label:'Characteristic',name:'stat',options:{options:options.filter(o=>!selected.includes(Number(o.value)))}},{userId:owner(a)});
        if(v==null||v===''||!options.some(o=>o.value===v)||selected.includes(Number(v)))return;
        selected.push(Number(v));
    }
    const lines=selected.map(i=>{const [name,x,y]=stats[i];return name+': '+(!Number.isFinite(x)||!Number.isFinite(y)?'not applicable':y===x?'equal':y>x?'superior':'inferior');});
    const whisper=[...new Set([owner(a),...game.users.filter(u=>u.isGM).map(u=>u.id)].filter(Boolean))];
    await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:'<p><strong>Libra</strong></p><p>'+lines.join('<br>')+'</p>',whisper});
}
async function longRest({document:item}){if(isBlueMage(item.actor))await openPreparation(item.actor);}
export const blueMageMacros=[
    passiveMacro,
    ...combatMimicryMacros,
    macro('moogles-pom-cure',{roll:[pass('itemPreTargeting',guard),pass('itemRollFinished',pom)]}),
    macro('zus-sonic-boom',{roll:[pass('itemPreTargeting',sonicGuard),pass('itemAttackRollConfig',sonicConfig),pass('itemDamageRollBonuses',sonicDamage),pass('itemRollFinished',sonicEnd)]}),
    macro('mandragoras-shriek',{roll:[pass('itemPreTargeting',guard),pass('itemRollFinished',shriek)]}),
    macro('shriek-effect',{combat:[pass('actorTurnEnd',repeat)]}),
    macro('opo-opos-agility',{item:[pass('medkit',opoSync),pass('updated',opoSync),pass('created',opoSync)]}),
    macro('libra',{roll:[pass('itemRollFinished',libra)]}),
    macro('azure-lore',{rest:[pass('actorLong',longRest)]})
];
