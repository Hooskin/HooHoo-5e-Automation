export function gritMaximum(level) {
    if (!Number.isInteger(level) || level < 1 || level > 20) throw new RangeError('Invalid Ruffian level');
    return Math.min(12, 4 + Math.floor((level - 1) / 2));
}
export function reductionsPerTurn(level) {
    if (!Number.isInteger(level) || level < 1 || level > 20) throw new RangeError('Invalid Ruffian level');
    return 1 + Math.floor(level / 5);
}
export function recoveryHP(points, proficiency) {
    return Math.max(0, points * proficiency);
}
export function nextSpent(spent, maximum, remainingDamage) {
    return remainingDamage > 0 ? Math.max(0, Math.min(maximum, spent) - 1) : spent;
}
