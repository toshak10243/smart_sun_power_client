# Production verification — 28 November 2026

## Results

- Backend automated workflow, notification routing and deletion/rollback tests: **42 passed**. These use mocked database/file dependencies; they are not a complete production database integration test.
- Backend JavaScript syntax validation: **54 files checked, no failures**.
- Flutter final full suite: **42 passed**, including the added regression test for blank intake and selectable inverter phase.
- Flutter full analyzer: **0 errors, 14 warnings, 336 informational findings**. Warnings concern unused fields/imports/elements and redundant null operators. Analysis is not lint-clean.
- Web production build: successful. Large JavaScript bundle warning remains (about 10.9 MB uncompressed / 3 MB gzip).
- Full web ESLint baseline: **314 findings (300 errors, 14 warnings)**. Found and fixed all four undefined identifiers in SalesDashboard, plus a duplicate style property in Dashboard. Remaining hook, unused-code and other lint findings have not all been resolved; do not interpret a successful build as a clean lint result.
- Live authenticated read-only API audit: **100 checks passed, 0 unexpected responses**, covering one active user per role across all nine roles plus unauthenticated access checks. No 500 responses in these requests.

## Live coverage

- All roles: profile, notifications/history, unread count, back-office metadata, queue and document repository.
- Admin/Manager/Sales: leads list, follow-up directory, dashboards, one accessible lead detail/followups/activity/status history.
- Admin/Manager: closed-lead report and user statistics.
- Admin: settings, users, manager assignments. Manager: team endpoint.
- Access checks: missing token produces 401; non-admin user management access produces 403.
- Public application-update endpoint responds correctly.
- Project detail/by-lead sampling is conditional on existing queue records. This run's queues supplied no sample records, so **live project-detail, attachment-download and per-file read paths were not exercised**.
- Diagnostic script: `solar_crm_backend/scripts/production_readonly_audit.js`. It performs GET requests only and prints statuses rather than customer records or authentication tokens.

## Fixes made during this verification

1. SalesDashboard referenced Breadcrumbs and three icons without importing them. Added imports to prevent ReferenceError when rendering that dashboard. Rebuilt and deployed the frontend.
2. Removed duplicate Dashboard `px` style key.
3. Mobile Won form sent an empty inverter phase without exposing a control to select one. Added the inverter-phase dropdown and required equipment/payment/load validation before submission. Added a widget regression test. This is in mobile source and requires a new APK release.

## Production deployment evidence

- Nginx configuration check passed.
- Public JS asset `index-DIJHI_zW.js`: HTTP 200.
- Deployed index SHA-256: `709b5c78fd310b23da87f6721b79152e21a7bbaab9be2b35ffef3d821f7066ea`.
- Previous index backed up under `/root/web-validation-backup-20261128/`.
- Existing assets retained to support already-open browser sessions.
- Published APK retained: 59,689,217 bytes. No new APK built or released.
- Live testing did not create/edit/delete business records, verify payments or advance client projects.

## Remaining validation limits

This is a broad regression and read-only production smoke test, not proof that every possible error is impossible. Live create/edit/upload/payment/stage/delete operations were not executed against client data. Older phase-2/phase-3 scripts insert/delete database records, so they were deliberately not run against production. Complete mutation testing needs an isolated test database and fixtures. Physical-device camera, GPS, notification permission/delivery, install/update flows and exhaustive browser interaction were not exercised in this run.

Earlier Firebase dry-run validation succeeded for registered Admin/Manager/Sales devices. Back-office staff accounts currently have no registered FCM tokens; push delivery requires app notification permission and login/token registration. In-app history is independent of push registration.
