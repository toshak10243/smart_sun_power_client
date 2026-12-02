export const adminDashboardCards = [
  ['approval','New files admin approval pending','Pawan'],
  ['stage_load_online','Load / name transfer / new connection file pending','Jitu'],
  ['stage_load_offline','Load / name transfer / new connection file submission pending','Suresh'],
  ['loan_tracking','Loan file pending','Jitu'],
  ['stage_loan_first','Loan 1st installment file pending','Rahul'],
  ['stage_payment_first','New file payment verification pending','Ashok'],
  ['stage_meter_application','New solar files and Meter submission pending','Suresh'],
  ['stage_installation','Installation pending','Narendra'],
  ['stage_payment_after','After installation payment verification pending','Ashok'],
  ['stage_installation_details','Online installation pending','Moin'],
  ['stage_work_completion','Solar work completion submission pending','Suresh'],
  ['stage_loan_second','Loan 2nd installment file submission pending','Rahul'],
  ['stage_meter_installed','Meter installation pending','Suresh'],
  ['stage_feedback','Client feedback call pending','Narendra'],
  ['stage_payment_final','Final payment verification pending','Ashok'],
  ['stage_subsidy','Subsidy redeem pending','Moin'],
  ['completed','Completed solar files',null]
];
export const adminFileSections = [
  ['all','All Files'], ['approval','All New Files'],
  ['load','Load / Name Transfer / New Connection'], ['stage_load_online','Load Files Pending - Jitu'], ['stage_load_offline','Load Submission - Suresh'], ['loan_tracking','Loan Files - Jitu'], ['stage_loan_first','Loan 1st Installment'],
  ['stage_payment_first','New File Payment Verification'], ['stage_solar_online','Solar Files'],
  ['stage_meter_application','Solar File Submission'], ['stage_installation','Installation'],
  ['stage_payment_after','After Installation Payment Verification'], ['stage_installation_details','Online Installation'],
  ['stage_work_completion','Solar Work Completion'], ['stage_loan_second','Loan 2nd Installment'],
  ['stage_meter_installed','Meter Installation'], ['stage_feedback','Client Feedback'],
  ['stage_payment_final','Final Payment Verification'], ['stage_subsidy','Subsidy Redeem'],
  ['completed','Completed'], ['cancelled','Cancelled']
];
export function matchesAdminSection(file, section) {
  if (section === 'all') return true;
  if (section === 'completed') return file.file_status === 'Completed';
  if (section === 'cancelled') return file.file_status === 'Cancelled';
  if (['Completed','Cancelled'].includes(file.file_status)) return false;
  if (section === 'approval') return !!file.awaiting_approval;
  if (file.awaiting_approval) return false;
  if (section === 'stage_load_online') return ['load_online','load_demand','load_approval'].includes(file.workflow_step);
  // A loan case has two independent operational branches. While the load
  // branch is with Jitu/Suresh, keep the loan branch visible in Jitu's Loan
  // Files card until the first loan installment has been submitted.
  if (section === 'loan_tracking') return Number(file.is_loan) === 1 &&
    (!Number(file.loan_first_done) && ['load_online','load_demand','load_offline','load_approval'].includes(file.workflow_step) ||
      ['loan_first','loan_second'].includes(file.workflow_step));
  if (section === 'load') return ['load_online','load_demand','load_offline','load_approval'].includes(file.workflow_step);
  return section === 'stage_' + file.workflow_step;
}
export function adminFileOrder(file) {
  return adminFileSections.findIndex(([key])=>key !== 'all' && matchesAdminSection(file,key));
}
