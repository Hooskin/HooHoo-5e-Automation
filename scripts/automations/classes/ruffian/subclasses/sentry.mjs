import {U,eligible,macro,pass,tokenOf,within,targets,hits,damaged,attack,gritState,spendGrit,confirm,choose,message,effect,change,pick,stamp,mark,erase,MODULE_ID,feature,ruffianLevel,rollHitDice,useCharge} from './common.mjs';
export function encouragementBonus(cha,level){return Math.max(1,level>=10?cha:Math.ceil(cha/2));}
async function encourageTarget(item,t){
    const level=ruffianLevel(item.actor),bonus=encouragementBonus(item.actor.system.abilities.cha.mod,level);
    const options=['saving throws','AC','attack rolls'];if(level>=10)options.push('save DC','death saving throw');
    const choice=await choose(item,'Choose your Encouragement bonus of +'+bonus,options,t.actor);if(!options.includes(choice))return;
    let changes=[];
    if(choice==='saving throws')changes=[change('system.bonuses.abilities.save','add',bonus)];
    if(choice==='AC')changes=[change('system.attributes.ac.bonus','add',bonus)];
    if(choice==='attack rolls')changes=['mwak','rwak','msak','rsak'].map(k=>change('system.bonuses.'+k+'.attack','add',bonus));
    if(choice==='save DC')changes=[change('system.bonuses.spell.dc','add',bonus)];
    if(choice==='death saving throw')changes=[change('system.bonuses.abilities.save','add',0),change('system.attributes.death.bonuses.save','add',bonus)];
    for(const e of t.actor.effects.filter(e=>e.getFlag(MODULE_ID,'encouragement')===true&&e.getFlag(MODULE_ID,'sourceActorUuid')===item.actor.uuid))await erase(e);
    await effect(item,t.actor,'Encouragement — '+choice,{changes,duration:{seconds:12,rounds:2},events:[['combat','encouragement-effect']],data:{encouragement:true,applied:stamp(t),choice}});
    if(['save DC','death saving throw'].includes(choice))await message(item,'Verify '+choice+' bonus of +'+bonus+' on '+t.name+'; apply manually if not reflected.');
}
export async function encourage(actor){
    const item=feature(actor,'inspiring-toughness');if(!item)return;
    const t=await pick(item,60,'Select a creature other than yourself that can see or hear you.');if(t)await encourageTarget(item,t);
}
async function manualEncourage({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid)return;
    if(await confirm(item,'Confirm Grit was just expended (manual fallback).'))await encourage(item.actor);
}
async function expire({document:e,token}){const now=stamp(token);if(now&&now!==e.getFlag(MODULE_ID,'applied'))await erase(e);}
async function notDone({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid)return;
    const state=gritState(item.actor);if(!state)return;
    const options=Array.from({length:state.available+1},(_,i)=>({value:String(i),label:String(i)+' Grit'}));
    const n=Number(await choose(item,'Before a death save, select the Grit to spend.',options));
    if(!Number.isInteger(n)||n<0||n>state.available)return;
    if(n&&!await spendGrit(item.actor,n))return;
    await message(item,'Death save: add +'+n+' to the roll manually. A total of 19 or more counts as a natural 20; adjudicate the recovery.');
}
async function sympatheticPrompt({document:item,workflow}){
    if(!eligible(item)||!attack(workflow)||U().actorUtils.hasUsedReaction(item.actor)||(gritState(item.actor)?.available??0)<3)return;
    const t=hits(workflow).find(t=>t.actor?.uuid!==item.actor.uuid&&damaged(workflow,t.actor));if(!t)return;
    if(await confirm(item,'Sympathetic Counter: can you see/hear '+t.name+'? Use the reaction activity if you want to move toward the attacker and Counter.'))await message(item,'Use Sympathetic Counter, then move toward '+workflow.actor.name+' and make the Counter opportunity attack.');
}
async function sympathetic({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid)return;
    if(!await confirm(item,'Confirm the triggering hit and available reaction, then spend 3 Grit.')||!await spendGrit(item.actor,3))return;
    await message(item,'Move up to your speed toward the attacker and resolve Counter manually.');
}
async function entrance({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid)return;
    if(!await confirm(item,'Confirm you just used Grand Entrance or regained consciousness from a death save. If the latter, resolve Grand Entrance again first.'))return;
    const chosen=await pick(item,60,'Choose eligible allies.',{multiple:true,filter:t=>!U().tokenUtils.isEnemy(tokenOf(item.actor),t)});
    for(const t of chosen)await encourageTarget(item,t);
}
async function unbreakable({document:item,workflow,ditem,targetToken}){
    if(!eligible(item)||!targetToken?.actor||!ditem||ditem.oldHP<=0||ditem.newHP!==0||ditem.totalDamage<=0)return;
    const a=item.actor,t=targetToken.actor,self=a.uuid===t.uuid;
    if(self&&!item.system.uses.value)return;
    if(!self&&(!within(tokenOf(a),targetToken,60)||U().tokenUtils.isEnemy(tokenOf(a),targetToken)||U().actorUtils.hasUsedReaction(a)||(gritState(a)?.available??0)<8))return;
    const max=t.system.attributes.hp.effectiveMax??t.system.attributes.hp.max;
    if(ditem.oldHP+(ditem.oldTempHP??0)-ditem.totalDamage<=-max)return;
    if(!await confirm(item,self?'Use your once-per-long-rest free Last Stand?':'Use your reaction and spend 8 Grit to allow this visible ally to use Last Stand?'))return;
    const h=await rollHitDice(t,item,Math.floor(ruffianLevel(a)/2),ruffianLevel(a));if(!h)return;
    if(self){if(!await useCharge(item))return;}else{if(!await spendGrit(a,8))return;await U().actorUtils.setReactionUsed(a);}
    await h.commit();U().workflowUtils.preventZeroHP(ditem,{targetHP:Math.min(max,h.roll.total)});await h.roll.toMessage({flavor:item.name});
}
export const sentryMacros=[
macro('inspiring-toughness',{roll:[pass('itemRollFinished',manualEncourage)]}),
macro('encouragement-effect',{combat:[pass('actorTurnEnd',expire)]}),
macro('not-done-yet',{roll:[pass('itemRollFinished',notDone)]}),
macro('sympathetic-counter',{roll:[pass('nearbyRollFinished',sympatheticPrompt),pass('itemRollFinished',sympathetic)]}),
macro('inspiring-entrance',{roll:[pass('itemRollFinished',entrance)]}),
macro('unbreakable-allies',{roll:[pass('targetDamageComplete',unbreakable,350),pass('nearbyDamageComplete',unbreakable,350)]})
];
