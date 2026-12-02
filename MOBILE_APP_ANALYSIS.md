# Mobile App Analysis — Web Back-Office Sync

**Audit date:** 23 November 2026  
**Scope:** `solar_crm_mobile` compared with the finalized web workflow in `solar_crm_frontend` and `solar_crm_backend`  
**Intent:** Analysis only. No mobile implementation or APK change was made.

## Executive finding

The mobile app already contains a substantial CRM and an older back-office implementation. Authentication, role routing, lead management, Won onboarding, document uploads, notifications, profiles, and a legacy operations queue exist. However, the mobile operations flow is not synchronized with the finalized web workflow.

The most important compatibility issue is architectural: mobile uses legacy `/files/*` queue and stage-action endpoints with hard-coded numeric stages. Finalized web projects use `/files/web/*`, `workflow_step`, version checks, scoped role projections, and individual payment verification. The backend explicitly rejects legacy stage actions for workflow-version-2 projects with HTTP 409. Therefore, the current mobile operations UI can display data but cannot safely operate the new web-created projects end-to-end.

## What already exists

| Area | Current mobile capability | Assessment |
|---|---|---|
| Authentication | Login, token storage, logout, forgot/reset password | Present |
| Role routing | Admin, Manager, Sales, Online, Field, Loan, Accounts, Installation, Portal | Present |
| Lead management | Lists, filters, details, follow-ups, status updates | Present |
| Not Interested reason | Dedicated category + detailed explanation dialog | Present |
| Won onboarding | Six-section form, advance payment, document photos, project creation | Present but uses legacy create/upload APIs |
| Staff shell | Dashboard, Operations, Profile for department roles | Present |
| Legacy Operations | All/Pending/Completed/Hold tabs, stage actions, uploads, payments | Present but incompatible with v2 workflow actions |
| Documents | Project document repository and uploads | Present through legacy APIs |
| Notifications | Stage, payment, document, lead Won/Lost notification types | Present |
| Admin shell | Dashboard, Leads, Operations, Documents, Users, Reports, Profile | Present |

## Lead status dialogs

### Not Interested

Implemented correctly as a dedicated dialog in `shared_widgets/not_interested_dialog.dart`. It captures a reason category and detailed explanation before updating the lead.

### Lost

There is no dedicated Lost-reason dialog. In Sales lead details, the Lost quick action directly calls the lead status API without collecting a reason. In the regular status form, Lost also has only the optional generic remark. Manager quick update similarly permits Lost through its generic follow-up form, and Admin does not enforce a Lost-specific reason.

**Required sync:** add one shared Lost dialog used by Sales, Manager, and Admin; capture a required reason category and detailed remark consistently with web behavior.

### Won

The app has a large Won onboarding dialog and much of its sequence resembles the web form. Important differences remain:

- Mobile calls legacy `/files/create`; web uses `/files/web/create` and creates workflow version 2.
- Mobile updates the lead to Won before project creation. If creation/upload fails, the lead may remain Won without a complete project file.
- Mobile has no existing-Won “Create Project File / View Project File / Payments” recovery action.
- Mobile does not send `extended_load_kw`, `modification_remarks`, `loan_amount`, or `loan_bank_name` although web captures them.
- Mobile uploads mandatory document photos during intake through the legacy document endpoint. Web supports normal file upload through the scoped web endpoint.
- Duplicate project-file preflight and safe upload retry behavior from the web intake helper are missing.

## Back-office gaps by role

| Role | Final web requirement | Current mobile state | Work required |
|---|---|---|---|
| Pawan / Super Admin | 17 ordered workload cards; All Files including every status; per-person counts/filter; Admin approval; hard project delete | Generic Admin Operations and legacy four-tab queue | Build Admin cards/list from `/files/web/queue`; v2 project workspace; permanent delete confirmation |
| Jitu / Back Office Online | 6 cards: load pending/completed, loan pending/completed, solar pending/completed | Generic department KPIs and numeric stages 0/1 | Exact cards, history flags, v2 step actions |
| Suresh / Back Office Field | 8 task cards for load submission, solar/meter submission, work completion, meter installation | Generic total/pending/hold/done and old stages 3/4/9/11–14 | Exact task sections; normal photo upload; own-task history |
| Rahul / Loan Officer | First and second installment pending/submitted | Generic stage 2/10 handling | Exact four cards and scoped loan detail |
| Ashok / Accounts | New, after-installation, final verification pending; final completed; verify Sales-entered payments | Old stage 5/7/15 add-payment UI | Pending payment feed, individual verification endpoint, four cards, finance history |
| Narendra / Installation Lead | Installation pending/completed; client feedback pending/completed | Installation only mapped to stage 6; old feedback stages 12–14 belong to Field | Correct role ownership, installation photo/team, three feedback answers with No remarks |
| Moin / Portal Entry | Online installation pending/completed; subsidy pending/completed; Proceed/Hold only | Generic stages 8/17; old portal actions | Four cards, no upload/PDF/portal-number form, Proceed/Hold only |
| Sales | Client tracking, add pending payments, view verified status, create/view project for already-Won lead | Legacy tracker and intake; no finalized payment workflow | Web v2 tracker/detail, pending payment entry, existing-Won recovery |

## Workflow and API incompatibilities

Mobile currently calls:

- `GET /files/my-queue`
- `POST /files/:id/stage-action`
- `GET /files/:id`
- `POST /files/:id/payment`
- `POST /files/:id/document`
- `PATCH /files/:id/rate-approval`

Final web workflow uses:

- `GET /files/web/queue`
- `GET /files/web/:id/detail`
- `POST /files/web/:id/action`
- `POST /files/web/:id/payments`
- `PATCH /files/web/payments/:paymentId/verify`
- `POST /files/web/:id/documents`
- `GET /files/web/documents/:documentId/view`
- `DELETE /files/web/:id` for Admin permanent delete

The app must migrate to the web endpoints and treat `workflow_step`, `assigned_role`, `can_act`, `can_verify`, `can_cancel`, `can_delete`, completion flags, `version`, and role projections as server-authoritative. Numeric stage branching should not be copied into the new app UI.

## UI and permission mismatches

- Department dashboards show generic Total/Awaiting/Hold/Done cards instead of each role's finalized cards.
- Mobile desk filters hard-code legacy stage ownership. Several assignments now conflict with web ownership.
- The current Operations screen includes Hold throughout and contains a Cancel modal helper, but no active Cancel button call was found. Final policy is Admin-only cancel and Admin-only permanent delete.
- Portal currently shares the generic stage workspace; final Portal UI must show only its own action and data.
- Accounts currently adds payments at stage checkpoints; final system also requires payment entries created by Sales to appear client-wise for verification.
- Mobile offers Camera and Gallery. Final web requirement for work proofs was normal existing-photo upload; for mobile, Gallery should be the default and Camera should only remain if explicitly desired for the app.
- Mobile document preview/download does not use the protected web document-view endpoint.

## Recommended implementation order

1. Add a mobile v2 workflow repository for `/files/web/*` and typed models for queue/detail/actions/payments/documents.
2. Replace numeric stage branching with server-provided `workflow_step`, permissions, and completion flags.
3. Build one shared project workspace, then apply the role-specific card/filter definitions used on web.
4. Implement Admin 17 cards, All Files, named workload filtering, cancellation, and permanent deletion.
5. Implement exact staff dashboards for Jitu, Suresh, Rahul, Ashok, Narendra, and Moin.
6. Synchronize Sales: existing-Won recovery, project tracking, payment entry, and verification visibility.
7. Align the Won form fields and make lead/project creation failure-safe.
8. Add the shared Lost-reason dialog across Sales, Manager, and Admin.
9. Test every role against the live-compatible v2 API with non-production fixtures, then build a new APK.

## Validation performed

- Traced all Dart files under `solar_crm_mobile/lib`.
- Compared mobile endpoints and stage logic with finalized web services/controllers.
- Confirmed backend's explicit 409 rejection for legacy actions on v2 projects.
- Reviewed role navigation, department dashboards, task actions, lead status flows, Won onboarding, documents, payments, and notifications.
- Ran Flutter static analysis with no diagnostics emitted.

## Confidence and limits

- **High confidence:** API incompatibility, role-card gaps, Lost modal absence, missing v2 payment verification, and Won payload differences are directly evidenced in source.
- **Medium confidence:** exact visual quality and device-specific interaction behavior; this audit is source-based and did not run every role on a physical device.
- No app source, backend behavior, database record, live server, or APK was changed during this audit.
