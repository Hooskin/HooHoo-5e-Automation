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

Pending: Daunting Presence/Fixated, automated extra attack selection, higher-level Barrage configuration, full CatKit automation compendium and multiplayer tests.

## Release
Increment module.json version and matching versioned download URL. Push to main; workflow validates and publishes new release assets. Existing releases are not overwritten. Use Node 24, actions/checkout@v5 and actions/setup-node@v5. Verify the Actions run before distributing the manifest.
