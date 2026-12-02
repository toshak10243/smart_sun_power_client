typedef WorkflowFile = Map<String, dynamic>;

class WorkflowSection {
  final String key, label;
  final String? flag, owner;
  const WorkflowSection(this.key, this.label, {this.flag, this.owner});
}

const adminCards = [
  WorkflowSection('approval', 'New files admin approval pending',
      owner: 'Pawan'),
  WorkflowSection(
      'stage_load_online', 'Load / name transfer / new connection file pending',
      owner: 'Jitu'),
  WorkflowSection('stage_load_offline',
      'Load / name transfer / new connection file submission pending',
      owner: 'Suresh'),
  WorkflowSection('loan_tracking', 'Loan file pending', owner: 'Jitu'),
  WorkflowSection('stage_loan_first', 'Loan 1st installment file pending',
      owner: 'Rahul'),
  WorkflowSection(
      'stage_payment_first', 'New file payment verification pending',
      owner: 'Ashok'),
  WorkflowSection(
      'stage_meter_application', 'New solar files and Meter submission pending',
      owner: 'Suresh'),
  WorkflowSection('stage_installation', 'Installation pending',
      owner: 'Narendra'),
  WorkflowSection(
      'stage_payment_after', 'After installation payment verification pending',
      owner: 'Ashok'),
  WorkflowSection('stage_installation_details', 'Online installation pending',
      owner: 'Moin'),
  WorkflowSection(
      'stage_work_completion', 'Solar work completion submission pending',
      owner: 'Suresh'),
  WorkflowSection(
      'stage_loan_second', 'Loan 2nd installment file submission pending',
      owner: 'Rahul'),
  WorkflowSection('stage_meter_installed', 'Meter installation pending',
      owner: 'Suresh'),
  WorkflowSection('stage_feedback', 'Client feedback call pending',
      owner: 'Narendra'),
  WorkflowSection('stage_payment_final', 'Final payment verification pending',
      owner: 'Ashok'),
  WorkflowSection('stage_subsidy', 'Subsidy redeem pending', owner: 'Moin'),
  WorkflowSection('completed', 'Completed solar files'),
];
const adminSections = [
  WorkflowSection('all', 'All Files'),
  WorkflowSection('approval', 'All New Files'),
  WorkflowSection('load', 'Load / Name Transfer / New Connection'),
  WorkflowSection('stage_load_online', 'Load Files Pending - Jitu'),
  WorkflowSection('stage_load_offline', 'Load Submission - Suresh'),
  WorkflowSection('loan_tracking', 'Loan Files - Jitu'),
  WorkflowSection('stage_loan_first', 'Loan 1st Installment'),
  WorkflowSection('stage_payment_first', 'New File Payment Verification'),
  WorkflowSection('stage_solar_online', 'Solar Files'),
  WorkflowSection('stage_meter_application', 'Solar File Submission'),
  WorkflowSection('stage_installation', 'Installation'),
  WorkflowSection(
      'stage_payment_after', 'After Installation Payment Verification'),
  WorkflowSection('stage_installation_details', 'Online Installation'),
  WorkflowSection('stage_work_completion', 'Solar Work Completion'),
  WorkflowSection('stage_loan_second', 'Loan 2nd Installment'),
  WorkflowSection('stage_meter_installed', 'Meter Installation'),
  WorkflowSection('stage_feedback', 'Client Feedback'),
  WorkflowSection('stage_payment_final', 'Final Payment Verification'),
  WorkflowSection('stage_subsidy', 'Subsidy Redeem'),
  WorkflowSection('completed', 'Completed'),
  WorkflowSection('cancelled', 'Cancelled')
];
const roleSections = <String, List<WorkflowSection>>{
  'Back Office Field': [
    WorkflowSection('field_load_pending', 'New Load Files Pending',
        flag: 'load_offline'),
    WorkflowSection('field_load_done', 'Load Files Submitted',
        flag: 'field_load_done'),
    WorkflowSection('field_solar_pending', 'New Solar Files Pending',
        flag: 'meter_application'),
    WorkflowSection('field_solar_done', 'Solar Files Submitted',
        flag: 'field_solar_done'),
    WorkflowSection('field_work_pending', 'Solar Work Completion Pending',
        flag: 'work_completion'),
    WorkflowSection('field_work_done', 'Solar Work Completion Submitted',
        flag: 'field_work_done'),
    WorkflowSection('field_meter_pending', 'Meter Installation Pending',
        flag: 'meter_installed'),
    WorkflowSection('field_meter_done', 'Meter Installation Completed',
        flag: 'field_meter_done')
  ],
  'Loan Officer': [
    WorkflowSection('loan_first_pending', 'Loan 1st Installment File Pending',
        flag: 'loan_first'),
    WorkflowSection('loan_first_done', 'Loan 1st Installment File Submitted',
        flag: 'loan_first_done'),
    WorkflowSection('loan_second_pending', 'Loan 2nd Installment File Pending',
        flag: 'loan_second'),
    WorkflowSection('loan_second_done', 'Loan 2nd Installment File Submitted',
        flag: 'loan_second_done')
  ],
  'Installation Lead': [
    WorkflowSection('installation_work_pending', 'Installation Pending',
        flag: 'installation'),
    WorkflowSection('installation_work_done', 'Installation Completed',
        flag: 'installation_work_done'),
    WorkflowSection('installation_feedback_pending', 'Client Feedback Pending',
        flag: 'feedback'),
    WorkflowSection('installation_feedback_done', 'Client Feedback Completed',
        flag: 'installation_feedback_done')
  ],
  'Portal Entry': [
    WorkflowSection(
        'portal_installation_pending', 'Online Installation Pending',
        flag: 'installation_details'),
    WorkflowSection('portal_installation_done', 'Online Installation Completed',
        flag: 'portal_installation_done'),
    WorkflowSection('portal_subsidy_pending', 'Subsidy Redeem Pending',
        flag: 'subsidy'),
    WorkflowSection('portal_subsidy_done', 'Subsidy Redeemed Completed',
        flag: 'portal_subsidy_done')
  ],
  'Accounts': [
    WorkflowSection(
        'accounts_new_pending', 'New File Payment Verification Pending'),
    WorkflowSection('accounts_after_pending',
        'After Installation Payment Verification Pending'),
    WorkflowSection(
        'accounts_final_pending', 'Final Payment Verification Pending'),
    WorkflowSection(
        'accounts_final_done', 'Final Payment Verification Completed')
  ],
  'Back Office Online': [
    WorkflowSection('online_load_pending',
        'Load / Name Transfer / New Connection File Pending'),
    WorkflowSection('online_load_done',
        'Load / Name Transfer / New Connection File Completed'),
    WorkflowSection('online_loan_pending', 'Loan File Pending'),
    WorkflowSection('online_loan_done', 'Loan File Completed'),
    WorkflowSection('online_solar_pending', 'Solar File Pending'),
    WorkflowSection('online_solar_done', 'Solar File Completed')
  ],
};
bool flag(dynamic value) => value == true || value == 1 || value == '1';
bool matchesSection(WorkflowFile file, WorkflowSection section) {
  final key = section.key,
      step = file['workflow_step'],
      status = file['file_status'];
  if (key == 'all') return true;
  if (key == 'completed') return status == 'Completed';
  if (key == 'cancelled') return status == 'Cancelled';
  if (key.startsWith('accounts_')) return file['accounts_section'] == key;
  if (key.startsWith('online_')) {
    if (flag(file['awaiting_approval']) || status == 'Cancelled') return false;
    if (key == 'online_load_done') return flag(file['online_load_done']);
    if (key == 'online_solar_done') return flag(file['online_solar_done']);
    if (key == 'online_loan_done')
      return flag(file['loan_first_done']) || flag(file['loan_second_done']);
    if (status == 'Completed') return false;
    if (key == 'online_load_pending')
      return ['load_online', 'load_demand', 'load_offline', 'load_approval'].contains(step);
    if (key == 'online_loan_pending')
      return flag(file['is_loan']) &&
          ((!flag(file['loan_first_done']) &&
              ['load_online', 'load_demand', 'load_offline', 'load_approval'].contains(step)) ||
              ['loan_first', 'loan_second'].contains(step));
    return step == 'solar_online';
  }
  if (section.flag != null)
    return key.endsWith('_done')
        ? flag(file[section.flag])
        : !['Completed', 'Cancelled'].contains(status) &&
            (step == section.flag ||
                (key == 'field_load_pending' && step == 'load_approval' && !flag(file['field_load_done'])) ||
                (key == 'loan_first_pending' &&
                    (step == 'load_approval' || step == 'load_offline' &&
                        (int.tryParse('${file['workflow_version'] ?? 1}') ?? 1) >= 2) &&
                    flag(file['loan_online_done']) && !flag(file['loan_first_done'])) ||
                (key == 'field_work_pending' && step == 'installation_details' && !flag(file['field_work_done'])) ||
                (key == 'loan_second_pending' && step == 'installation_details' && !flag(file['loan_second_done']))) &&
            (flag(file['can_act']) || ['load_approval', 'load_offline', 'installation_details'].contains(step));
  if (['Completed', 'Cancelled'].contains(status)) return false;
  if (key == 'approval') return flag(file['awaiting_approval']);
  if (flag(file['awaiting_approval'])) return false;
  if (key == 'load' || key == 'stage_load_online')
    return (key == 'load'
            ? ['load_online', 'load_demand', 'load_offline', 'load_approval']
            : ['load_online', 'load_demand', 'load_approval'])
        .contains(step);
  if (key == 'loan_tracking')
    return flag(file['is_loan']) &&
        ((!flag(file['loan_first_done']) &&
            ['load_online', 'load_demand', 'load_offline', 'load_approval'].contains(step)) ||
            ['loan_first', 'loan_second'].contains(step));
  if (key == 'solar') return file['track'] == 'solar';
  return key == 'stage_$step';
}
