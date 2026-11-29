import {MODULE_ID} from '../../../core/constants.mjs';
import {ruffianLevel} from './grit.mjs';
import {gritMaximum} from './rules.mjs';
import {isRuffianFeature, findGrit, nextTurnAfter, countOtherDamaged} from './identity.mjs';

export const DAUNTING_ID = 'ruffian-daunting-presence';
export const FIXATED_ID = 'ruffian-fixated';
const flag = 'fixated';
const pending = new Set();
const utils = () => globalThis.cat.utils;
const entry = {source: MODULE_ID, identifier: FIXATED_ID, rules: 'all'};
const sourceOf = effect => effect.getFlag(MODULE_ID, flag);
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

function sourceToken(item, target) {
    const token = utils().actorUtils.getFirstToken(item.actor);
    return token?.parent?.id === target?.parent?.id ? token : undefined;
}
function validTarget(item, token) {
    return isRuffianFeature(item, 2) && token?.actor && token.actor.uuid !== item.actor.uuid &&
        ['character','npc'].includes(token.actor.type) && !token.actor.statuses.has('dead');
}
function distanceAtOrigin(source, token, origin) {
    if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y)) return;
    const {distanceUtils} = utils();
    const center = token.getCenterPoint();
    const distance = distanceUtils.measureDistance(token.parent, [source.getCenterPoint(),
        {x: center.x + origin.x - token.x, y: center.y + origin.y - token.y}]);
    const sizes = distanceUtils.fromGridSpaces(token.parent, ((source.width - 1) + (token.width - 1)) / 2);
    return Math.max(0, distance - sizes);
}
async function promptSave(item, target) {
    if (!validTarget(item,target)) return;
    const source = sourceToken(item,target);
    if (!source || !utils().tokenUtils.isWithinDistance(source,target,5)) return;
    if (!source.combatant?.combat?.started || source.combatant.combat !== target.combatant?.combat) return;
    const activity = [...item.system.activities].find(a => a.identifier === 'daunting-proximity');
    if (!activity) return;
    const key = item.uuid + '|' + target.uuid;
    if (pending.has(key)) return;
    pending.add(key);
    try {
        const {dialogUtils,queryUtils,workflowUtils} = utils();
        const userId = queryUtils.firstOwner(item.actor,true);
        if (!userId || !await dialogUtils.confirm('Daunting Presence',
            'Force ' + esc(target.name) + ' to make a Charisma saving throw?', {userId})) return;
        await workflowUtils.completeActivityUse(activity,[target],{userId,fast:true,consumeResources:false});
    } finally { pending.delete(key); }
}
async function moved({document:item,token,origin}) {
    if (!validTarget(item,token)) return;
    const source = sourceToken(item,token);
    if (!source || !utils().tokenUtils.isWithinDistance(source,token,5)) return;
    const before = distanceAtOrigin(source,token,origin);
    if (before === undefined || utils().distanceUtils.isWithinRange(token.parent,before,5)) return;
    await promptSave(item,token);
}
async function start({document:item,token}) { await promptSave(item,token); }

export async function applyFixated({document:item,workflow}) {
    if (!isRuffianFeature(item,2) || workflow.item?.uuid !== item.uuid || workflow.activity?.type !== 'save') return;
    const token = workflow.token?.document;
    if (!token) return;
    const {documentUtils} = utils();
    for (const target of workflow.failedSaves?.documents ?? []) {
        if (!validTarget(item,target)) continue;
        const combat = target.combatant?.combat;
        const inCombat = !!combat?.started;
        const data = {sourceActorUuid:item.actor.uuid,sourceTokenUuid:token.uuid,
            combatId:inCombat?combat.id:null,round:inCombat?combat.round:null,turn:inCombat?combat.turn:null};
        const existing = target.actor.effects.filter(e => sourceOf(e)?.sourceActorUuid === item.actor.uuid);
        const flags = {[MODULE_ID]:{[flag]:data},cat:{identifier:FIXATED_ID,
            macros:{combat:[entry],roll:[entry],move:[entry]}}};
        const effect = {name:'Fixated',img:'icons/svg/target.svg',origin:item.uuid,transfer:false,
            disabled:false,duration:inCombat?{}:{seconds:6,startTime:game.time.worldTime},flags};
        // Refresh only the effect from this Ruffian, never another source's fixation.
        for (const old of existing) await documentUtils.deleteDocument(old);
        await documentUtils.createEmbeddedDocuments(target.actor,'ActiveEffect',[effect]);
    }
}
async function expire({document:effect,combat,round,turn}) {
    const data = sourceOf(effect);
    if (!data || combat.id !== data.combatId || !nextTurnAfter(data,round,turn)) return;
    await utils().documentUtils.deleteDocument(effect);
}
async function combatEnd({document:effect,combat}) {
    if (sourceOf(effect)?.combatId === combat.id) await utils().documentUtils.deleteDocument(effect);
}
async function gain({document:effect,workflow}) {
    const data = sourceOf(effect);
    if (!data || workflow.actor?.uuid !== effect.parent?.uuid) return;
    const source = await fromUuid(data.sourceActorUuid);
    if (!source || ruffianLevel(source)<2) return;
    const count = countOtherDamaged(workflow.damageList,source.uuid);
    if (!count) return;
    const grit = findGrit(source);
    if (!grit || Number(grit.system.uses.max)!==gritMaximum(ruffianLevel(source))) return;
    const spent = Number(grit.system.uses.spent);
    if (!Number.isInteger(spent) || spent<=0) return;
    await utils().documentUtils.update(grit,{'system.uses.spent':Math.max(0,spent-count)});
}
async function warnMove({document:effect,token,origin,action,teleport}) {
    const data = sourceOf(effect);
    if (!data || action === 'catForce' || action === 'fall' || teleport) return;
    const source = await fromUuid(data.sourceTokenUuid);
    if (!source || source.parent.id !== token.parent.id) return;
    const old = distanceAtOrigin(source,token,origin);
    const now = utils().tokenUtils.getDistance(source,token);
    if (old === undefined || !Number.isFinite(now) || now <= old+0.01) return;
    const userId = utils().queryUtils.firstOwner(token.actor,true);
    if (userId) await utils().dialogUtils.confirm('Fixated',
        'This movement increases your distance from the Ruffian. Voluntary retreat is not allowed; forced movement is allowed. Review the movement with the GM.',{userId});
}
export const dauntingMacro = {
    source:MODULE_ID,identifier:DAUNTING_ID,rules:'all',
    generic:true,label:'Ruffian — Daunting Presence',documents:['item'],
    move:[{pass:'nearbyMoved',macro:moved,priority:50}],
    combat:[{pass:'nearbyTurnStart',macro:start,priority:50}],
    roll:[{pass:'itemRollFinished',macro:applyFixated,priority:50}]
};
export const fixatedMacro = {
    source:MODULE_ID,identifier:FIXATED_ID,rules:'all',
    combat:[{pass:'actorTurnEnd',macro:expire,priority:50},{pass:'actorCombatEnd',macro:combatEnd,priority:50}],
    roll:[{pass:'actorRollFinished',macro:gain,priority:100}],
    move:[{pass:'actorMoved',macro:warnMove,priority:50}]
};
