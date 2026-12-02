# Web / mobile parity audit — 23 November 2026

Implementation update: the confirmed workflow gaps below have since been addressed in the mobile app. See `MOBILE_PARITY_CHANGES.md` for implemented behavior, navigation and validation limits. The original findings below remain as the audit record, rather than a statement that every item is still missing.

## Result and scope

The whole mobile app is **not yet functionally equivalent to the web app**. The recent rebuild covered the mobile Back Office workspace and some related Sales/Won integration. Its passing build and 15 focused tests do not prove parity for all CRM screens.

This is a source-code audit of the current local web, mobile and backend contracts. It does not verify a deployed APK against every live role/account. No application source, backend, web or customer data was changed during this audit.

## Lost: actual current behavior

- Web Sales `handleQuickStatus('Lost')` sends the status directly. There is no separate Lost reason dialog in that path.
- Category + a minimum 10 non-whitespace characters of explanation are mandatory for **Not Interested**, not Lost.
- The shared backend records `closed_at`, writes closure history and triggers `notifyLeadLost` for Lost / Not Interested. These backend effects also run when mobile successfully calls the same status endpoint.
- Web Sales displays a closed/terminal banner and restricts reopening to Manager/Admin.
- Mobile Sales incorrectly displays a Reopen button calling `_quickStatus('Contacted')`. The backend rejects Sales reopening with 403. This is a confirmed UI/permission mismatch, not permission bypass.
- Web Manager/Admin have explicit reopen actions. Mobile Manager has a generic status/follow-up form rather than the equivalent explicit reopen action. Contacted reopening also needs a valid next follow-up date.
- Web Admin/Manager Reports include `ClosedLeadsReport`. Mobile defines the closed-report endpoint constant but has no consumer or equivalent detailed closed-lead report screen.

Evidence: web `SalesLeads.jsx` handleQuickStatus and terminal banner; mobile `sales_leads_screen.dart` _quickStatus and Reopen; backend `leadController.js` validateStatusTransition / updateStatus / addFollowup, `leadModel.js` updateLeadStatus.

## Confirmed gaps that affect workflow

| Priority | Flow | Web | Mobile / impact |
|---|---|---|---|
| High | Contacted / Follow-up / Negotiation / In Progress | Dedicated next-follow-up date modal | Sales quick status sends status only; status form also omits `next_follow_up_date`. New transitions can fail backend validation. |
| High | No Response | Attempts, call outcome, notes and retry date | No dedicated form. Model can read call attempts but status submission does not collect/send them. Backend requires attempts and notes. |
| High | Site Visit Completed | Outcome, customer response and next action | Sales status form does not send `visit_outcome`, `customer_response` or `next_action`; backend can reject completion. |
| High | Site Visit Scheduled | Date, time and scheduling notes | Sales has date/remark but no visit-time workflow; quick transitions do not provide the dedicated form. Backend requires a valid date plus time or notes. |
| High | Quotation Sent | Capacity, amount, note and next follow-up date | Sales generic status form sends amount/remark but no next-follow-up date or quotation-specific capacity. A fresh transition can be rejected. |
| High | Manager lead actions | Dedicated Not Interested, visit, quotation, No Response and follow-up forms | Manager quick update mainly sends note/status/date through addFollowup. Some newer statuses are absent from its options; required category/outcome/attempt fields are not supplied. Backend validates this route too. |
| Medium | Lost reopening | Manager/Admin only, explicit action | Sales sees an invalid Reopen button. Manager/Admin mobile actions do not match the explicit web reopening UX. |
| Medium | Existing Won project access | `WonProjectFileAction` on Admin, Manager and Sales lead details | New mobile `LeadProjectButton` is wired only in Sales lead detail. Admin can use the Operations queue; Manager lacks equivalent lead-detail project access. |
| Medium | Manager team Won tracker | Dedicated ManagerWonTracker route | Manager mobile navigation has no Won/project tracker or Operations screen. |
| Medium | Closed leads reporting | Admin and Manager closed report with dedicated filters | General mobile reports/PDF export exist, but dedicated Lost/Not Interested closed report is absent. |
| Medium | Notification navigation | Must be checked against the web notification behavior separately | Mobile notification list has no item tap navigation. FCM defines `onNotificationTap`, but no assignment was found in app source. Notification-to-lead/project navigation is incomplete. |

## Back Office: implemented versus remaining differences

Implemented: web queue/detail/action API, Admin 17 cards, role-specific completion flags, named staff filter, All Files including closed statuses, versioned actions, photo proofs, team/feedback, payments/verification, expenses, authenticated documents, scoped role views and Admin permanent-delete confirmation.

Remaining differences:

- Web Accounts refreshes the queue every 30 seconds and on window focus. Mobile refreshes manually and on app resume, without the interval. A payment entered elsewhere may not appear immediately while the app remains foregrounded.
- Web task-only overview uses a task-completed title when that staff member's work is complete. Mobile always prints `current.name`; the status/card can show Completed while the title still reads the task name.
- Web provides a shared-role queue explanation for named staff filters. Mobile lists people/counts without that explanation. Counts are desk-based when multiple active people share the same role, following the existing backend semantics.
- Web tables paginate. Mobile builds the matching list as widgets without server pagination; large queues need performance testing.
- Mobile receipt PDF is a simplified receipt, not an exact port of every web print layout.
- Live end-to-end role progression, actual file selection/downloads, receipt printing and deletion were not tested against live customer records.

## Other module coverage

| Area | Status |
|---|---|
| Authentication, profile, password change | Existing mobile screens/services are present; no full live-session regression completed in this audit. |
| Lead CRUD, search, assignment, duplicate checks | Existing mobile implementation is present; not proof of every web filter/form matching. |
| Not Interested — Sales | Category + minimum 10-character explanation exists and matches the shared backend rule. |
| Won intake | Uses web workflow creation and includes extension/loan fields; interrupted-upload retry and duplicate checks exist. Full field/options/upload parity still needs role/device testing. |
| Dashboards / users / team assignments / general reports | Mobile screens exist. Exact KPI semantics, filters and exports were not all exercised against shared datasets. |
| Bulk lead import | Web has ImportLeadsDialog; no equivalent mobile lead-import implementation found. |
| Global settings | Web editable settings/logo/preferences exist. Mobile Admin profile reads settings and shows company data; equivalent global settings editing was not found. |
| Sales Won Orders | Mobile has the new Operations/project workspace; it does not reproduce the separate web Won Orders screen exactly. |

## Recommended implementation order

1. Shared mobile status dialogs matching the existing web/API payloads for follow-up, No Response, site visits, quotation and Not Interested, used consistently by Sales/Manager/Admin.
2. Correct terminal-state UI and Manager/Admin reopen flow; add Closed Leads report.
3. Add project/Won access to Manager/Admin lead details and Manager team project tracker.
4. Finish notification navigation and remaining Back Office refresh/title/scale differences.
5. Compare general dashboard/report filters, import and settings features, then test with non-production accounts/data across all roles.

No backend or web changes are necessary for the principal mobile workflow fixes identified above.
