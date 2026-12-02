import 'package:flutter_test/flutter_test.dart';
import 'package:solar_crm_mobile/shared_widgets/lead_stage_dialog.dart';
import 'package:solar_crm_mobile/features/admin/presentation/screens/lead_import_screen.dart';
import 'dart:convert';
import 'package:excel/excel.dart' as xlsx;

void main() {
  test('XLSX import reads the first sheet and preserves text phone numbers',
      () {
    final book = xlsx.Excel.createExcel();
    final sheet = book.tables.values.first;
    sheet.appendRow([
      xlsx.TextCellValue('Customer Name'),
      xlsx.TextCellValue('Mobile Number')
    ]);
    sheet.appendRow([
      xlsx.TextCellValue('Excel customer'),
      xlsx.TextCellValue('0987654321')
    ]);
    final rows =
        parseLeadImport({'extension': 'xlsx', 'bytes': book.encode()!});
    expect(rows.single['mobile_number'], '0987654321');
    expect(rows.single['_errors'], isEmpty);
  });
  final now = DateTime(2026, 11, 23);
  test('active stages require a current or future follow-up date', () {
    for (final s in LeadStageRules.active) {
      expect(LeadStageRules.validate(s, {}, now), isNotNull);
      expect(
          LeadStageRules.validate(
              s, {'next_follow_up_date': '2026-11-22'}, now),
          contains('past'));
    }
    expect(
        LeadStageRules.validate(
            'Contacted', {'next_follow_up_date': '2026-11-23'}, now),
        isNull);
  });
  test('No Response requires attempts, notes and retry date', () {
    expect(
        LeadStageRules.validate(
            'No Response',
            {'remark': 'Not answered', 'next_follow_up_date': '2026-11-24'},
            now),
        isNotNull);
    expect(
        LeadStageRules.validate(
            'No Response',
            {
              'remark': 'Not answered',
              'call_attempts': 2,
              'next_follow_up_date': '2026-11-24'
            },
            now),
        isNull);
  });
  test('site visit completion cannot omit structured fields', () {
    expect(
        LeadStageRules.validate(
            'Site Visit Completed', {'remark': 'Visited site'}, now),
        isNotNull);
    expect(
        LeadStageRules.validate(
            'Site Visit Completed',
            {
              'remark': 'Visited site',
              'visit_outcome': 'Feasible',
              'customer_response': 'Interested',
              'next_action': 'Send Quotation'
            },
            now),
        isNull);
  });
  test('Not Interested explanation excludes whitespace and requires category',
      () {
    expect(
        LeadStageRules.validate('Not Interested',
            {'remark': 'a b c', 'reason_category': 'Other'}, now),
        isNotNull);
    expect(
        LeadStageRules.validate(
            'Not Interested',
            {
              'remark': 'Customer already installed',
              'reason_category': 'Already installed'
            },
            now),
        isNull);
  });
  test('Lost follows current web behavior without a mandatory reason category',
      () {
    expect(LeadStageRules.validate('Lost', {}, now), isNull);
  });
  test('quotation validates capacity and amount in addition to date and notes',
      () {
    final p = {
      'next_follow_up_date': '2026-11-24',
      'remark': 'Proposal sent',
      'quotation_amount': 200000,
      'required_kw': 3
    };
    expect(LeadStageRules.validate('Quotation Sent', p, now), isNull);
    expect(
        LeadStageRules.validate(
            'Quotation Sent', {...p, 'required_kw': 0}, now),
        isNotNull);
  });
  test('CSV import preserves quoted commas and rejects duplicate rows', () {
    final r = parseLeadImport({
      'extension': 'csv',
      'bytes': utf8.encode(
          'Customer Name,Mobile Number,remark\r\n"Customer, One",9876543210,"quoted, notes"\r\nSecond,9876543210,duplicate')
    });
    expect(r.first['customer_name'], 'Customer, One');
    expect(r.first['_errors'], isEmpty);
    expect(r.last['_errors'], contains('Repeated mobile in file'));
  });
  test('import requires required headers and rejects invalid interest capacity',
      () {
    expect(
        () => parseLeadImport({
              'extension': 'csv',
              'bytes': utf8.encode('name,phone\nX,9876543210')
            }),
        throwsFormatException);
    final r = parseLeadImport({
      'extension': 'csv',
      'bytes': utf8.encode(
          'customer_name,mobile_number,interest_status,required_kw\nX,9876543210,Interested,0')
    });
    expect(r.first['_errors'], contains('Interested lead requires capacity'));
  });
}
