# UniPOS System Platform contributor rules

- Keep all active development and commits on the `dev` branch. `main` is reserved for stable releases.
- Use Expo SDK 58 and install Expo packages with `npx expo install` so native package versions stay aligned.
- Keep the app offline-capable. SQLite is the source of truth; do not add a required backend or network dependency for POS operations.
- Route new operational writes through the universal session and transactional repositories; retain legacy repository only for compatibility/recovery; schema changes belong in the startup migration module. Multi-row sales and stock deductions must remain inside one SQLite transaction.
- Never allow negative stock. Revalidate stock inside the checkout transaction even when the UI has already validated it.
- Never seed products automatically. Retain the legacy seed fixture for historical regression coverage; preserve all existing catalog records.
- Persist picked product photos under the app document directory, not the temporary picker cache.
- Preserve an audit entry for stock, price, product detail, sale, and CSV-import changes.
- Keep the v10 forest theme, selectable accent palettes, and light/dark appearance available across shared components.
- Before release, run `npm run check` and manually exercise POS, Manage, CSV import/export, and checkout failure recovery. For incremental phases, the owner requested no extensive tests or APK builds; report unexecuted checks.
