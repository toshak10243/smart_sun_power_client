const ROLES = {
  admin: 'Super Admin',
  online: 'Back Office Online',
  field: 'Back Office Field',
  loan: 'Loan Officer',
  accounts: 'Accounts',
  installation: 'Installation Lead',
  portal: 'Portal Entry'
};
const step = (key, stage, name, role, options = {}) => ({
  key,
  stage,
  name,
  role: ROLES[role],
  hours: 24,
  ...options
});
const STEPS = [step('approval', 0, 'Initial file & advance approval', 'admin'), step('load_online', 0, 'Load / name transfer / new connection - application fee', 'online', {
  track: 'load',
  substep: 'Step A',
  requiredDocuments: ['Application fee slip']
}), step('load_demand', 0, 'Load / name transfer / new connection - demand slip', 'online', {
  track: 'load',
  substep: 'Step A2',
  requiredDocuments: ['Demand slip']
}), step('load_offline', 0, 'Load extension - AEN submission', 'field', {
  track: 'load',
  substep: 'Step B',
  proof: 'Load File Application Photo'
}), step('load_approval', 0, 'Load extension - Approval check', 'online', {
  track: 'load',
  substep: 'Step C'
}), step('solar_online', 1, 'Solar online application', 'online'), step('loan_first', 2, 'Loan file submission', 'loan', {
  loan: true,
  proof: 'Loan File Photo'
}), step('payment_first', 5, 'Advance / loan payment verification', 'accounts'), step('meter_application', 4, 'Meter testing application', 'field', {
  proof: 'Meter Testing Application Photo'
}), step('installation', 6, 'Installation work', 'installation', {
  proof: 'Installation Work Photo',
  hours: 72,
  team: true
}), step('payment_after', 7, 'After-installation payment check', 'accounts'), step('installation_details', 8, 'Online installation', 'portal'), step('work_completion', 9, 'AEN work completion submission', 'field', {
  proof: 'Work Completion Certificate Photo'
}), step('loan_second', 10, 'Bank second installment documents', 'loan', {
  loan: true,
  proof: 'Bank Bill Photo'
}), step('meter_installed', 11, 'Final meter installation', 'field', {
  proof: 'Meter Installation Photo'
}), step('feedback', 12, 'Customer feedback call', 'installation', {
  feedback: true
}), step('payment_final', 15, 'After complete work - Final payment clearance', 'accounts'), step('subsidy', 17, 'Redeem subsidy & close project', 'portal')];
// Parallel Jitu loan branch. It is stored as a workflow event and does not
// move the primary Load/Solar stage of the project file.
const LOAN_ONLINE_STEP = step('loan_online', 2, 'Loan file submission', 'online', { loan: true });
function hasLoad(file) {
  return Boolean(Number(file.is_in_modification)) || file.modification_type && file.modification_type !== 'None';
}
function pathFor(file) {
  const steps = STEPS.filter(s => (!s.track || hasLoad(file)) && (!s.loan || Number(file.is_loan) === 1));
  if (!hasLoad(file)) {
    const ordered = steps.filter(s => s.key !== 'solar_online');
    ordered.splice(ordered.findIndex(s => s.key === 'payment_first') + 1, 0,
      STEPS.find(s => s.key === 'solar_online'));
    return ordered;
  }
  // New web load files follow the desk hand-off drawn in the operations flow:
  // Jitu application -> Suresh/Rahul parallel work -> Jitu demand slip -> solar.
  if (Number(file.workflow_version || 1) >= 2) {
    const ordered = steps.filter(s => !['load_demand', 'load_approval', 'loan_first', 'solar_online'].includes(s.key));
    const insertAfter = key => ordered.findIndex(s => s.key === key) + 1;
    let index = insertAfter('load_offline');
    if (Number(file.is_loan) === 1) {
      ordered.splice(index, 0, STEPS.find(s => s.key === 'loan_first'));
      index += 1;
    }
    ordered.splice(index, 0, STEPS.find(s => s.key === 'load_demand'));
    const solarIndex = ordered.findIndex(s => s.key === 'payment_first') + 1;
    ordered.splice(solarIndex, 0, STEPS.find(s => s.key === 'solar_online'));
    return ordered;
  }
  // Load cases enter solar application only after loan and Accounts cross-check.
  const solar = steps.find(s => s.key === 'solar_online');
  const ordered = steps.filter(s => s.key !== 'solar_online');
  ordered.splice(ordered.findIndex(s => s.key === 'payment_first') + 1, 0, solar);
  return ordered;
}
function trackFor(file, current = currentStep(file)) {
  const beforeSolar = ['load_online', 'load_demand', 'load_offline', 'load_approval', 'loan_first', 'payment_first'];
  return hasLoad(file) && beforeSolar.includes(current?.key) ? 'load' : 'solar';
}
function currentStep(file) {
  if (file.rate_approval_status !== 'Approved') return STEPS[0];
  const stage = Number(file.current_stage);
  if (stage === 18) return STEPS[STEPS.length - 1];
  if (stage === 0) {
    const substep = file.sub_pipeline_step || 'Step A';
    if (Number(file.workflow_version || 1) >= 2 && substep === 'Step C') return STEPS.find(s => s.key === 'load_demand');
    return STEPS.find(s => s.substep === substep);
  }
  const mappedStage = Number(file.workflow_version || 1) === 1 && [3, 4].includes(stage) ? 5 : [13, 14].includes(stage) ? 12 : stage === 16 ? 15 : stage;
  return STEPS.find(s => s.stage === mappedStage && !s.substep && s.key !== 'approval');
}
function nextStep(file, current) {
  const path = pathFor(file);
  const doneFlags = {installation:'installation_work_done', meter_application:'field_solar_done',
    work_completion:'field_work_done', loan_first:'loan_first_done', loan_second:'loan_second_done'};
  return path.slice(path.findIndex(s => s.key === current.key) + 1)
    .find(s => !doneFlags[s.key] || !Number(file[doneFlags[s.key]])) || null;
}
function deskStep(file, user) {
  const primary = currentStep(file);
  const pairs = {meter_application:['installation','installation_work_done'],
    load_offline:['loan_first','loan_first_done'],
    work_completion:['loan_second','loan_second_done']};
  const pair = pairs[primary?.key];
  if (!pair || Number(file[pair[1]])) return primary;
  const alternate = STEPS.find(s => s.key === pair[0]);
  if (alternate.loan && (!Number(file.is_loan) ||
      alternate.key === 'loan_first' && !Number(file.loan_online_done))) return primary;
  return alternate.role === user.role_name ? alternate : primary;
}
function validateCompletion(current, payload) {
  if (current.team && !String(payload.installation_team || '').trim()) return 'Assign an installation team before proceeding.';
  if (current.feedback) {
    for (const key of ['plant_started', 'wifi_connected', 'customer_explained']) {
      if (!['Yes', 'No'].includes(payload[key])) return 'Answer all three customer feedback questions.';
      if (payload[key] === 'No' && !String(payload[key + '_remark'] || '').trim()) return 'Add a remark for every No answer.';
    }
  }
  return null;
}
module.exports = {
  ROLES,
  STEPS,
  pathFor,
  trackFor,
  currentStep,
  nextStep,
  deskStep,
  validateCompletion,
  LOAN_ONLINE_STEP
};
