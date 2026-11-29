import {reduce} from '../grit.mjs';
import {U,eligible,macro,pass,tokenOf,within,hits,targets,attack,gritState,spendGrit,confirm,choose,message,effect,change,save,chaDC,isFixatedOn,pick,useCharge,stamp,mark,hasShield,erase,MODULE_ID,esc} from './common.mjs';
async function protection({document:item,workflow,ditem,targetToken}){
    if(!eligible(item)||!attack(workflow)||!targetToken?.actor||targetToken.actor.uuid===item.actor.uuid||
        !hits(workflow).some(t=>t.uuid===targetToken.uuid)||!within(tokenOf(item.actor),targetToken,5))return;
    const state=gritState(item.actor);if(state)await reduce({document:state.item,ditem},{protect:true});
}
async function shield({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid)return;
    const t=targets(workflow)[0],source=tokenOf(item.actor);if(!within(source,t,5))return;
    const choice=await choose(item,'Choose the Shove option.',[{value:'prone',label:'Knock Prone'},{value:'push',label:'Push 5 ft'}]);
    if(!choice)return;
    const ability=await choose(item,'Target chooses Strength or Dexterity save.',[{value:'str',label:'Strength'},{value:'dex',label:'Dexterity'}],t.actor);
    if(!ability)return;
    const dc=8+item.actor.system.attributes.prof+item.actor.system.abilities.str.mod;
    const r=await U().rollUtils.requestRoll(t.actor,'save',ability,{rollDC:dc,advantage:!hasShield(item.actor)});
    if(!r||r.total>=dc)return;
    if(choice==='prone')await U().actorUtils.applyConditions(t.actor,['prone']);
    else await U().tokenUtils.slideToken(t,{sourceToken:source,distance:5});
}
async function behind({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid||!item.system.uses.value)return;
    const t=targets(workflow)[0],source=tokenOf(item.actor),s=stamp(source);
    if(!within(source,t,5)||!s||source.combatant.combat.combatant?.id!==source.combatant.id||item.getFlag(MODULE_ID,'behindTurn')===s)return;
    if(!await confirm(item,'Confirm half your speed is available, and the swap is legal. Move both tokens manually, then the ally may move half speed without opportunity attacks.'))return;
    if(!await confirm(item,'Accept the swap?',t.actor)||!await useCharge(item))return;
    await mark(item,'behindTurn',s);
    await message(item,'Swap places with '+t.name+'. Spend half your speed; ally may move half speed without opportunity attacks. Resolve movement manually.');
}
async function meat({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid)return;
    const t=targets(workflow)[0];if(!within(tokenOf(item.actor),t,5)||!await spendGrit(item.actor,4))return;
    await effect(item,t.actor,'Meat Shield',{events:[['roll','meat-shield-effect'],['move','meat-shield-effect']],specialDuration:['turnStartSource']});
}
async function meatAC({document:e,workflow,hitData,targetToken}){
    const source=await fromUuid(e.getFlag(MODULE_ID,'sourceActorUuid'));if(!source||!within(tokenOf(source),targetToken,5))return;
    // Cover bonuses do not stack; compare existing cover before adding.
    const cover=U().tokenUtils.checkCover(workflow.token.document,targetToken,{activity:workflow.activity});
    if(Number.isFinite(cover)&&cover<5)U().workflowUtils.bonusAC(workflow,hitData,5-Math.max(0,cover),{document:e});
}
async function meatSave({document:e,config,options,saveId,token}){
    if(saveId!=='dex'||!options)return;
    const source=await fromUuid(e.getFlag(MODULE_ID,'sourceActorUuid'));
    if(!source||!within(tokenOf(source),token,5))return;
    const attackSource=U().workflowUtils.getSaveSource(config)?.actor;
    if(!attackSource)return;
    const attacker=tokenOf(attackSource);if(!attacker)return;
    const cover=U().tokenUtils.checkCover(attacker,token);
    if(Number.isFinite(cover)&&cover<5)(options.parts??=[]).push(String(5-Math.max(0,cover)));
}
async function meatMove({document:e,token}){
    const source=await fromUuid(e.getFlag(MODULE_ID,'sourceActorUuid'));
    if(!source||!within(tokenOf(source),token,5))await erase(e);
}
async function drawing({document:item,token}){
    if(!eligible(item)||!token)return;
    const chosen=await pick(item,30,'Choose fixated creatures to draw attention.',{multiple:true,filter:t=>isFixatedOn(t.actor,item.actor)});
    for(const t of chosen)if(await save(item,t,'int',chaDC(item.actor)))await effect(item,t.actor,'Drawing Attention',{events:[['roll','drawing-attention-effect'],['combat','drawing-attention-effect']],specialDuration:['turnEnd'],data:{drawing:true}});
}
function drawingAttack({document:e,workflow}){
    const uuid=e.getFlag(MODULE_ID,'sourceActorUuid');
    if(targets(workflow).some(t=>t.actor?.uuid===uuid))workflow.tracker?.advantage?.add('ruffian-drawing-attention',e.name);
}
async function drawingStart({document:e}){
    const source=await fromUuid(e.getFlag(MODULE_ID,'sourceActorUuid'));
    if(source)await ChatMessage.create({content:'<p>Drawing Attention: '+esc(e.parent.name)+' must use its Action to try to damage '+esc(source.name)+'.</p>'});
}
async function sacrificePrompt({document:item,workflow}){
    if(!eligible(item)||!item.system.uses.value||U().actorUtils.hasUsedReaction(item.actor))return;
    const source=tokenOf(item.actor);
    const t=targets(workflow).find(t=>t.actor?.uuid!==item.actor.uuid&&within(source,t,30)&&workflow.damageList?.some(d=>d.actorUuid===t.actor.uuid&&d.oldHP>0&&d.newHP===0));
    if(t&&await confirm(item,'Sacrifice available for '+esc(t.name)+'. Move up to your speed toward them, then use the Sacrifice activity within 5 ft.'))await message(item,'Move toward '+t.name+' and use Sacrifice when adjacent.');
}
async function sacrifice({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid||!item.system.uses.value)return;
    const t=targets(workflow)[0],a=item.actor,hp=t?.actor?.system.attributes.hp;
    if(!hp||hp.value!==0||!within(tokenOf(a),t,5))return;
    const amount=(gritState(a)?.available??0)*10;if(!amount||!await confirm(item,'Confirm the qualifying reaction/movement. Restore '+amount+' HP and lose the same amount of HP?'))return;
    if(!await useCharge(item))return;
    await U().documentUtils.update(t.actor,{'system.attributes.hp.value':Math.min(hp.effectiveMax??hp.max,amount)});
    const own=Math.max(0,a.system.attributes.hp.value-amount);
    await U().documentUtils.update(a,{'system.attributes.hp.value':own,...(!own?{'system.attributes.death.failure':0,'system.attributes.death.success':3}:{})});
    if(!own)await message(item,'You are stable at 0 HP. Verify the stable condition on your sheet.');
}
export const bodyguardMacros=[
macro('protection',{roll:[pass('nearbyDamageFlatReductions',protection,190)]}),
macro('shield-bash',{roll:[pass('itemRollFinished',shield)]}),
macro('get-behind-me',{roll:[pass('itemRollFinished',behind)]}),
macro('meat-shield',{roll:[pass('itemRollFinished',meat)]}),
macro('meat-shield-effect',{roll:[pass('targetBonusAC',meatAC)],save:[pass('actorTargetSituational',meatSave)],move:[pass('actorMoved',meatMove)]}),
macro('drawing-attention',{combat:[pass('actorTurnEnd',drawing)]}),
macro('drawing-attention-effect',{roll:[pass('actorAttackRollConfig',drawingAttack)],combat:[pass('actorTurnStart',drawingStart)]}),
macro('sacrifice',{roll:[pass('nearbyRollFinished',sacrificePrompt),pass('itemRollFinished',sacrifice)]})
];
