# HooHoo 5e Automation

Experimental Foundry VTT 14 / D&D 5e 6.1+ module using CAT and Midi-QOL. CPR and DAE are compatible integration targets; CAT already declares DAE as a dependency.

## Install / update
Use this manifest in Foundry Setup → Add-on Modules → Install Module:
```
https://github.com/Hooskin/HooHoo-5e-Automation/releases/latest/download/module.json
```
The URL becomes usable after the first successful release. Update from Foundry Setup → Update Modules.

## Ruffian (2024), first slice
Grit damage reduction in active combat, Grit point gain, turn reset, optional Quick Recovery, short/long rest reset. Experimental, not yet tested inside Foundry. No source rule text is bundled.
Existing character: the class identifier must be `ruffian` and its unique Grit feat must have the correct uses maximum (4 at level 2). Remaining uses represent available Grit points. Disable any duplicate automatic Grit/Quick Recovery triggers; keep existing activities for manual fallback outside combat.

As GM select the token, create a Script Macro with:
```js
await game.modules.get('hoohoo-5e-automation').api.applyRuffian(canvas.tokens.controlled[0]?.actor);
```
Alternatively try attaching the registered generic "Ruffian — Grit & Quick Recovery" on the Grit item via CatKit. Do not attach both independently. The installer preserves other CAT registrations and can be rerun. To detach:
```js
await game.modules.get('hoohoo-5e-automation').api.removeRuffian(canvas.tokens.controlled[0]?.actor);
```
No character recreation or description replacement. If the feat is renamed, pass `{gritItemId: 'your-item-id'}` as second argument.

## 0.2.0 — Intimidating Physique and Barrage
Re-run the same GM macro after updating. It now attaches Quick Reflexes to the existing Intimidating Physique feat, adds a transferable effect for Intimidation proficiency and Strength bonus (avoiding an existing imported bonus), and configures the existing single Barrage Utility activity to consume two Grit points at levels 2–8. It reports skipped features. Grit behavior itself is unchanged.

Quick Reflexes works when Midi-QOL marks an actual opportunity attack (`workflow.AoO`) or Gambit's Premades marks one. If no explicit marker is present, select advantage manually. Review/disable any old AC5e Quick Reflexes effect that uses the broader isOpponentTurn condition. Barrage consumes the resource natively; the player still selects and rolls the additional attack and must respect the Attack action requirement. No automatic extra attack is made.

Optional installer arguments: `physiqueItemId`, `barrageItemId`, `barrageActivityId`. Existing Barrage activities with other consumption targets are not overwritten. A previous configuration is retained for uninstall; if you manually edit Barrage after applying, inspect before removing. No new character or compendium import needed.

Pending: automated extra attack selection, higher-level features and multiplayer tests.

## 0.3.0 — Native CAT integration
Enable HooHoo in CAT's Automation Sources, open the Ruffian's Actor Medkit and use CAT's mass apply / update feature. The compendium registers Grit, Intimidating Physique, Barrage and Daunting Presence using original identifiers, sourceType class:ruffian, and 2024 rules. Back up the actor first: CAT replaces activities, effects and some flags when applying an automation. Grit's existing valid resource and activities are explicitly preserved in preUpdateItem; verify live Grit points after applying. The existing script installer is a legacy fallback for the previous features, not required for native CAT application. Do not run it after applying through CAT.

Daunting Presence: use Bonus Action normally, or accept an automatic proximity saving throw when a creature enters within 5 ft or starts a turn there during the same combat. Failed saves apply a source-specific Fixated effect. It expires at the end of the subsequent target turn; damage to other creatures grants Grit per distinct damaged actor in a workflow. Movement away prompts a warning rather than forcibly reversing the move. The GM adjudicates sight/hearing, forced movement, multi-token actors and edge cases. Outside combat proximity prompts are disabled and bonus-action fixation uses a 6-second fallback. Barrage still uses a native resource cost and the extra attack remains manual. No higher-level or subclass features are added in this release.
 
## 0.4.0 — Main class through level 20 (experimental)
Apply through CAT Actor Medkit. Existing Grit and Barrage receive an update; higher-level features appear when their matching class feats are present. Back up the actor. Combat Readiness is part of Grit rest handling; remove any legacy duplicate enchantment if needed. Barrage uses the imported Ruffian barrage-attacks scale for native consumption. Advanced effects and high-level workflows are untested in Foundry. See docs/ruffian-advanced.md for manual boundaries and test cases.

## 0.5.0 — Four Ruffian creeds (experimental)
Adds 25 subclass records and CAT macros for Bodyguard, Brawler, Opportunist and Sentry. Expertise remains native. Apply matching features using CAT Actor Medkit. See docs/ruffian-subclasses.md for exact manual boundaries and verification requirements. The imported class/subclass identifiers must match CAT's source keys.
 
## 0.6.0 — Azure Research Journal (experimental)
Tidy optional character tab for Blue Mage, 43 book mimicries, knowledge and preparation controls, GM rewards, and CAT records for the four existing Grey mimicries plus Azure Lore and Libra. See docs/blue-mage.md for migration and manual limits.

## 0.7.0 — Objets magiques (experimental)
Import Collier du molosse from HooHoo — Objets magiques. Equip it and use Hurlement. Place the 15 ft cone and verify all affected targets (including allies); Midi-QOL resolves the fixed Strength DC 13. CAT pushes failed saves 10 ft. One native item use; GM restores it manually until the Daily recharge convention is set. See docs/items.md for test cases and collision/manual fallback.

## Release
Increment module.json version and matching versioned download URL. Push to main; workflow validates and publishes new release assets. Existing releases are not overwritten. Use Node 24, actions/checkout@v5 and actions/setup-node@v5. Verify the Actions run before distributing the manifest.
