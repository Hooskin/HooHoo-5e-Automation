import {MODULE_ID} from '../../../core/constants.mjs';
import {blueClass,classLevel,isPrepared,castingAbility} from './journal.mjs';
import {catalogEntry} from './catalog.mjs';
export const COMBAT_MIMICRIES=Object.freeze({"wolfs-tactics":7,"sharks-blood-frenzy":11,"ochus-stench":1,"namazus-tingle":3,"tonberrys-grudge":9,"undeads-touch":1,"queen-hawks-avail":7});
const U=()=>globalThis.cat.utils;
const ref=id=>({source:MODULE_ID,identifier:'blue-mage-'+id,rules:'2014'});
const pass=(pass,macro,priority=50)=>({pass,macro,priority});
const macro=(id,descriptor)=>({...ref(id),...descriptor});
const owner=a=>U().queryUtils.firstOwner(a,true);
const flag=(d,k)=>d?.getFlag(MODULE_ID,k);
const targets=w=>w.targets?.documents??[];
const hits=w=>w.hitTargets?.documents??[];
const sourceToken=w=>w.token?.document??w.tokenDocument;
const tokenOf=a=>U().actorUtils.getFirstToken(a);
const sameScene=(a,b)=>a&&b&&a.parent?.id===b.parent?.id;
const near=(a,b,r)=>sameScene(a,b)&&U().tokenUtils.isWithinDistance(a,b,r);
const isAttack=(w,t='attack')=>U().workflowUtils.isAttackType(w,t);
const confirm=(item,content,actor=item.actor)=>{const userId=owner(actor);return userId?U().dialogUtils.confirm(item.name,content,{userId}):false;};
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function attuned(item,id){
    return !!item?.actor&&!!blueClass(item.actor)&&item.type==='spell'&&item.system.sourceItem==='class:blue-mage'&&
        catalogEntry(item)?.id===id&&classLevel(item.actor)>=COMBAT_MIMICRIES[id]&&isPrepared(item);
}
export function isWounded(hp){const max=hp?.effectiveMax??hp?.max;return Number.isFinite(hp?.value)&&Number.isFinite(max)&&hp.value<max;}
export function splitDamage(n){const damage=Math.max(0,Math.floor(n));return {self:Math.floor(damage/2),partner:Math.ceil(damage/2)};}
export function weaponDieAverage(faces){return Number.isInteger(faces)&&faces>0?Math.floor((faces+1)/2):undefined;}
export function isUnarmed(item){return item?.system?.identifier==='unarmed-strike'||item?.system?.type?.value==='unarmed';}
function singleTarget(w){return targets(w).length===1?targets(w)[0]:undefined;}
function wolf({document:item,workflow:w}){
    if(!attuned(item,'wolfs-tactics')||!isAttack(w))return;
    const t=singleTarget(w),s=sourceToken(w);if(!t?.actor||!sameScene(s,t))return;
    const ally=U().tokenUtils.findNearby(t,5,{includeIncapacitated:false}).some(a=>
        a.actor&&a.actor.uuid!==item.actor.uuid&&a.actor.uuid!==t.actor.uuid&&
        a.disposition===s.disposition&&a.disposition!==0&&!a.actor.statuses.has('incapacitated')&&!a.actor.statuses.has('dead'));
    if(ally)w.tracker?.advantage?.add('blue-mage-wolf-tactics',item.name);
}
function shark({document:item,workflow:w}){
    if(!attuned(item,'sharks-blood-frenzy')||!isAttack(w,'meleeAttack'))return;
    if(isWounded(singleTarget(w)?.actor?.system.attributes.hp))w.tracker?.advantage?.add('blue-mage-shark-frenzy',item.name);
}
const pendingOchu=new Set();
function ownTurn(token){
    const c=token?.combatant?.combat;
    return c?.started&&c.combatant?.id===token.combatant.id;
}
function originDistance(s,t,origin){
    if(!origin||!Number.isFinite(origin.x)||!Number.isFinite(origin.y))return;
    const {distanceUtils}=U(),center=t.getCenterPoint();
    const distance=distanceUtils.measureDistance(t.parent,[s.getCenterPoint(),{x:center.x+origin.x-t.x,y:center.y+origin.y-t.y}]);
    const sizes=distanceUtils.fromGridSpaces(t.parent,((s.width-1)+(t.width-1))/2);
    return Math.max(0,distance-sizes);
}
async function ochuSave(item,t){
    if(!attuned(item,'ochus-stench')||!t?.actor||t.actor.uuid===item.actor.uuid||t.actor.statuses.has('dead')||
        !ownTurn(t)||!near(tokenOf(item.actor),t,5)||U().actorUtils.checkTrait(t.actor,'ci','poisoned'))return;
    const key=item.uuid+'|'+t.uuid;if(pendingOchu.has(key))return;pendingOchu.add(key);
    try{
        const a=item.actor,dc=8+Number(a.system.attributes.prof)+Number(a.system.abilities[castingAbility(a)]?.mod);
        if(!Number.isFinite(dc))return;
        const r=await U().rollUtils.requestRoll(t.actor,'save','con',{rollDC:dc});
        if(!r||r.total>=dc)return;
        const old=t.actor.effects.filter(e=>flag(e,'ochuSource')===item.uuid);
        if(old.length)await U().documentUtils.deleteEmbeddedDocuments(t.actor,'ActiveEffect',old.map(e=>e.id));
        await U().effectUtils.createEffects(t.actor,[{name:"Ochu's Stench",type:'base',img:item.img,origin:item.uuid,transfer:false,
            statuses:['poisoned'],duration:{rounds:1,seconds:6},flags:{[MODULE_ID]:{ochuSource:item.uuid}}}],{specialDuration:['turnStart']});
    }finally{pendingOchu.delete(key);}
}
async function ochuMove({document:item,token,origin}){
    if(!attuned(item,'ochus-stench')||!ownTurn(token))return;
    const s=tokenOf(item.actor);if(!near(s,token,5))return;
    const previous=originDistance(s,token,origin);
    if(previous==null||U().distanceUtils.isWithinRange(token.parent,previous,5))return;
    await ochuSave(item,token);
}
async function ochuStart({document:item,token}){await ochuSave(item,token);}
async function namazu({document:item,workflow:w}){
    if(!attuned(item,'namazus-tingle')||w.item?.type!=='weapon'||w.activity?.type!=='attack'||!isAttack(w,'weaponAttack'))return;
    // Unarmed Strike has a separate replacement from Undead's Touch.
    if(isUnarmed(w.item)&&item.actor.items.some(i=>attuned(i,'undeads-touch')))return;
    const spell=castingAbility(item.actor);
    if(!item.actor.system.abilities[spell]||w.activity.ability===spell)return;
    if(!await confirm(item,'Use your spellcasting ability for this weapon attack and its damage?'))return;
    const data=w.activity.toObject();data.attack.ability=spell;
    U().workflowUtils.setActivity(w,data);
}
async function tonberry({document:item,workflow:w}){
    if(!attuned(item,'tonberrys-grudge')||w.item?.type!=='weapon'||isUnarmed(w.item)||!isAttack(w,'meleeWeaponAttack')||hits(w).length!==1)return;
    const a=hits(w)[0].actor;if(!a?.statuses.has('stunned')&&!a?.statuses.has('paralyzed'))return;
    const base=w.item.system.damage?.base;
    const faces=Number(base?.denomination);
    const average=weaponDieAverage(faces);
    const type=w.damageRolls?.[0]?.options?.type??w.defaultDamageType;
    if(average==null||!type)return;
    await U().workflowUtils.bonusDamage(w,String(average),{ignoreCrit:true,damageType:type,source:item.name});
}
async function undeadAttack({document:item,workflow:w}){
    if(!attuned(item,'undeads-touch')||!isUnarmed(w.item)||w.activity?.type!=='attack')return;
    const spell=castingAbility(item.actor);
    if(item.actor.system.abilities[spell]&&w.activity.ability!==spell&&
        await confirm(item,'Use your spellcasting ability for this unarmed attack?')){
        const data=w.activity.toObject();data.attack.ability=spell;U().workflowUtils.setActivity(w,data);
    }
}
async function undeadDamage({document:item,workflow:w}){
    if(!attuned(item,'undeads-touch')||!isUnarmed(w.item)||w.activity?.type!=='attack'||!w.damageRolls?.length)return;
    // Replace the primary unarmed damage roll only, not separate damage riders.
    const damage=await new CONFIG.Dice.DamageRoll(w.isCritical?'2d6':'1d6',{}, {type:'necrotic'}).evaluate();
    await w.setDamageRolls([damage,...w.damageRolls.slice(1)]);
}
async function undeadEnd({document:item,workflow:w}){
    if(!attuned(item,'undeads-touch')||!isUnarmed(w.item)||w.activity?.type!=='attack')return;
    for(const t of hits(w)){
        if(!t.actor||U().workflowUtils.getDamageDealt(w,t)<=0)continue;
        const old=t.actor.effects.filter(e=>flag(e,'undeadTouchSource')===item.uuid);
        if(old.length)await U().documentUtils.deleteEmbeddedDocuments(t.actor,'ActiveEffect',old.map(e=>e.id));
        await U().effectUtils.createEffects(t.actor,[{name:"Undead's Touch — No Healing",img:item.img,type:'base',origin:item.uuid,transfer:false,
            duration:{rounds:2,seconds:12},system:{changes:[{key:'system.traits.di.value',type:'add',value:'healing',phase:'final',priority:20}]},
            flags:{[MODULE_ID]:{undeadTouchSource:item.uuid}}}],{specialDuration:['turnEndSource']});
    }
}
const bondKey='queenBond';
const bondOf=e=>flag(e,bondKey);
async function deleteBond(e){
    const data=bondOf(e);if(!data)return;
    const other=await fromUuid(data.otherActor);
    if(other?.effects){
        const linked=other.effects.filter(x=>bondOf(x)?.id===data.id);
        if(linked.length)await U().documentUtils.deleteEmbeddedDocuments(other,'ActiveEffect',linked.map(x=>x.id));
    }
    if(e.parent?.effects?.get(e.id))await U().documentUtils.deleteDocument(e);
}
async function queenUse({document:item,workflow:w}){
    if(w.item?.uuid!==item.uuid)return;
    if(w.activity?.identifier==='queen-hawk-dismiss'){
        for(const e of item.actor.effects.filter(e=>bondOf(e)?.itemUuid===item.uuid&&bondOf(e)?.role==='source'))await deleteBond(e);
        return;
    }
    if(!attuned(item,'queen-hawks-avail')||w.activity?.identifier!=='queen-hawk-bond')return;
    const s=sourceToken(w),t=singleTarget(w);
    if(!t?.actor||!s||t.actor.uuid===item.actor.uuid||!sameScene(s,t))return;
    if(!await confirm(item,'Confirm '+esc(t.name)+' is visible and willing to accept the bond.'))return;
    if(!await confirm(item,'Accept the Queen Hawk bond with '+esc(item.actor.name)+'?',t.actor))return;
    // One outgoing bond; a creature already in another Queen Hawk bond is not chained.
    if(t.actor.effects.some(e=>bondOf(e)&&!e.disabled)){
        ui.notifications.warn('Queen Hawk: target already has an active bond. Dismiss that bond first.');return;
    }
    for(const e of item.actor.effects.filter(e=>bondOf(e)?.role==='source'))await deleteBond(e);
    if(item.actor.effects.some(e=>bondOf(e)&&!e.disabled)){ui.notifications.warn('Queen Hawk: existing incoming bond must be dismissed first.');return;}
    const id=foundry.utils.randomID();
    const make=(role,other,token)=>({name:"Queen Hawk's Avail — "+(role==='source'?'Source':'Partner'),type:'base',img:item.img,
        origin:item.uuid,transfer:false,duration:{value:null,units:'seconds',expiry:null},
        flags:{[MODULE_ID]:{[bondKey]:{id,role,itemUuid:item.uuid,otherActor:other.uuid,otherToken:token.uuid}},
            cat:{macros:role==='source'?{roll:[ref('queen-hawk-effect')]}:{}}}});
    const [first]=await U().effectUtils.createEffects(item.actor,[make('source',t.actor,t)])??[];
    if(!first)return;
    const [second]=await U().effectUtils.createEffects(t.actor,[make('partner',item.actor,s)])??[];
    if(!second)await U().documentUtils.deleteDocument(first);
}
const transferring=new Set();
async function queenDamage({document:e,workflow:w,ditem,targetToken:s}){
    const data=bondOf(e);
    if(!data||data.role!=='source'||!ditem||!(ditem.totalDamage>0)||!s?.actor||e.parent.uuid!==s.actor.uuid||transferring.has(data.id))return;
    const item=await fromUuid(data.itemUuid);
    if(!attuned(item,'queen-hawks-avail'))return;
    const t=await fromUuid(data.otherToken);
    if(!t?.actor||t.actor.uuid!==data.otherActor||!near(s,t,20)||!t.actor.effects.some(x=>!x.disabled&&bondOf(x)?.id===data.id&&bondOf(x)?.role==='partner'))return;
    // Do not edit the partner during a workflow which will also write the partner's HP.
    const mixed=ditem.calculatedDamages?.some(d=>d.value!==0&&(['healing','temphp','maximum','midi-none','vitality'].includes(d.type)||d.active?.absorption||d.active?.type?.absorption));
    if(mixed||targets(w).some(x=>x.actor?.uuid===t.actor.uuid)||w.damageList?.some(x=>x.actorUuid===t.actor.uuid)){
        ui.notifications.warn('Queen Hawk: mixed or simultaneous damage; resolve this split manually.');return;
    }
    if(!ditem.calculatedDamages?.length)return;
    const {self,partner}=splitDamage(ditem.totalDamage);
    if(!partner)return;
    const hp=t.actor.system.attributes.hp;
    if(!Number.isFinite(hp?.value)||!Number.isFinite(hp?.temp??0))return;
    // Fixed transfer after Grey's mitigation, without another resistance calculation or recursive workflow.
    // Manual review required if it drops partner to zero, triggers concentration, or involves other on-damage effects.
    transferring.add(data.id);
    try{
        const temp=Math.max(0,(hp.temp??0)-partner);
        const value=Math.max(0,hp.value-Math.max(0,partner-(hp.temp??0)));
        const updated=await U().documentUtils.update(t.actor,{'system.attributes.hp.temp':temp,'system.attributes.hp.value':value});
        if(!updated)return;
        U().workflowUtils.setDamageItemDamage(ditem,self);
        await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:e.parent}),content:'<p><strong>Queen Hawk’s Avail:</strong> '+self+' damage to '+esc(e.parent.name)+', '+partner+' transferred to '+esc(t.actor.name)+'.</p><p>Review concentration, 0 HP and other damage triggers for the partner.</p>'});
    }finally{transferring.delete(data.id);}
}
export const combatMimicryMacros=[
    macro('wolfs-tactics',{roll:[pass('actorAttackRollConfig',wolf)]}),
    macro('sharks-blood-frenzy',{roll:[pass('actorAttackRollConfig',shark)]}),
    macro('ochus-stench',{combat:[pass('nearbyTurnStart',ochuStart)],move:[pass('nearbyMoved',ochuMove)]}),
    macro('namazus-tingle',{roll:[pass('actorPreambleComplete',namazu)]}),
    macro('tonberrys-grudge',{roll:[pass('actorDamageRollBonuses',tonberry)]}),
    macro('undeads-touch',{roll:[pass('actorPreambleComplete',undeadAttack,100),pass('actorDamageRoll',undeadDamage,100),pass('actorRollFinished',undeadEnd)]}),
    macro('queen-hawks-avail',{roll:[pass('itemRollFinished',queenUse)]}),
    macro('queen-hawk-effect',{roll:[pass('targetDamagePercentReductions',queenDamage,900)]})
];
