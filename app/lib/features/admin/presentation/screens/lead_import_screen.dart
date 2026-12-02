import 'dart:convert';
import 'dart:io';
import 'package:csv/csv.dart' as csvlib;
import 'package:excel/excel.dart' as xlsx;
import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import '../../../../core/network/api_client.dart';

List<Map<String, dynamic>> parseLeadImport(Map<String, dynamic> input) {
  final bytes = (input['bytes'] as List<int>);
  List<List<dynamic>> table;
  if (input['extension'] == 'xlsx') {
    final book = xlsx.Excel.decodeBytes(bytes);
    if (book.tables.isEmpty)
      throw const FormatException('Workbook contains no sheets.');
    table = book.tables.values.first.rows
        .map((row) => row.map((cell) => cell?.value?.toString() ?? '').toList())
        .toList();
  } else {
    table = csvlib.csv.decode(utf8.decode(bytes).replaceFirst('\uFEFF', ''));
  }
  if (table.length < 2)
    throw const FormatException('Add a header and at least one lead.');
  if (table.length > 5001)
    throw const FormatException('Import up to 5,000 leads per file.');
  final headers = table.first
      .map((h) => '$h'
          .trim()
          .toLowerCase()
          .replaceAll(RegExp(r'[^a-z0-9]+'), '_')
          .replaceAll(RegExp(r'^_|_$'), ''))
      .toList();
  if (!headers.contains('customer_name') || !headers.contains('mobile_number'))
    throw const FormatException(
        'Required columns: Customer Name and Mobile Number.');
  final seen = <String>{};
  final rows = <Map<String, dynamic>>[];
  for (final row in table.skip(1)) {
    if (row.every((v) => '$v'.trim().isEmpty)) continue;
    final item = <String, dynamic>{
      for (var i = 0; i < headers.length; i++)
        headers[i]: i < row.length ? '${row[i] ?? ''}'.trim() : ''
    };
    final digits =
        '${item['mobile_number'] ?? ''}'.replaceAll(RegExp(r'\D'), '');
    item['mobile_number'] =
        digits.length > 10 ? digits.substring(digits.length - 10) : digits;
    for (final entry in {
      'solar_requirement': 'Residential',
      'interest_status': 'Pending',
      'lead_source': 'Other',
      'priority': 'Medium'
    }.entries) {
      if ('${item[entry.key] ?? ''}'.isEmpty) item[entry.key] = entry.value;
    }
    final errors = <String>[];
    if ('${item['customer_name'] ?? ''}'.isEmpty)
      errors.add('Customer name required');
    if ('${item['mobile_number']}'.length != 10)
      errors.add('10-digit mobile required');
    if (!seen.add(item['mobile_number'])) errors.add('Repeated mobile in file');
    if (!['Residential', 'Commercial'].contains(item['solar_requirement']))
      errors.add('Invalid solar requirement');
    if (!['Website', 'Call', 'Reference', 'Facebook', 'Google', 'Other']
        .contains(item['lead_source'])) errors.add('Invalid lead source');
    if (!['Low', 'Medium', 'High'].contains(item['priority']))
      errors.add('Invalid priority');
    if (![
      'Pending',
      'Interested',
      'Not Interested'
    ].contains(item['interest_status'])) errors.add('Invalid interest status');
    if (item['interest_status'] == 'Interested' &&
        (num.tryParse('${item['required_kw']}') ?? 0) <= 0)
      errors.add('Interested lead requires capacity');
    if (item['interest_status'] == 'Not Interested' &&
        '${item['remark'] ?? ''}'.isEmpty)
      errors.add('Not Interested requires notes');
    rows.add({...item, '_errors': errors});
  }
  return rows;
}

class LeadImportScreen extends StatefulWidget {
  const LeadImportScreen({super.key});
  @override
  State<LeadImportScreen> createState() => _LeadImportScreenState();
}

class _LeadImportScreenState extends State<LeadImportScreen> {
  List<Map<String, dynamic>> rows = [];
  bool busy = false;
  String? error, result;
  int page = 0;
  List<Map<String, dynamic>> get valid =>
      rows.where((r) => (r['_errors'] as List).isEmpty).toList();
  Future<void> choose() async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
      result = null;
    });
    try {
      final selection = await FilePicker.pickFiles(
          type: FileType.custom, allowedExtensions: ['csv', 'xlsx']);
      final path = selection?.files.single.path;
      if (path == null) return;
      final file = File(path);
      if (await file.length() > 10 * 1024 * 1024)
        throw const FormatException('Maximum file size is 10 MB.');
      final parsed = await compute(parseLeadImport, {
        'bytes': await file.readAsBytes(),
        'extension': path.split('.').last.toLowerCase()
      });
      if (mounted)
        setState(() {
          rows = parsed;
          page = 0;
        });
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> import() async {
    final approved = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
                title: const Text('Import leads'),
                content: Text(
                    'Create ${valid.length} new leads? Invalid rows will be skipped. Existing mobile numbers are rejected by the server.'),
                actions: [
                  TextButton(
                      onPressed: () => Navigator.pop(c, false),
                      child: const Text('Back')),
                  FilledButton(
                      onPressed: () => Navigator.pop(c, true),
                      child: const Text('Import'))
                ]));
    if (approved != true || !mounted) return;
    setState(() => busy = true);
    try {
      final r = await ApiClient().dio.post('/leads/bulk-import', data: {
        'leads': valid
            .map((row) => Map<String, dynamic>.from(row)..remove('_errors'))
            .toList()
      });
      if (mounted)
        setState(() {
          final data = r.data['data'];
          result =
              'Imported: ${data['imported']} • Failed: ${data['failed']}\n${(data['errors'] as List? ?? []).map((e) => 'Row ${e['row']}: ${e['reason']}').join('\n')}';
          rows = [];
        });
    } catch (_) {
      if (mounted)
        setState(() => error =
            'Import could not be confirmed. Check the lead list before retrying; existing numbers will be rejected.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> sample() async {
    final path = '${(await getTemporaryDirectory()).path}/leads-template.csv';
    await File(path).writeAsString(csvlib.csv.encode([
      [
        'customer_name',
        'mobile_number',
        'city',
        'state',
        'required_kw',
        'solar_requirement',
        'interest_status',
        'lead_source',
        'priority',
        'remark'
      ],
      [
        'Sample Customer',
        '9876543210',
        'Jaipur',
        'Rajasthan',
        '3',
        'Residential',
        'Interested',
        'Other',
        'Medium',
        'Requested quotation'
      ]
    ]));
    await Share.shareXFiles([XFile(path)]);
  }

  @override
  Widget build(BuildContext context) => PopScope(
      canPop: !busy,
      child: Scaffold(
          appBar: AppBar(title: const Text('Import leads')),
          body: ListView(padding: const EdgeInsets.all(16), children: [
            const Text(
                'Select a CSV or XLSX file. Review every invalid row before importing.'),
            const SizedBox(height: 12),
            OutlinedButton.icon(
                onPressed: busy ? null : ()async{try{await sample();}catch(_){if(mounted)setState(()=>error='Unable to share the template. Please retry.');}},
                icon: const Icon(Icons.download),
                label: const Text('Download sample CSV')),
            FilledButton.icon(
                onPressed: busy ? null : choose,
                icon: const Icon(Icons.upload_file),
                label: const Text('Choose CSV / Excel')),
            if (busy) const LinearProgressIndicator(),
            if (error != null)
              Text(error!, style: const TextStyle(color: Colors.red)),
            if (result != null) SelectableText(result!),
            if (rows.isNotEmpty) ...[
              Text(
                  '${valid.length} valid • ${rows.length - valid.length} invalid'),
              FilledButton(
                  onPressed: busy || valid.isEmpty ? null : import,
                  child: Text('Import ${valid.length} valid leads')),
              ...rows.skip(page * 20).take(20).map((r) => Card(
                  child: ListTile(
                      title:
                          Text('${r['customer_name']} • ${r['mobile_number']}'),
                      subtitle: Text((r['_errors'] as List).isEmpty
                          ? 'Ready to import'
                          : (r['_errors'] as List).join(', ')),
                      leading: Icon(
                          (r['_errors'] as List).isEmpty
                              ? Icons.check_circle
                              : Icons.error_outline,
                          color: (r['_errors'] as List).isEmpty
                              ? Colors.green
                              : Colors.red)))),
              Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                TextButton(
                    onPressed: page > 0 ? () => setState(() => page--) : null,
                    child: const Text('Previous')),
                Text('Page ${page + 1}'),
                TextButton(
                    onPressed: (page + 1) * 20 < rows.length
                        ? () => setState(() => page++)
                        : null,
                    child: const Text('Next'))
              ])
            ]
          ])));
}
