# Kovenwald — Dragon Change Shape (experimental)

Source: Monster Classes II, Eulum 5etools conversion (same source identifier as Tifa). Enhanced is campaign homebrew. Apply Change Shape from the HooHoo — Homebrew CAT pack to the existing MCII feat via Medkit; do not duplicate the class or actor. Choose the initial form using the appropriate activity. Only actors with the Dragon MCII class, Gold Dragon MCII subclass and Change Shape MCII feat are eligible.

Commoner: STR/DEX/CON 10, 4 HP, Medium, walk 30 ft, no fly, no draconic darkvision or fire resistance, native armor calculation, original mental stats, proficiencies and spells. Enhanced: full Dragon features, Medium, no flight; Dragon: Large, fly 30 ft, Huge/fly 60 ft at level 20; natural AC 14+prof and Gold resistance (immunity at level 11). This first implementation targets Tifa/Gold Dragon only; other dragon colors require further configuration. Inventory not deleted; weapons/armor restriction and creature type require manual adjudication. Tabaxi racial active features hidden because Tabaxi represents the appearance, not an additional dragon race. Existing Tabaxi proficiencies remain as imported. Hidden dragon features remain in the actor; ordinary recoverAll short/long rest uses restored by hook. Activity-level/custom recovery, other rest and HP interactions must be validated; no new class abilities implemented.

GM configure textures once, using actual file paths:
```js
await game.modules.get('hoohoo-5e-automation').api.configureDragon(game.actors.getName('Tiffanel Thaadrakthyr'), {
  commoner: 'path/to/commoner.webp', enhanced: 'path/to/enhanced.webp', dragon: 'path/to/dragon.webp'
});
```
Empty values retain existing token art. Native token effects, not a rewrite of prototype token dimensions. Rutz Diorama impostor/model change not implemented. The active named effect indicates the current form. No new sheet tab. Tidy Quadrone's prepareSheetContext hook filters the managed hidden items from features, action sections and inventory sections, retaining unrelated items. Favorites and other sheet variants need in-game verification.

The commoner HP pool is separate. Normal D&D5e damage overflow is captured from dnd5e.preApplyDamage. Direct HP updates at 0 revert to dragon; if Midi clamps damage without calling that hook, excess must be manually applied, with a warning. Temporary HP remains shared. Long resting while commoner does not automatically heal the saved dragon HP pool; adjudicate manually. If the effect/state is damaged, do not delete flags manually: restore saved HP first. GM API changeDragonForm(actor, 'dragon', {overflow: 0}) can return the actor to Dragon. No live Foundry or Tidy tests; check effects, HP and item hiding before session.

## Dynamic Token Rings (0.8.2)

Existing string paths are supported; a path now overrides both token.texture.src and token.ring.subject.texture. Ring enablement, colors and effects remain unchanged. To set just the dragon form without replacing the other form configurations:

```js
await game.modules.get('hoohoo-5e-automation').api.configureDragon(game.actors.getName('Tiffanel Thaadrakthyr'), {
  dragon: {
    token: 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/bestiary/tokens/MM/Young%20Gold%20Dragon.webp',
    scale: 1
  }
});
```

For best reliability use a locally imported image path instead of an external link. A separate transparent ring subject can be provided using the optional `subject` field. Omitted forms retain their configuration, and `null` clears an individual form's artwork overrides. Reverting to an unconfigured form uses the original underlying token and ring textures. No portrait or Rutz Diorama model changes are made. The same URL may contain a baked frame; use a transparent subject if necessary.
