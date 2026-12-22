# UniPOS System Platform — Phase 2A

## Domain boundaries

- Platform identity: installed app name and stable package identifiers.
- Business profile: independent business identity, PHP currency and immutable template selection.
- Template registry: AgriVet is the only available template; other IDs are reserved.
- Layout: Product Grid and Compact List identifiers; only the existing grid is implemented today.
- Appearance: separate light/dark/system mode and customizable color model; runtime persistence and contrast validation are later work.
- Operations: existing sales, cart, inventory and SQLite logic remain unchanged.

## Approved roadmap

Multi-business-ready persistence with one business initially; empty inventory for new businesses; single-page landscape onboarding; coming-soon template cards; customizable colors; two layouts; permanently locked template selection; PHP only; Activity navigation; local and optional cloud backup. Cloud provider remains undecided.

## Phase boundary

Phase 2A introduces types, defaults, validation policies and platform identity only. Runtime business identity uses the legacy display fallback until Phase 2B/4. The existing database name, Android package, iOS bundle identifier, Expo slug, scheme and seed behavior remain unchanged. No schema migration, product creation, onboarding, new layout, backup service or custom theme UI is implemented here. Template immutability is a domain guard now; persistence enforcement follows in later phases. Existing numeric storage and calculations are unchanged.

Phase 2B must inspect historical schemas and validate recoverable migration before changing initialization. Phase 2C scopes repositories. Phase 2D extracts shared POS operations. Phase 2E reviews parity and documentation.

## Validation

Run npm run typecheck and npm test locally; npm run check additionally invokes Expo Doctor and an Android export. Physical-device validation is required before release.
