import {MODULE_ID} from '../../../core/constants.mjs';
import {ruffianLevel} from './grit.mjs';
import {isRuffianFeature,nextTurnAfter} from './identity.mjs';
import {gritState,spendGrit,isFixatedOn} from './resources.mjs';
import {applyFixated} from './daunting-presence.mjs';
const U = () => globalThis.cat.utils;
const owner = a => U().queryUtils.firstOwner(a,true);
const confirm = (item,content) => U().dialogUtils.confirm(item.name,content,{userId:owner(item.actor)});
const ready = (item,level) => isRuffianFeature(item,level);
const ref = identifier => ({source:MODULE_ID,identifier,rules:'all'});
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const combatToken = actor => U().actorUtils.getFirstToken(actor);
function turnStamp(token) {
    const c=token?.combatant?.combat;
    return c?.started ? c.id+':'+c.round+':'+c.turn : undefined;
}
function hitDamage(workflow,actor) {
    return workflow.damageList?.some(d=>d.actorUuid===actor.uuid && ((d.hpDamage??0)+(d.tempDamage??0))>0);
}
function abilityOf(scope) {
    return scope.options?.ability ?? scope.roll?.options?.ability ?? scope.checkId ??
        scope.actor?.system.skills?.[scope.skillId]?.ability ?? scope.actor?.system.tools?.[scope.toolId]?.ability;
}
function macro(identifier, descriptor) { return {source:MODULE_ID,identifier:'ruffian-'+identifier,rules:'all',...descriptor}; }
const pass = (name,fn,priority=50) => ({pass:name,macro:fn,priority});
async function cooperation(scope) {
    const item=scope.document;
    if (!ready(item,3) || abilityOf(scope)!=='cha' || !scope.options) return;
    const targets=Array.from(game.user.targets??[]);
    if (targets.length!==1 || !isFixatedOn(targets[0].actor,item.actor)) return;
    scope.options.advantage=true;
}
async function diamonds(scope) {
    const item=scope.document,roll=scope.roll;
    if (!ready(item,7)||!['str','dex'].includes(abilityOf(scope))||!roll) return;
    const dc=roll.options?.target;
    if (dc==null || dc==='' || !Number.isFinite(Number(dc)) || roll.isSuccess || roll.total>=Number(dc)) return;
    const state=gritState(item.actor);
    if (!state?.available || !await confirm(item,'Spend 1 Grit to reroll the failed check with your Constitution modifier?')) return;
    const fresh=await roll.reroll();
    const bonus=Number(item.actor.system.abilities.con.mod);
    if (!Number.isFinite(bonus)) return;
    const result=await U().rollUtils.addToRoll(fresh,String(bonus));
    if (!result || !await spendGrit(item.actor,1)) return;
    return result;
}
// A condition-specific save is eligible. Mixed damage/effect saves require a manual ruling, not an automatic success.
async function resistance({document:item,config,options}) {
    if (!ready(item,7)||!config?.cat?.conditions?.size||!options) return;
    const activity=config.cat.activity;
    if (!activity || activity.hasDamage || activity.damage?.parts?.length || !Number.isFinite(Number(options.successValue))) return;
    if ((gritState(item.actor)?.available??0)<2) return;
    if (!await confirm(item,'Spend 2 Grit to avoid the indicated condition(s)? Confirm this save has no other consequences.')) return;
    if (!await spendGrit(item.actor,2)) return;
    options.minimum=Math.max(options.minimum??0,Number(options.successValue));
    options.auto=true;
}
async function resistanceManual({document:item,workflow}) {
    if (!ready(item,7)||workflow.item?.uuid!==item.uuid) return;
    const effects=item.actor.effects.filter(e=>!e.disabled && e.statuses?.size &&
        [...e.statuses].some(s=>s in CONFIG.DND5E.conditionTypes && !['dead','unconscious','exhaustion'].includes(s)));
    if ((gritState(item.actor)?.available??0)<2) return;
    const choices=effects.map(e=>({value:e.id,label:e.name}));
    choices.push({value:'avoid',label:'Avoid a condition / resolve manually'});
    const selection=await U().dialogUtils.selectDialog(item.name,'Choose an eligible condition. GM must confirm that a check/save could end or prevent it.',{label:'Condition',name:'effect',options:{options:choices}},{userId:owner(item.actor)});
    if (!selection||!await spendGrit(item.actor,2)) return;
    const effect=effects.find(e=>e.id===selection);
    if (effect) await U().documentUtils.deleteDocument(effect);
}
async function counter({document:item,workflow}) {
    const a=item.actor;
    if (!ready(item,5)||!U().workflowUtils.isAttackType(workflow,'attack')||workflow.actor?.uuid===a.uuid||
        !workflow.hitTargets?.documents?.some(t=>t.actor?.uuid===a.uuid)||!hitDamage(workflow,a)||
        U().actorUtils.hasUsedReaction(a)||a.statuses.has('incapacitated')) return;
    const source=workflow.token?.document, token=combatToken(a);
    if (!source||!token||source.parent.id!==token.parent.id) return;
    if (!await confirm(item,'Counter is available against '+escape(source.name)+'. Use your reaction to make an opportunity attack (Barrage allowed)? Check weapon reach.')) return;
    // The player chooses a valid weapon and rolls it through the normal opportunity-attack interface.
    await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:'<p><strong>Counter:</strong> make an opportunity attack against '+escape(source.name)+'. Use the normal reaction/attack workflow. Barrage may be used.</p>'});
}
async function weakness({document:item,workflow,ditem,targetToken}) {
    if (!ready(item,9)||!U().workflowUtils.isAttackType(workflow,'attack')||!ditem||!targetToken?.actor||
        !workflow.hitTargets?.documents?.some(t=>t.uuid===targetToken.uuid)||!(ditem.totalDamage>0)) return;
    const stamp=turnStamp(workflow.token?.document),state=gritState(item.actor);
    if (!stamp||item.getFlag(MODULE_ID,'weaknessTurn')===stamp||!state?.available) return;
    const dc=Number(workflow.attackRoll?.total);
    if (!Number.isFinite(dc)||!await confirm(item,'Replace damage against '+escape(targetToken.name)+' with Find Weakness (CON save DC '+dc+')?')) return;
    const save=await U().rollUtils.requestRoll(targetToken.actor,'save','con',{rollDC:dc});
    if (!save) return;
    if (!await U().documentUtils.update(item,{['flags.'+MODULE_ID+'.weaknessTurn']:stamp})) return;
    // Remove only the damage dealt to this target, not damage against other targets.
    for (const entry of ditem.calculatedDamages??[]) if (!['healing','temphp','maximum'].includes(entry.type)) entry.value=0;
    U().workflowUtils.modifyDamageAppliedFlat(ditem,0);
    if (save.total>=dc) return;
    await U().effectUtils.createEffects(targetToken.actor,[{name:'Find Weakness',img:item.img,origin:item.uuid,transfer:false,
        duration:{rounds:2,seconds:12},system:{changes:[{key:'system.attributes.ac.bonus',type:'add',value:String(-state.available)}]}}],{specialDuration:['turnEndSource']});
}
async function brute({document:item,workflow}) {
    if (!ready(item,11)||!U().workflowUtils.isAttackType(workflow,'attack')||!workflow.damageRolls?.length||
        (gritState(item.actor)?.available??0)<6) return;
    const targets=(workflow.hitTargets?.documents??[]).filter(t=>t.actor && hitDamage(workflow,t.actor));
    if (!targets.length) return;
    const ability=workflow.attackRoll?.options?.ability ?? workflow.activity?.ability;
    const mod=Number(item.actor.system.abilities?.[ability]?.mod);
    if (!Number.isFinite(mod)) return;
    const dc=8+Number(item.actor.system.attributes.prof)+mod;
    for(const t of targets) {
        if ((gritState(item.actor)?.available??0)<6) break;
        if (!await confirm(item,'Spend 6 Grit to force '+escape(t.name)+' to make a CON save (DC '+dc+')?')) continue;
        if (!await spendGrit(item.actor,6)) continue;
        const save=await U().rollUtils.requestRoll(t.actor,'save','con',{rollDC:dc});
        if (!save||save.total>=dc||U().actorUtils.checkTrait(t.actor,'ci','unconscious')) continue;
        const base=await ActiveEffect.implementation.fromStatusEffect('unconscious');
        if (!base) continue;
        const data=base.toObject();delete data._id;
        Object.assign(data,{name:'Brute Force — Unconscious',origin:item.uuid,transfer:false,duration:{seconds:60,rounds:10}});
        data.flags??={};data.flags[MODULE_ID]={bruteForce:true};
        data.flags.cat??={};data.flags.cat.macros={roll:[ref('ruffian-brute-force-effect')]};
        await U().effectUtils.createEffects(t.actor,[data]);
    }
}
async function wake({document:effect,workflow}) {
    if (hitDamage(workflow,effect.parent)) await U().documentUtils.deleteDocument(effect);
}
async function entrance({document:item,token,combat}) {
    if (!ready(item,13)||!token||!combat?.started||item.getFlag(MODULE_ID,'entranceCombat')===combat.id) return;
    await U().documentUtils.update(item,{['flags.'+MODULE_ID+'.entranceCombat']:combat.id});
    const daunting=item.actor.items.find(i=>i.system.identifier==='daunting-presence'&&ready(i,2));
    if (!daunting) return;
    const candidates=U().tokenUtils.findNearby(token,60).filter(t=>t.actor&&t.actor.uuid!==item.actor.uuid);
    if (!candidates.length) return;
    const selection=await U().dialogUtils.selectTargetDialog(item.name,'Choose creatures that can see or hear you.',candidates,{type:'multiple',maxAmount:candidates.length,userId:owner(item.actor)});
    const targets=selection?.result??[];
    if (!targets.length) return;
    const dc=8+Number(item.actor.system.attributes.prof)+Number(item.actor.system.abilities.cha.mod);
    const failed=[];
    for(const target of targets) { const roll=await U().rollUtils.requestRoll(target.actor,'save','cha',{rollDC:dc}); if(roll&&roll.total<dc)failed.push(target); }
    await applyFixated({document:daunting,workflow:{item:daunting,activity:{type:'save'},token:{document:token},failedSaves:{documents:failed}}});
}
async function lastStand({document:item,ditem}) {
    const a=item.actor,level=ruffianLevel(a);
    if (!ready(item,15)||!ditem||ditem.oldHP<=0||ditem.newHP!==0||ditem.totalDamage<=0||(gritState(a)?.available??0)<8) return;
    const max=Number(a.system.attributes.hp.effectiveMax??a.system.attributes.hp.max);
    if (!Number.isFinite(max)||ditem.oldHP+(ditem.oldTempHP??0)-ditem.totalDamage<=-max) return;
    const selection=await U().dialogUtils.selectHitDie(a,item.name,'Spend 8 Grit and choose hit dice to survive. Cancel to accept the damage.',{max:Math.floor(level/2),userId:owner(a)});
    if (!Array.isArray(selection)) return;
    const chosen=selection.filter(s=>s.amount>0);
    if (!chosen.length||chosen.reduce((n,s)=>n+s.amount,0)>Math.floor(level/2)||
        chosen.some(s=>!Number.isInteger(s.amount)||!s.document||s.document.type!=='class'||!/^d(6|8|10|12)$/.test(s.document.system.hd.denomination)||s.amount>s.document.system.levels-s.document.system.hd.spent)) return;
    const formula=chosen.map(s=>s.amount+s.document.system.hd.denomination).join(' + ')+' + '+level;
    const roll=await new Roll(formula).evaluate();
    if (!await spendGrit(a,8)) return;
    await U().documentUtils.updateEmbeddedDocuments(a,'Item',chosen.map(s=>({_id:s.document.id,'system.hd.spent':s.document.system.hd.spent+s.amount})));
    U().workflowUtils.preventZeroHP(ditem,{targetHP:Math.min(max,roll.total)});
    await roll.toMessage({speaker:ChatMessage.getSpeaker({actor:a}),flavor:item.name});
}
async function cryEarly({document:item,workflow}) {
    if (!ready(item,17)||workflow.item?.uuid!==item.uuid) return;
    for(const t of workflow.targets?.documents??[]) if(isFixatedOn(t.actor,item.actor)) U().workflowUtils.grantRollModifier(workflow,'dis',t.id,'ruffian-bloodcurdling-cry',item.name);
}
async function cryLate({document:item,workflow}) {
    if (!ready(item,17)||workflow.item?.uuid!==item.uuid) return;
    for(const t of workflow.failedSaves?.documents??[]) {
        if(!t.actor)continue;
        const effect={name:item.name,img:item.img,origin:item.uuid,transfer:false,duration:{rounds:1,seconds:6},
            system:{changes:['walk','fly','climb','swim','burrow'].map(speed=>({key:'system.attributes.movement.speeds.'+speed,type:'override',value:'0',priority:90}))},
            flags:{cat:{macros:{roll:[ref('ruffian-cry-effect')],save:[ref('ruffian-cry-effect')]}}}};
        await U().effectUtils.createEffects(t.actor,[effect],{specialDuration:['turnStartSource']});
    }
}
function cryAttack({document:effect,workflow}) { workflow.tracker?.disadvantage?.add('ruffian-cry-effect',effect.name); }
function crySave({options}) { if(options)options.disadvantage=true; }
async function unyielding({document:item,token,combat,round,turn}) {
    if(!ready(item,20)||!item.system.uses.value||!token||!combat?.started) return;
    if(!await confirm(item,'Use Unyielding until the end of your next turn?'))return;
    const conditions=Object.keys(CONFIG.DND5E.conditionTypes).filter(c=>!['dead','exhaustion'].includes(c));
    const damage=Object.keys(CONFIG.DND5E.damageTypes);
    const active=item.actor.effects.filter(e=>[...e.statuses].some(s=>conditions.includes(s)));
    // Only delete effects consisting solely of conditions, not mixed buffs/debuffs.
    for(const e of active) if(!e.system?.changes?.length)await U().documentUtils.deleteDocument(e);
    const changes=[...conditions.map(c=>({key:'system.traits.ci.value',type:'add',value:c})),...damage.map(d=>({key:'system.traits.dr.value',type:'add',value:d}))];
    if(!await U().documentUtils.update(item,{'system.uses.spent':item.system.uses.spent+1}))return;
    await U().effectUtils.createEffects(item.actor,[{name:item.name,img:item.img,origin:item.uuid,transfer:false,
        duration:{rounds:2,seconds:12},system:{changes},flags:{[MODULE_ID]:{unyielding:{combatId:combat.id,round,turn}},cat:{macros:{roll:[ref('ruffian-unyielding-effect')],combat:[ref('ruffian-unyielding-effect')]}}}}]);
}
function unyieldingAttack({document:effect,workflow}) {
    if(U().workflowUtils.isAttackType(workflow,'meleeAttack'))workflow.tracker?.advantage?.add('ruffian-unyielding-effect',effect.name);
}
async function unyieldingEnd({document:effect,combat,round,turn}) {
    const stamp=effect.getFlag(MODULE_ID,'unyielding');
    if(stamp?.combatId===combat.id&&nextTurnAfter(stamp,round,turn))await U().documentUtils.deleteDocument(effect);
}
export const advancedMacros=[
    macro('cooperation',{check:[pass('actorSituational',cooperation)],skill:[pass('actorSituational',cooperation)],tool:[pass('actorSituational',cooperation)]}),
    macro('counter',{roll:[pass('targetRollFinished',counter)]}),
    macro('pressure-forms-diamonds',{check:[pass('actorBonus',diamonds,400)],skill:[pass('actorBonus',diamonds,400)],tool:[pass('actorBonus',diamonds,400)]}),
    macro('resistance',{save:[pass('actorTargetSituational',resistance,25)],roll:[pass('itemRollFinished',resistanceManual)]}),
    macro('find-weakness',{roll:[pass('actorDamageComplete',weakness,250)]}),
    macro('brute-force',{roll:[pass('actorRollFinished',brute)]}),
    macro('brute-force-effect',{roll:[pass('targetRollFinished',wake)]}),
    macro('grand-entrance',{combat:[pass('actorTurnStart',entrance,100)]}),
    macro('last-stand',{roll:[pass('targetDamageComplete',lastStand,400)]}),
    macro('bloodcurdling-cry',{roll:[pass('itemPreambleComplete',cryEarly),pass('itemRollFinished',cryLate)]}),
    macro('cry-effect',{roll:[pass('actorAttackRollConfig',cryAttack)],save:[pass('actorSituational',crySave)]}),
    macro('unyielding',{combat:[pass('actorTurnStart',unyielding,100)]}),
    macro('unyielding-effect',{roll:[pass('actorAttackRollConfig',unyieldingAttack)],combat:[pass('actorTurnEnd',unyieldingEnd)]})
];
