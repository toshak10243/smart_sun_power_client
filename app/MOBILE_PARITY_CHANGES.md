# Mobile workflow parity and reliability changes

Changes are confined to the mobile app. Existing web/backend endpoints and production data are unchanged.

## Lead stages

- Sales, Manager and Admin use shared stage forms and validation rules.
- Contacted, Follow-up, Negotiation and In Progress collect a current/future follow-up date.
- No Response collects call attempts, outcome, notes and retry date.
- Site Visit Scheduled collects date/time and notes; Site Visit Completed collects outcome, customer response, next action and summary.
- Quotation Sent collects capacity, amount, notes and follow-up date.
- Not Interested collects a valid reason and a minimum 10 non-space-character explanation.
- Lost follows the existing web behavior; a new mandatory Lost reason requirement was not invented.
- Sales cannot reopen closed leads. Manager/Admin have explicit, validated reopening actions.
- Lead edit forms collect stage details without immediately mutating the server. The Save action preserves the current server stage during the details update, then calls the status endpoint to persist structured history.
- Failed saves retain entered data. Duplicate dialog/submission actions are guarded.
- Stage date pickers use the India calendar date to match the existing web/backend rules.

## Management features

- **Admin: Menu → Management tools.**
- **Manager: Dashboard → Management tools icon.**
- Tools include team project tracking, Closed Leads report and CSV/XLSX lead import; company settings are available only in the Admin tools.
- Closed Leads reports also open directly from the Reports header action. They include date/status/reason/person/search filters and CSV export.
- Import provides a sample CSV, background parsing, row validation, duplicate-in-file detection, preview pagination, a final confirmation and server rejection details. Existing server-side duplicate checks remain authoritative.
- Company settings include company/contact information, preferences, SMTP, security/notification/backup settings and logo upload. Settings are loaded before editing and unedited values are retained in the update payload.
- Won project/payment access is present in Admin, Manager and Sales lead details.

## Back Office and notifications

- Accounts refreshes its queue while foregrounded, every 30 seconds, and on app resume.
- Project lists paginate locally, keeping the rendered file widget count bounded.
- Own-task completion uses the completed task label. Named-person filters explain shared-role queues.
- Notification items and FCM taps open the referenced lead/project through the existing authenticated APIs. Cold-start navigation waits for authentication. Unknown notification types and invalid IDs do not open arbitrary records.
- Individual notification reads use the existing read endpoint.

## Reliability

- Expired sessions return to login and close pushed screens. A rejected old request cannot clear a newer login token.
- Non-JSON error responses are normalized so older screens can safely read an error message.
- Production requests no longer fall back to a stale development LAN host.
- Async screens check mounted state before updating disposed widgets/controllers; critical saves disable repeated submissions.
- Network/save failures are displayed with retry paths and entered data retained where applicable.

## Validation boundary

Final local verification: **40 automated tests passed** and **Android debug APK build succeeded**. Full-app analysis reported no compile errors; pre-existing lint/deprecation notices remain. Logs are under `build/parity-tests.log`, `build/parity-final-analysis.log` and `build/parity-build.log`.

The automated suite covers status payload rules, CSV/XLSX parsing, role cards/completion flags, phone layouts, Portal permissions/versioning, report/settings rendering, malformed errors, session expiry/races, notification routing, stage-save ordering and failed-save retention.

Static analysis and Android debug builds are run locally. Production customer records are not advanced, verified, imported or deleted by these tests. Physical-device acceptance across every live account, actual FCM delivery, SMTP, external share/print providers and every dashboard dataset remain runtime acceptance checks; an absolute crash-free guarantee is not implied.
