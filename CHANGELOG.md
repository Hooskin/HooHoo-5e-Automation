# Changelog

## 0.9.5 — Trace icons and Tourment FX
- Fix missing school-label dependency in the decorative Trace effect; use packaged high-contrast school badges and explicit token icon visibility.
- Strengthen Effroi shadow wisps, Regard focus reticle and Étreinte rotating chains, without changing spell mechanics.

## 0.9.4 — Trace diagnostics and live resources
- Read completed Midi-QOL workflows independently of attached CAT macros; require actual native spell-slot expenditure.
- Visual Trace marker on caster, compatible known petals, explicit skipped-Trace diagnostics.
- Edit current ink and awakening uses directly; brush flow varies with remaining uses.

## 0.9.3 — Sigil dialogs and Oppression
- Replace the permanent spell detail pane with a native DialogV2 on clicking a petal; native cast and item sheet actions.
- Uppercase Sigil names using Google Fonts Reggae One with local fallback; keep styles scoped.
- Oppression uses the D&D5e 6.1 native movement bonus and sourceStart expiry, with source actor origin; runtime validation required.

## 0.9.2 — Calligraphe : Encre vivante
- Nine-petal ritual diagram with original WEBP seals, current token portrait, per-sigil animated FX, native ink bottle and awakening brush.
- Read actual actor resources, known spells, live combat Trace and awakening; launch existing native activities. Animate confirmed conjunctions only.
- Keep progression and legacy reattachment controls; isolated styles and reduced-motion support. No new spell-effect automation.

## 0.9.1 — Legacy Calligraphe compatibility
- Recognize original hoohoo-calligraphe class, spell/feature identifiers and native technique choices.
- GM opt-in reattachment in place, preserving existing actor, class, item and activity IDs, uses spent and advancement UUIDs. Requires data-only legacy module 1.0.1; do not import a second class.

## 0.9.0 — Calligraphe foundations (experimental)
- Homebrew Calligraphe class, nine Sigils, Trait d’encre, three Grandes Œuvres and native ink/awakening/recovery features.
- Neutral Tidy Calligraphie tab, GM knowledge selection, one-way slot absorption, CAT awakening and combat Trace/Conjunction prototype.
- Partial spell effects and manual techniques/traditions; see docs/calligraphe.md. Do not run alongside old automation. Runtime verification required.

## 0.8.4
- Fix silent Dragon Change Shape failure after CAT installation: resolve form using stable activity IDs and native visibility.identifier; support already-installed 0.8.1 activities without reimport.
- Report unrecognized activities and transformation exceptions explicitly; add regression tests based on serialized D&D5e 6.1 activity structure.

## 0.8.3
- Replace nonexistent dragon.svg icon; repair existing HooHoo Change Shape item artwork on GM ready, preserving custom icons.

## 0.8.2
- Synchronize Dragon Change Shape token textures with Dynamic Token Ring subject textures.
- Allow optional separate ring subject/scale and partial per-form artwork configuration without resetting other forms.

## 0.8.1
- Filter Tidy Quadrone item sections using the form effect; preserve unrelated inventory.
- Restrict prototype to the Gold Dragon subclass, use numeric natural AC and native rest configuration.

## 0.8.0 — Experimental homebrew
- Add Kovenwald Dragon Change Shape, three native activities and form-specific filtering under scripts/homebrew/dragon.
- Separate Commoner HP pool, original mental stats/proficiencies/spells, Enhanced/Dragon shared resources, native size and token art effect changes.
- Configure form textures via GM API. Runtime validation required; full Dragon class automation deferred.

## 0.7.3
- Make Apply preparation a full-width sticky primary action in the Azure journal.
- Display unsaved changes, pending activation/removal, and actual prepared/attuned states; separate GM tools and prevent repeated apply requests.
- Confirm successful application with a notification. Preparation rules unchanged.

## 0.7.2
- Replace actor-owned skill stance effects with native conditional transferable item effects for Opo-opo, Goblin and Gremlin.
- Migrate old skill effects and add Azure passive repair/diagnostic button.

## 0.7.1
- Seven additional Blue Mage combat mimicries, event-driven CAT checks and Queen Hawk linked effects.
- Preserve intentionally manual Owl, Crab and Mantis; partial implementations marked in Azure.

## 0.7.0 — Experimental
- Add magic equipment compendium and Collier du molosse (Hurlement — Daily).
- Native cone save and charge expenditure; CAT push on failed saves. Manual Daily recharge pending campaign convention.
- Runtime verification required.

## 0.6.2
- Six additional attuned passive mimicries (three partial), CAT records and status-aware effect synchronization.
- Distinguish partial passive automation in Azure Research Journal.

## 0.6.1
- Synchronize Opo-opo's Agility via a non-expiring actor-owned passive effect.
- Upgrade Athletics and Acrobatics to at least proficiency without modifying base values or overriding expertise.
- Disable legacy Opo-only effects; reconcile after attunement changes and CAT application.

## 0.6.0 — Experimental
- Azure Research Journal conditional Tidy tab, book catalogue and custom reward registration.
- Blue Mage 2014 CAT compendium: four mimicries, Azure Lore, Libra.
- Preserve existing healing pool and spell preparation during CAT application.
- Native spell preparation remains accessible; live testing required.

## 0.5.0 — Experimental
- Four Ruffian creeds, 25 CAT compendium records.
- Protection shares Grit damage reduction uses.
- Shared expenditure event for Sentry Encouragement.
- Fix Find Weakness damage cancellation utility.
- Manual boundaries documented; Foundry runtime verification required.

## 0.4.0 — Experimental
- Native CAT records for the remaining base Ruffian features, levels 3–20.
- Shared Grit resource helpers; Combat Readiness rest handling and Barrage scaling.
- Advanced CAT macros with explicit manual fallbacks; see docs/ruffian-advanced.md.
- Runtime testing required; subclasses not included.

## 0.3.0 — Experimental
- Native CAT automation compendium for four Ruffian features, class-qualified registration.
- Daunting Presence proximity and bonus-action saves, source-specific Fixated, Grit gain and movement warning.
- Protect existing Grit uses and activities during native CAT application.
- Compile LevelDB compendium in release workflow.
- No higher-level or subclass automation; runtime tests pending.

## 0.2.0 — Experimental
- Intimidating Physique transferable skill effect and CAT Quick Reflexes macro.
- Barrage native resource consumption configuration at levels 2–8.
- Extend existing-character installer with per-feature diagnostics.
- Preserve working Grit implementation; add pure rules tests.
- Foundry runtime validation outstanding.

## 0.1.0 — Experimental
- Initial organized module and release pipeline.
- Ruffian Grit / Quick Recovery prototype with opt-in attachment to existing feat.
- Rule progression tests; Foundry runtime validation outstanding.
