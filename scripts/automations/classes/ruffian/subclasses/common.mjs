import {MODULE_ID} from '../../../../core/constants.mjs';
import {ruffianLevel} from '../grit.mjs';
import {gritState,spendGrit,isFixatedOn} from '../resources.mjs';
export {MODULE_ID,ruffianLevel,gritState,spendGrit,isFixatedOn};
export const specs = {"protection":{"subclass":"bodyguard","level":3},"shield-bash":{"subclass":"bodyguard","level":3},"get-behind-me":{"subclass":"bodyguard","level":6},"meat-shield":{"subclass":"bodyguard","level":10},"drawing-attention":{"subclass":"bodyguard","level":14},"sacrifice":{"subclass":"bodyguard","level":18},"iron-fists":{"subclass":"brawler","level":3},"thick-hide":{"subclass":"brawler","level":3},"feint":{"subclass":"brawler","level":6},"inexplicable-strength":{"subclass":"brawler","level":6},"duel":{"subclass":"brawler","level":10},"reeling-strikes":{"subclass":"brawler","level":14},"cripple":{"subclass":"brawler","level":18},"below-the-belt":{"subclass":"opportunist","level":3},"pain-in-the-ass":{"subclass":"opportunist","level":3},"make-it-hurt":{"subclass":"opportunist","level":6},"twist-the-knife":{"subclass":"opportunist","level":10},"slippery-mind":{"subclass":"opportunist","level":14},"slippery-body":{"subclass":"opportunist","level":18},"inspiring-toughness":{"subclass":"sentry","level":3},"not-done-yet":{"subclass":"sentry","level":3},"sympathetic-counter":{"subclass":"sentry","level":6},"inspiring-toughness-improvement":{"subclass":"sentry","level":10},"inspiring-entrance":{"subclass":"sentry","level":14},"unbreakable-allies":{"subclass":"sentry","level":18}}; 
export const U=()=>globalThis.cat.utils;
export const owner=a=>U().queryUtils.firstOwner(a,true);
export const ref=id=>({source:MODULE_ID,identifier:'ruffian-'+id,rules:'all'});
export const pass=(p,fn,priority=50)=>({pass:p,macro:fn,priority});
export const macro=(id,descriptor)=>({...ref(id),...descriptor});
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const tokenOf=a=>U().actorUtils.getFirstToken(a);
export function eligible(item,identifier=item?.system?.identifier) {
    const spec=specs[identifier], actor=item?.actor;
    if(!spec||!actor||ruffianLevel(actor)<spec.level)return false;
    const ids=[spec.subclass,'ruffian-creed-'+spec.subclass];
    const subclass=actor.items.find(i=>i.type==='subclass'&&ids.includes(i.system.identifier)&&
        (i.system.classIdentifier==='ruffian'||i.class?.system.identifier==='ruffian'));
    if(!subclass)return false;
    const origin=U().itemUtils.getAdvancementSourceKey(item);
    return !origin||origin==='class:ruffian'||ids.some(id=>origin==='subclass:'+id);
}
export function feature(actor,id) {return actor?.items.find(i=>i.system.identifier===id&&eligible(i,id)&&i.flags.cat?.automation?.source===MODULE_ID);}
export function confirm(item,content,actor=item.actor){const userId=owner(actor);return userId?U().dialogUtils.confirm(item.name,content,{userId}):false;}
export function choose(item,content,options,actor=item.actor){const userId=owner(actor);return userId?U().dialogUtils.selectDialog(item.name,content,{label:'Choice',name:'choice',options:{options}},{userId}):undefined;}
export function message(item,content){return ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:item.actor}),content:'<p><strong>'+esc(item.name)+':</strong> '+esc(content)+'</p>'});}
export const targets=w=>w.targets?.documents??[];
export const hits=w=>w.hitTargets?.documents??[];
export const damaged=(w,a)=>w.damageList?.some(d=>d.actorUuid===a.uuid&&((d.hpDamage??0)+(d.tempDamage??0))>0);
export const within=(a,b,range)=>!!a&&!!b&&a.parent.id===b.parent.id&&U().tokenUtils.isWithinDistance(a,b,range);
export const attack=w=>U().workflowUtils.isAttackType(w,'attack');
export const unarmed=w=>U().workflowUtils.isAttackType(w,'meleeAttack')&&w.activity?.attack?.type?.classification==='unarmed';
export const hasShield=a=>a.items.some(i=>i.type==='equipment'&&i.system.equipped&&(i.system.type?.value==='shield'||i.system.armor?.type==='shield'));
export const thickHide=a=>!hasShield(a)&&!a.items.some(i=>i.type==='equipment'&&i.system.equipped&&['medium','heavy'].includes(i.system.type?.value??i.system.armor?.type));
export const chaDC=a=>8+Number(a.system.attributes.prof)+Number(a.system.abilities.cha.mod);
export function attackDC(w){const id=w.attackRoll?.options?.ability??w.activity?.ability;const mod=Number(w.actor?.system.abilities?.[id]?.mod);return Number.isFinite(mod)?8+Number(w.actor.system.attributes.prof)+mod:undefined;}
export function stamp(token){const c=token?.combatant?.combat;return c?.started?c.id+':'+c.round+':'+c.turn:undefined;}
export async function mark(item,key,value){return !!await U().documentUtils.update(item,{['flags.'+MODULE_ID+'.'+key]:value});}
export function change(key,type,value,priority){return {key,type,value:String(value),...(priority?{priority}:{})};}
export async function effect(item,actor,name,{changes=[],events=[],duration={seconds:6,rounds:1},specialDuration=[],data={},statuses=[]}={}){
    const flags={ [MODULE_ID]:{...data,sourceActorUuid:item.actor.uuid},cat:{macros:Object.fromEntries(events.map(([type,id])=>[type,[ref(id)]]))} };
    return U().effectUtils.createEffects(actor,[{name,img:item.img,origin:item.uuid,transfer:false,duration,statuses,system:{changes},flags}],{specialDuration});
}
export async function erase(e){return U().documentUtils.deleteDocument(e);}
export async function save(item,target,ability,dc,disadvantage=false){if(!Number.isFinite(dc))return;const r=await U().rollUtils.requestRoll(target.actor,'save',ability,{rollDC:dc,disadvantage});return r? r.total<dc:undefined;}
export async function useCharge(item){const v=Number(item.system.uses.value),s=Number(item.system.uses.spent);return v>0&&Number.isInteger(s)&&!!await U().documentUtils.update(item,{'system.uses.spent':s+1});}
export async function pick(item,range,content,{multiple=false,filter=()=>true,skip=true}={}){
    const source=tokenOf(item.actor);if(!source)return multiple?[]:undefined;
    const candidates=U().tokenUtils.findNearby(source,range).filter(t=>t.actor&&t.actor.uuid!==item.actor.uuid&&filter(t));
    if(!candidates.length)return multiple?[]:undefined;
    const selection=await U().dialogUtils.selectTargetDialog(item.name,content,candidates,{type:multiple?'multiple':'one',maxAmount:multiple?candidates.length:1,userId:owner(item.actor),skipDeadAndUnconscious:skip});
    return selection?.result??(multiple?[]:undefined);
}
export async function rollHitDice(actor,item,max,add=0){
    const selection=await U().dialogUtils.selectHitDie(actor,item.name,'Choose hit dice (no Constitution modifier).',{max,userId:owner(actor)});
    const chosen=Array.isArray(selection)?selection.filter(s=>s.amount>0):[];
    if(!chosen.length||chosen.reduce((n,s)=>n+s.amount,0)>max||chosen.some(s=>!Number.isInteger(s.amount)||s.document?.type!=='class'||!/^d(6|8|10|12)$/.test(s.document.system.hd.denomination)||s.amount>s.document.system.levels-s.document.system.hd.spent))return;
    const roll=await new Roll(chosen.map(s=>s.amount+s.document.system.hd.denomination).join(' + ')+' + '+add).evaluate();
    return {roll,commit:()=>U().documentUtils.updateEmbeddedDocuments(actor,'Item',chosen.map(s=>({_id:s.document.id,'system.hd.spent':s.document.system.hd.spent+s.amount})))};
}
