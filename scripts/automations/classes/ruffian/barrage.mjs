import {MODULE_ID} from '../../../core/constants.mjs';
const backupKey = 'barrageConsumption';
export function barrageCost(extraAttacks, level) {
    const max = level >= 17 ? 3 : level >= 9 ? 2 : level >= 2 ? 1 : 0;
    if (!Number.isInteger(extraAttacks) || extraAttacks < 1 || extraAttacks > max) return null;
    return extraAttacks * 2;
}
export async function configureBarrage(item, grit, level, {activityId} = {}) {
    if (level < 2 || level > 20) throw new Error('Invalid Ruffian level.');
    const activities = [...item.system.activities].filter(a => a.type === 'utility' &&
        (!activityId || a.id === activityId));
    if (activities.length !== 1) throw new Error('Barrage needs exactly one Utility activity (or specify barrageActivityId).');
    const activity = activities[0];
    const source = activity.toObject();
    const before = source.consumption;
    if (!before || !Array.isArray(before.targets)) throw new Error('Invalid Barrage activity consumption.');
    if (before.targets.length > 1 || before.targets.some(t => t.type !== 'itemUses' ||
        (t.target && t.target !== grit.id))) {
        throw new Error('Barrage already has other consumption targets; no changes made.');
    }
    const after = foundry.utils.deepClone(before);
    after.targets = [{type: 'itemUses', target: grit.id, value: '2', scaling: {mode: 'amount', formula: '2'}}];
    after.scaling = {...after.scaling, allowed: true, max: '@scale.ruffian.barrage-attacks'};
    const path = 'system.activities.' + activity.id + '.consumption';
    const backup = item.getFlag(MODULE_ID, backupKey);
    if (backup && backup.activityId !== activity.id) throw new Error('Another Barrage activity is already configured.');
    await item.update({[path]: after,
        ['flags.' + MODULE_ID + '.' + backupKey]: {activityId: activity.id, gritId: grit.id, before: backup?.before ?? before}});
    return activity;
}
export async function removeBarrage(item) {
    const backup = item.getFlag(MODULE_ID, backupKey);
    if (!backup) return;
    const activity = item.system.activities.get(backup.activityId);
    if (!activity) return;
    const targets = activity.toObject().consumption?.targets ?? [];
    if (targets.length !== 1 || targets[0].type !== 'itemUses' || String(targets[0].value) !== '2' ||
        targets[0].target !== backup.gritId) {
        ui.notifications.warn('HooHoo: Barrage was edited after installation; leaving consumption untouched.');
        return;
    }
    await item.update({['system.activities.' + activity.id + '.consumption']: backup.before,
        ['flags.' + MODULE_ID + '.-=' + backupKey]: null});
}
