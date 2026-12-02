# Mobile Back Office sync

The mobile workspace now consumes the existing `/files/web` API. No web, backend, database schema or production data changes are required.

## Replaced mobile flows

- Legacy numeric-stage queue and department dashboard replaced with the role-based workspace.
- Exact Admin workload card order and per-role pending/completed sections match the web source.
- Card and section counts use `workflow_step`, role completion flags and `accounts_section`; they do not infer stages from display text.
- Admin can search, select staff by name, inspect all file statuses, clear filters to All Files, and open files in workflow order.
- Project workspace has overview/actions, scoped tracking, payments/expenses where permitted, secure documents, and activity history.
- Actions use exact API action names, the current file version, installation team, proof document ID and feedback answers.
- Hold/cancel require an entered reason. Permanent deletion is only displayed when the server permits it and requires the exact file number.
- Existing photos and PDFs use the system file picker with a 10 MB limit. Portal Entry has no upload, payment, PDF preparation or portal-number form.
- Sales can record client payments for Accounts verification and open the live project from a Won lead. Missing project files open the intake form without changing an already Won lead back to another status.
- Intake uses `/files/web/create`, includes extension/loan details, checks for existing projects, and reuses the created project when retrying an interrupted document upload in the same form session.
- Document vault and previews use authenticated endpoints, including private documents.
- Payment receipts can be printed/shared as PDFs.

## Validation

- Six workflow matching tests cover completion flags, load handoffs, Accounts sections and Admin ordering.
- Nine widget tests cover every staff role at 360px width with 125% text, Admin completed-file visibility and Portal action/version permissions.
- Changed screens were analyzed without compile errors or warnings. Existing application lint/deprecation notices remain.
- Android debug build is checked separately. Production file progression, verification and deletion are not exercised against live customer data by these tests.

Source references: `solar_crm_frontend/src/pages/BackOffice/WebOperationsWorkspace.jsx`, `WebFileWorkspace.jsx`, `adminFileSections.js`, and the existing web workflow API contract.
