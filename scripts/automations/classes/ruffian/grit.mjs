import {MODULE_ID} from '../../../core/constants.mjs';
import {gritMaximum, reductionsPerTurn, recoveryHP, nextSpent} from './rules.mjs';

export const GRIT_ID = 'ruffian-grit';
const counter = 'flags.' + MODULE_ID + '.gritReductions';
const pending = new Set();
const utils = () => globalThis.cat.utils;

export function ruffianLevel(actor) {
    const classes = actor?.items?.filter(i => i.type === 'class' && i.system.identifier === 'ruffian') ?? [];
    return classes.length === 1 ? Number(classes[0].system.levels) : 0;
}
function getGrit(scope) {
    const item = scope.document;
    if (item?.documentName !== 'Item' || item.type !== 'feat') return;
    const actor = item.actor;
    const level = ruffianLevel(actor);
    if (!Number.isInteger(level) || level < 1 || level > 20) return;
    const maximum = Number(item.system.uses?.max);
    const spent = Number(item.system.uses?.spent);
    if (maximum !== gritMaximum(level) || !Number.isInteger(spent) || spent < 0 || spent > maximum) return;
    return {item, actor, level, maximum, spent};
}

export async function reduce(scope, {protect = false} = {}) {
    const data = getGrit(scope);
    const ditem = scope.ditem;
    if (!data || !ditem || !(ditem.totalDamage > 0)) return;
    const {item, actor, level, maximum} = data;
    // Only automate combat damage: outside combat no unambiguous turn reset.
    if (!game.combat?.started || !game.combat.combatants.some(c => c.actor?.uuid === actor.uuid)) return;
    if ((!protect && ditem.actorUuid !== actor.uuid) || pending.has(item.uuid)) return;
    const used = Number(item.getFlag(MODULE_ID, 'gritReductions') ?? 0);
    if (!Number.isInteger(used) || used < 0 || used >= reductionsPerTurn(level)) return;
    pending.add(item.uuid);
    try {
        const {dialogUtils, queryUtils, workflowUtils, documentUtils} = utils();
        const userId = queryUtils.firstOwner(actor, true);
        if (!userId) return;
        if (!await dialogUtils.confirm(protect ? 'Protection' : 'Grit Damage Reduction',
            (protect ? 'Incoming damage to nearby creature: ' : 'Incoming damage: ') + ditem.totalDamage + '. Reduce by 1d8 + ' + level + '?',
            {userId})) return;
        const roll = await new Roll('1d8 + @level', {level}).evaluate();
        const spent = Number(item.system.uses.spent);
        const updated = await documentUtils.update(item, {[counter]: used + 1});
        if (!updated) return;
        workflowUtils.modifyDamageAppliedFlat(ditem, -roll.total);
        const newSpent = nextSpent(spent, maximum, ditem.totalDamage);
        if (newSpent !== spent) await documentUtils.update(item, {'system.uses.spent': newSpent});
        await roll.toMessage({speaker: ChatMessage.getSpeaker({actor}), flavor: 'Grit Damage Reduction'});
    } finally {
        pending.delete(item.uuid);
    }
}

async function turnStart(scope) {
    const data = getGrit(scope);
    if (!data) return;
    const {item, actor, maximum, spent} = data;
    const {documentUtils, queryUtils, dialogUtils} = utils();
    await documentUtils.update(item, {[counter]: 0});
    const temp = recoveryHP(maximum - spent, Number(actor.system.attributes.prof));
    if (!Number.isFinite(temp) || temp <= (actor.system.attributes.hp.temp ?? 0)) return;
    const userId = queryUtils.firstOwner(actor, true);
    if (!userId) return;
    if (!await dialogUtils.confirm('Quick Recovery', 'Gain ' + temp + ' temporary HP?', {userId})) return;
    if (temp > (actor.system.attributes.hp.temp ?? 0)) {
        await documentUtils.update(actor, {'system.attributes.hp.temp': temp});
    }
}

async function rest(scope) {
    const data = getGrit(scope);
    if (!data) return;
    const retain = data.level >= 5 ? Math.ceil(data.maximum / 3) : 0;
    await utils().documentUtils.update(data.item, {'system.uses.spent': data.maximum - retain, [counter]: 0});
}

export const gritMacro = {
    source: MODULE_ID, identifier: GRIT_ID, rules: 'all',
    generic: true, label: 'Ruffian — Grit & Quick Recovery',
    documents: ['item'],
    roll: [{pass: 'targetDamageFlatReductions', macro: reduce, priority: 200}],
    combat: [{pass: 'actorTurnStart', macro: turnStart, priority: 50}],
    rest: [{pass: 'actorShort', macro: rest, priority: 50}]
};
