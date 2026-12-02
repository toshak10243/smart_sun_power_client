const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pendingDesks, deliver } = require('./services/workflowNotifications');
const base = { id: 1, file_number: 'SSP-1', customer_name: 'Client', file_status: 'Active', rate_approval_status: 'Approved', workflow_version: 2, current_stage: 5, is_loan: 1, loan_online_done: 1, assigned_to: 30 };
test('Accounts hands solar to Jitu only; solar completion opens field and installation', () => {
  assert.deepEqual(pendingDesks({ ...base, current_stage: 1 }).map(t => t.key), ['solar_online']);
  assert.deepEqual(pendingDesks({ ...base, current_stage: 4 }).map(t => t.key).sort(), ['installation', 'meter_application']);
});
test('Loan branch arrival respects Jitu submission and completed tasks', () => {
  const load = { ...base, current_stage: 0, sub_pipeline_step: 'Step B', is_in_modification: 1 };
  assert.ok(pendingDesks(load).some(t => t.key === 'loan_first'));
  assert.ok(!pendingDesks({ ...load, loan_online_done: 0 }).some(t => t.key === 'loan_first'));
  assert.ok(!pendingDesks({ ...load, loan_first_done: 1 }).some(t => t.key === 'loan_first'));
});
test('Completion notifies admin and sales without assigning another task', async () => {
  const calls = [];
  require.cache[require.resolve('./services/notificationService')] = { exports: {
    sendToRole: async (...args) => calls.push(['role', ...args]),
    sendToRoleName: async (...args) => calls.push(['desk', ...args]),
    sendToUser: async (...args) => calls.push(['user', ...args])
  }};
  await deliver({ ...base, file_status: 'Completed' }, base, { full_name: 'Moin' }, 'Proceed');
  assert.deepEqual(calls.map(c => c[0]), ['role', 'user']);
  assert.match(calls[0][2].title, /Project completed/);
});
