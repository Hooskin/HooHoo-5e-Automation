import {U,eligible,macro,pass,tokenOf,within,hits,targets,damaged,attack,unarmed,gritState,spendGrit,confirm,choose,message,effect,change,save,chaDC,attackDC,isFixatedOn,stamp,mark,hasShield,thickHide,erase,MODULE_ID,feature,rollHitDice} from './common.mjs';
async function fists({document:item,workflow}){
    if(!eligible(item)||!unarmed(workflow)||!workflow.damageRolls?.length)return;
    const roll=workflow.damageRolls[0];
    if(roll.options?.type!=='bludgeoning')return;
    const ability=workflow.attackRoll?.options?.ability??workflow.activity?.ability;
    const mod=Number(item.actor.system.abilities?.[ability]?.mod);
    if(!Number.isFinite(mod)||!await confirm(item,'Use Heavy Hitter (1d6 + ability modifier + proficiency) instead of normal unarmed damage?'))return;
    const dice=workflow.isCritical?'2d6':'1d6';
    const replacement=await new CONFIG.Dice.DamageRoll(dice+' + '+mod+' + '+item.actor.system.attributes.prof,{}, {type:'bludgeoning'}).evaluate();
    await workflow.setDamageRolls([replacement,...workflow.damageRolls.slice(1)]);
}
async function fistsManual({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid||hasShield(item.actor))return;
    await message(item,'Use an Unarmed Strike as your bonus action. Grapple/Shove opportunity attacks impose disadvantage; follow a moved grappled creature manually.');
}
async function hide({document:item}){
    if(!eligible(item))return;
    const existing=item.effects.find(e=>e.getFlag(MODULE_ID,'thickHide'));
    const active=thickHide(item.actor);
    if(existing){if(existing.disabled===active)await U().documentUtils.update(existing,{disabled:!active});return;}
    await U().documentUtils.createEmbeddedDocuments(item,'ActiveEffect',[{name:'Thick Hide',img:item.img,transfer:true,disabled:!active,system:{changes:[change('system.attributes.ac.bonus','add','max(1, @abilities.con.mod)')]},flags:{[MODULE_ID]:{thickHide:true}}}]);
}
async function feint({document:item,workflow}){
    if(!eligible(item)||!unarmed(workflow)||(gritState(item.actor)?.available??0)<2||!await confirm(item,'Spend 2 Grit to Dodge?'))return;
    if(!await spendGrit(item.actor,2))return;
    await effect(item,item.actor,'Feint — Dodge',{statuses:['dodging'],specialDuration:['turnStart'],events:[['roll','feint-effect']]});
    await message(item,'One special opportunity-attack reaction per other creature’s turn; do not combine it with your normal reaction on the same turn. Track manually.');
}
async function feintCounter({document:e,workflow}){
    if(!attack(workflow)||!targets(workflow).some(t=>t.actor?.uuid===e.parent.uuid))return;
    const item=await fromUuid(e.origin);if(item&&await confirm(item,'Counter is available while dodging, even on a miss. Resolve opportunity attack and reaction manually.'))await message(item,'Counter against '+workflow.actor.name+'.');
}
async function strength({document:item,workflow}){
    if(!eligible(item)||!unarmed(workflow)||!workflow.damageRolls?.length||!await confirm(item,'Change your unarmed strike damage to Force?'))return;
    const roll=workflow.damageRolls[0];if(!roll.options?.type)return;
    roll.options.type='force';await workflow.setDamageRolls(workflow.damageRolls);
}
async function strengthManual({document:item,workflow}){
    if(eligible(item)&&workflow.item?.uuid===item.uuid)await message(item,'Grapple ignores size restriction. When target is more than one size larger, your speed becomes zero instead; manage dragging and release manually.');
}
async function duel({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid)return;
    const t=targets(workflow)[0];if(!within(tokenOf(item.actor),t,60)||!await save(item,t,'cha',chaDC(item.actor),isFixatedOn(t.actor,item.actor)))return;
    const pair=item.uuid+':'+t.uuid+':'+game.time.worldTime;
    for(const [actor,other] of [[item.actor,t.actor],[t.actor,item.actor]])await effect(item,actor,'Duel',{duration:{seconds:60,rounds:10},events:[['roll','duel-effect'],['save','duel-effect']],data:{pair,other:other.uuid}});
}
function duelAttack({document:e,workflow}){
    const other=e.getFlag(MODULE_ID,'other');
    if(targets(workflow).some(t=>t.actor?.uuid!==other))workflow.tracker?.disadvantage?.add('ruffian-duel',e.name);
}
function duelSaves({document:e,workflow}){
    const other=e.getFlag(MODULE_ID,'other');
    for(const t of targets(workflow))if(t.actor?.uuid!==other)U().workflowUtils.grantRollModifier(workflow,'adv',t.id,'ruffian-duel',e.name);
}
async function duelEnd({document:e,workflow}){
    const other=await fromUuid(e.getFlag(MODULE_ID,'other'));
    if(!other||e.parent.system.attributes.hp.value<=0||other.system.attributes.hp.value<=0){
        const pair=e.getFlag(MODULE_ID,'pair'),source=await fromUuid(e.getFlag(MODULE_ID,'sourceActorUuid'));
        const winner=source?.uuid===e.parent.uuid?e.parent:source;
        if(winner&&other&&workflow.actor?.uuid===winner.uuid&&winner.system.attributes.hp.value>0&&workflow.damageList?.some(d=>d.actorUuid!==winner.uuid&&d.oldHP>0&&d.newHP===0&&[e.parent.uuid,other.uuid].includes(d.actorUuid))){
            const item=await fromUuid(e.origin);
            if(item&&await confirm(item,'Spend available hit dice to heal after winning the duel?')){
                const max=winner.items.filter(i=>i.type==='class').reduce((n,i)=>n+Math.max(0,i.system.levels-i.system.hd.spent),0);
                if(max){const h=await rollHitDice(winner,item,max);if(h){await h.commit();const hp=winner.system.attributes.hp;await U().documentUtils.update(winner,{'system.attributes.hp.value':Math.min(hp.effectiveMax??hp.max,hp.value+h.roll.total)});await h.roll.toMessage({flavor:item.name});}}
            }
        }
        if(other)for(const o of other.effects.filter(x=>x.getFlag(MODULE_ID,'pair')===pair))await erase(o);
        await erase(e);
    }
}
async function reeling({document:item,workflow}){
    if(!eligible(item)||!attack(workflow)||!hits(workflow).length||(gritState(item.actor)?.available??0)<2)return;
    const s=stamp(workflow.token?.document);if(!s||item.getFlag(MODULE_ID,'reelingTurn')===s)return;
    const dc=attackDC(workflow);if(!Number.isFinite(dc))return;
    const t=hits(workflow)[0];if(!await confirm(item,'Spend 2 Grit for Reeling Strikes?')||!await spendGrit(item.actor,2))return;
    await mark(item,'reelingTurn',s);
    if(await save(item,t,'con',dc)){
        await effect(item,t.actor,'Reeling Strikes',{changes:['walk','fly','climb','swim','burrow'].map(k=>change('system.attributes.movement.speeds.'+k,'multiply',0.5)),specialDuration:['turnStartSource']});
        await message(item,t.name+' cannot take reactions and must choose Action OR Bonus Action until your next turn. Enforce manually.');
    }
}
async function cripple({document:item,workflow}){
    if(!eligible(item)||!unarmed(workflow))return;
    const amount=dnd5e.utils.convertLength(10,'ft',{to:dnd5e.utils.defaultUnits('length'),legacy:false}).value;
    for(const t of hits(workflow))if(damaged(workflow,t.actor))await effect(item,t.actor,'Cripple',{changes:['walk','fly','climb','swim','burrow'].map(k=>change('system.attributes.movement.speeds.'+k,'add',-amount)),specialDuration:['turnStartSource']});
}
export const brawlerMacros=[
macro('iron-fists',{roll:[pass('actorDamageRoll',fists),pass('itemRollFinished',fistsManual)]}),
macro('thick-hide',{item:[pass('medkit',hide),pass('created',hide),pass('actorEquipped',hide),pass('actorUnequipped',hide)],roll:[pass('itemRollFinished',hide)]}),
macro('feint',{roll:[pass('actorRollFinished',feint)]}),macro('feint-effect',{roll:[pass('targetRollFinished',feintCounter)]}),
macro('inexplicable-strength',{roll:[pass('actorDamageRoll',strength,100),pass('itemRollFinished',strengthManual)]}),
macro('duel',{roll:[pass('itemRollFinished',duel)]}),
macro('duel-effect',{roll:[pass('actorAttackRollConfig',duelAttack),pass('actorPreambleComplete',duelSaves),pass('actorRollFinished',duelEnd,200),pass('targetRollFinished',duelEnd,200)]}),
macro('reeling-strikes',{roll:[pass('actorRollFinished',reeling)]}),
macro('cripple',{roll:[pass('actorRollFinished',cripple)]})
];
