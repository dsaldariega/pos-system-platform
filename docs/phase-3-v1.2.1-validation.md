# Phase 3 — transactional input validation

Adopted shared rules for selling option, cash tender, deposit issue/return, refund quantities and reasons. Strict positive quantity parser delegates to shared exact conversion; zero cash supported only when settlement allows it. Validation precedes original checkout, refund and deposit domain checks. Pending requests and replay remain unchanged. Search remains unrestricted. Existing invalid values are retained while editing; submit surfaces field feedback. No DB, version or dependency changes. Test execution and physical device verification pending.
