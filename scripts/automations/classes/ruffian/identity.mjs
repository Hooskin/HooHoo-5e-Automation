import {ruffianLevel} from './grit.mjs';
export function isRuffianFeature(item, level = 1) {
    if (!item?.actor || ruffianLevel(item.actor) < level) return false;
    const origin = globalThis.cat?.utils?.itemUtils?.getAdvancementSourceKey?.(item);
    return !origin || origin === 'class:ruffian';
}
export function findGrit(actor) {
    const matches = actor.items.filter(i => i.type === 'feat' &&
        (i.system.identifier === 'grit' || i.name.trim().toLowerCase() === 'grit'));
    return matches.length === 1 ? matches[0] : undefined;
}
export function nextTurnAfter(applied, round, turn) {
    return Number.isInteger(round) && Number.isInteger(turn) &&
        (round > applied.round || (round === applied.round && turn > applied.turn));
}
export function countOtherDamaged(entries, sourceActorUuid) {
    return new Set((entries ?? []).filter(e => e.actorUuid && e.actorUuid !== sourceActorUuid &&
        ((e.hpDamage ?? 0) + (e.tempDamage ?? 0)) > 0).map(e => e.actorUuid)).size;
}
