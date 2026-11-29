import {U,eligible,macro,pass,tokenOf,within,hits,targets,attack,gritState,spendGrit,confirm,choose,message,effect,save,chaDC,stamp,mark,erase,MODULE_ID,feature,ruffianLevel} from './common.mjs';
import {applyFixated} from '../daunting-presence.mjs';
export function beltDice(level){return Math.max(1,Math.min(6,Math.floor(level/3)));}
export function barrageLimit(level){return level>=17?6:level>=9?4:2;}
async function belt({document:item,workflow}){
    if(!eligible(item)||!U().workflowUtils.isAttackType(workflow,'meleeAttack')||!workflow.advantage||workflow.disadvantage||
        hits(workflow).length!==1||!workflow.damageRolls?.length)return;
    const s=stamp(workflow.token?.document);if(!s||item.getFlag(MODULE_ID,'beltTurn')===s||!await confirm(item,'Deal Below the Belt bonus damage?'))return;
    let dice=beltDice(ruffianLevel(item.actor));
    const hurt=feature(item.actor,'make-it-hurt'),available=gritState(item.actor)?.available??0;
    if(hurt&&available>=2){
        const options=[{value:'0',label:'No additional dice'}];for(let n=2;n<=Math.min(available,barrageLimit(ruffianLevel(item.actor)));n+=2)options.push({value:String(n),label:'Spend '+n+' Grit instead of Barrage (+'+n+'d8)'});
        const n=Number(await choose(hurt,'Replace Barrage with extra Below the Belt dice. Confirm Barrage has not already been used for the same attack action.',options));
        if(options.some(o=>Number(o.value)===n)&&n>0&&await spendGrit(item.actor,n))dice+=n;
    }
    let rider='none';const twist=feature(item.actor,'twist-the-knife');
    if(twist){const choice=await choose(twist,'Forgo one damage die for a rider?', ['none','distract','grapple','shove']);if(['distract','grapple','shove'].includes(choice)){rider=choice;dice--;}}
    if(!await mark(item,'beltTurn',s))return;
    if(dice>0)await U().workflowUtils.bonusDamage(workflow,dice+'d8',{damageType:workflow.defaultDamageType,source:item.name});
    if(rider!=='none')U().workflowUtils.setWorkflowProperty(workflow,'ruffianBeltRider',rider);
}
async function twistLate({document:item,workflow}){
    if(!eligible(item))return;
    const rider=U().workflowUtils.getWorkflowProperty(workflow,'ruffianBeltRider'),t=hits(workflow)[0];
    if(!rider||!t?.actor)return;
    if(rider==='distract'){
        const daunting=item.actor.items.find(i=>i.system.identifier==='daunting-presence');
        if(daunting&&await save(item,t,'cha',chaDC(item.actor)))await applyFixated({document:daunting,workflow:{item:daunting,activity:{type:'save'},token:workflow.token,failedSaves:{documents:[t]}}});
    }else await message(item,'Resolve the '+rider+' option of Unarmed Strike against '+t.name+' now.');
}
async function pain({document:item,workflow}){
    if(!eligible(item)||workflow.item?.uuid!==item.uuid)return;
    const t=targets(workflow)[0];if(!within(tokenOf(item.actor),t,5))return;
    const choice=await choose(item,'Choose your Bonus Action Help option.',['normal Help','distract']);
    if(choice==='distract')await effect(item,t.actor,'Pain In the Ass',{events:[['roll','pain-effect']],specialDuration:['turnStartSource']});
    else if(choice==='normal Help')await message(item,'Resolve the normal Help action through CAT/Foundry.');
}
async function painAttack({document:e,workflow}){
    if(!attack(workflow)||!targets(workflow).some(t=>t.actor?.uuid!==e.getFlag(MODULE_ID,'sourceActorUuid')))return;
    workflow.tracker?.disadvantage?.add('ruffian-pain-in-the-ass',e.name);
    U().workflowUtils.setWorkflowProperty(workflow,'ruffianPainConsumed',e.uuid);
}
async function painEnd({document:e,workflow}){if(U().workflowUtils.getWorkflowProperty(workflow,'ruffianPainConsumed')===e.uuid)await erase(e);}
function slippery({document:item,workflow}){
    if(!eligible(item)||!workflow.isCritical||targets(workflow).length!==1)return;
    workflow.isCritical=false;
}
export const opportunistMacros=[
macro('below-the-belt',{roll:[pass('actorDamageRollBonuses',belt,100)]}),
macro('pain-in-the-ass',{roll:[pass('itemRollFinished',pain)]}),
macro('pain-effect',{roll:[pass('actorAttackRollConfig',painAttack),pass('actorAttackRollComplete',painEnd)]}),
macro('make-it-hurt',{}),
macro('twist-the-knife',{roll:[pass('actorRollFinished',twistLate)]}),
macro('slippery-body',{roll:[pass('targetAttackRollComplete',slippery,100)]})
];
