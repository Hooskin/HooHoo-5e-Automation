# Ruffian — 2024

Reference: https://github.com/TheGiddyLimit/homebrew/blob/master/class/alterNERDtive%3B%20The%20Ruffian%20Revised.json (v1.0, 2025-10-19; alterNERDtive, The Baster, u/ImWildsoul).

CAT API: https://github.com/chrisk123999/covens-automation-toolkit/wiki/Using-the-API and https://github.com/chrisk123999/covens-automation-toolkit/wiki/Events. Implementation references: CAT scripts/lib/macros.mjs and scripts/utilities/workflowUtils.mjs; CPR deflectAttacks.mjs for workflow pattern. No copied homebrew descriptions.

## Manual integration test checklist
- Level 2, Grit maximum 4, spent 4: take positive damage, accept reduction, verify remaining damage and one Grit point only if damage remains.
- Reject dialog: unchanged damage and resource. Fully negated damage: no Grit. Test temporary HP, resistance, and two simultaneous damage workflows.
- Second hit before next turn: no second reduction. Next own turn: availability resets; accept or reject Quick Recovery; higher existing temporary HP remains unchanged.
- Short and long rest: Grit goes to zero. Check multiclass and player/GM ownership and combat end/restart. Outside active combat use existing manual feature.
- Verify CAT registration, document scope, dialog routing, and damage card application in the actual installed versions before live play.
- Known limitations: damage gain currently evaluated immediately after Grit reduction, not after subsequent macros; damage not processed via CAT is not intercepted; counter stored on item and only reset on turn start/rest; no distributed transaction across concurrent clients.
