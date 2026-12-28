# Cash register (v1.2.0 development)

Use Cash register in the application header or Reports. Enter the cash actually present before starting a shift. Tracking is optional; sales outside an open register are excluded. A business can have one open register at a time, with multiple sessions in a day. Sessions persist across restarts and can span midnight; close manually after counting.

Expected cash = opening + gross product sales - refunds + refundable deposits received - deposit returns + cash additions - cash withdrawals. Exchanges are accounted for by their replacement sale and refund, not a second settlement adjustment. Expenses and supplier purchases do not automatically withdraw cash: record an actual cash withdrawal with a reason if paid from the till. This is independent of profit accounting. Record cash additions and withdrawals only for actual non-sale cash movements. Do not re-enter checkout cash or refunds.

Close using actual counted cash. If cash differs from expected, enter a note. A stale expected balance cannot be used to close. Closed sessions are immutable. No forced opening, no automatic closing, no cashier accounts. Negative expected balances are allowed to expose discrepancies, not hidden.

History & exports supports today, week (Monday onward), month, year and custom ranges, grouped by opening local day. Open sessions are provisional. The on-screen report and PDF include period activity totals and individual session breakdowns; CSV contains per-session rows for spreadsheet analysis. Differences are totaled only for closed sessions. Demo exports are marked as sample data. Opening and closing cash are not summed as revenue. Maximum 1000 sessions per export; choose a shorter period if needed. PDF and CSV are shared via Android's available apps, not automatically saved to public folders.

Database/backup schema 35 preserves register sessions and movements. Older supported backups remain readable. Restore/reset includes register records. Tests added but not executed. Physical-device validation, exchange/deposit edge cases, native exports and prior expo-print lockfile synchronization remain pending.
