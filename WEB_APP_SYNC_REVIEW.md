# Web / app parity review — 27 November 2026

Release status: NOT approved for production. This is an in-progress source review, not a completed device or production test.

## Local follow-up implementation

- Added four mandatory terrace photos and one meter photo to mobile Won form, validation and upload retry list. Camera site photos use geo-tag service; gallery files remain unchanged.
- Direct solar routes now put Accounts before Jitu solar application.
- Backend desk-specific projections and proof uploads support independent installation alongside meter submission, first-loan alongside load submission (after Jitu loan submission), and second-loan alongside work completion. Completed parallel tasks are skipped when the primary desk advances.
- Parallel installation preserves its team and completed task history.
- Updated superseded workflow assertions and added parallel submission/order regressions.
- Verification: full mobile suite 40 passed; targeted analysis completed with informational style/deprecation findings and no errors/warnings; backend workflow suite 35 passed before the final installation-team persistence change (rerun below).

The original findings below are retained as audit history. The photo, direct-order, parallel-action and conflicting-test findings have local fixes as described above. Production/device checks remain pending. Deploy the local backend alongside the app later; an app binary alone cannot activate shared server workflow changes.

## Mobile fixes in this review

- Jitu loan card opens the API's independent loan branch and includes the branch in workflow actions.
- Required application-fee and demand slips have named upload/view controls. Their exact document type and workflow step are submitted.
- Accounts can cancel a pending payment entry with a reason. Cancelled entries cannot be verified from the UI.
- Load demand and parallel load/loan pending filters now match the web filters.

## Confirmed remaining gaps / release gates

- Mobile Won form currently uploads Aadhaar, electricity bill, cancelled cheque, optional PAN/property documents. Four terrace photos and a meter photo are absent from its inspected upload list/UI.
- Backend workflow actions authorize only the primary current role. Visibility of a parallel task alone does not implement independent submission by Suresh/Narendra or Suresh/Rahul. These transitions need integration tests and a coordinated backend solution before claiming complete parallel workflow support.
- Direct solar `pathFor` currently returns the original step order, whereas load cases move solar application after Accounts. Validate and reconcile direct-cash/direct-loan order against the approved Ashok → Jitu → field handoff.
- Existing backend Installation Lead test expects access before Jitu completes solar; the expectation conflicts with the confirmed handoff. Update it alongside explicit transition regression coverage.
- Live deployment is unverified: repeated SSH attempts to 200.234.33.188:22 time out.
- Flutter analysis/tests started in this review have not returned a completion result. No analyzer/test success is claimed.
- Full lead lifecycle, all roles on actual devices, upload permissions, duplicate submissions, network recovery, and release APK validation remain release checks.

No production database changes or live deployment were performed in this review.
