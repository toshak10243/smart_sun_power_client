import 'package:flutter_test/flutter_test.dart';
import 'package:solar_crm_mobile/features/back_office/data/workflow_sections.dart';

void main() {
  test('All Files includes closed projects while pending cards exclude them',
      () {
    final completed = {'file_status': 'Completed', 'workflow_step': 'subsidy'};
    expect(matchesSection(completed, adminSections.first), isTrue);
    expect(matchesSection(completed, adminCards.last), isTrue);
    expect(matchesSection(completed, adminCards[15]), isFalse);
  });
  test(
      'Load approval stays on Jitu load card and does not appear on solar card',
      () {
    final file = {
      'file_status': 'Active',
      'workflow_step': 'load_approval',
      'awaiting_approval': false
    };
    expect(matchesSection(file, adminCards[1]), isTrue);
    expect(
        matchesSection(
            file, const WorkflowSection('stage_solar_online', 'Solar')),
        isFalse);
  });
  test('Own completed work remains counted after the next desk receives file',
      () {
    final file = {
      'file_status': 'Completed',
      'workflow_step': 'installation',
      'installation_work_done': 1,
      'can_act': false
    };
    final sections = roleSections['Installation Lead']!;
    expect(matchesSection(file, sections[0]), isFalse);
    expect(matchesSection(file, sections[1]), isTrue);
    expect(matchesSection(file, sections[3]), isFalse);
  });
  test(
      'Accounts uses server verification section, including late payment entries',
      () {
    final file = {
      'accounts_section': 'accounts_after_pending',
      'workflow_step': 'payment_verification',
      'file_status': 'Active'
    };
    expect(matchesSection(file, roleSections['Accounts']![1]), isTrue);
    expect(matchesSection(file, roleSections['Accounts']![3]), isFalse);
  });
  test('Loan completion accepts numeric flags returned by the API', () {
    final file = {
      'file_status': 'Active',
      'awaiting_approval': false,
      'loan_first_done': '1',
      'workflow_step': 'installation'
    };
    expect(
        matchesSection(file, roleSections['Back Office Online']![3]), isTrue);
  });
  test('Admin workload cards retain approved order and owner', () {
    expect(adminCards.length, 17);
    expect(adminCards.first.owner, 'Pawan');
    expect(adminCards[7].key, 'stage_installation');
    expect(adminCards[15].owner, 'Moin');
  });
}
