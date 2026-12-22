# UniPOS System Platform contributor rules

- Keep all active development and commits on the `dev` branch. `main` is reserved for stable releases.
- Use Expo SDK 58 and install Expo packages with `npx expo install` so native package versions stay aligned.
- Keep the app offline-capable. SQLite is the source of truth; do not add a required backend or network dependency for POS operations.
- Route all database writes through `src/db/repository.ts`. Multi-row sales and stock deductions must remain inside one SQLite transaction.
- Never allow negative stock. Revalidate stock inside the checkout transaction even when the UI has already validated it.
- Until the approved Phase 2B migration, keep the legacy 60-item seed catalog at zero stock. Use the canonical product name `Ready Mix`.
- Persist picked product photos under the app document directory, not the temporary picker cache.
- Preserve an audit entry for stock, price, product detail, sale, and CSV-import changes.
- Keep the v10 forest theme, selectable accent palettes, and light/dark appearance available across shared components.
- Before release, run `npm run check` and manually exercise POS, Manage, CSV import/export, and checkout failure recovery. For Phase 2A, the owner requested no extensive tests or APK builds; report unexecuted checks.
