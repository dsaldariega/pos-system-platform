# v1.2.0 integration hardening

Source changes only; no release version bump, main merge, APK build or device test.

- F01: expo-print is declared but not locked. On the development machine run npx expo install expo-print and commit the resulting compatible package.json/package-lock.json changes. Do not hand-invent registry metadata. This remains a release gate.
- F02: resumed drafts remain available on restart. Edits are persisted before updating the visible cart; re-holding updates the same record. Pending checkout carries the draft ID and atomically removes the draft only upon confirmed sale resolution; cancellation retains the draft. Removing the last item or clearing the order explicitly discards the draft.
- F03: backup schema 36 includes held drafts when present; older versions remain accepted. Reset recovery snapshots and restore retain these records. Pending checkout still blocks backup and restore. The database schema remains 36.
- F04: verify a staged PDF before replacing the existing file, keep a recoverable previous copy during replacement.
- F05: replay costing history only since the latest depleted inventory pool; existing product movement index is reused. Long-running never-depleted pools still require profiling.
- F06: register period report computes session totals in one aggregate SQL read instead of individual bridge calls; closed-session checks remain.
- F07: hold/resume controls move from catalog filters into the current order area.
- F08: keep stocktake drafts ephemeral for now.
- F09: reconcile branch history at release; no net main-only file changes were observed.

Local validation remains required: npm run typecheck, npm test, npm run doctor, npm run bundle:check, direct upgrade from v1.1.0 and physical-device checks (including crash recovery and receipt replacement). No tests were executed by the source editor.
