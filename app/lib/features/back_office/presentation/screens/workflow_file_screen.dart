import 'dart:io';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:printing/printing.dart';
import 'package:pdf/widgets.dart' as pdf;
import 'package:solar_crm_mobile/shared_widgets/image_source_picker_sheet.dart';
import '../../data/geo_tagged_photo_service.dart';
import '../../data/web_workflow_repository.dart';
import '../../data/workflow_sections.dart';

class WorkflowFileScreen extends StatefulWidget {
  final int fileId;
  final String? branch;
  final WebWorkflowRepository? repository;
  const WorkflowFileScreen({super.key, required this.fileId, this.repository, this.branch});
  @override
  State<WorkflowFileScreen> createState() => _WorkflowFileScreenState();
}

class _WorkflowFileScreenState extends State<WorkflowFileScreen> {
  late final repo = widget.repository ?? WebWorkflowRepository();
  final imagePicker = ImagePicker();
  final geoTaggedPhotos = GeoTaggedPhotoService();
  final team = TextEditingController();
  Map<String, dynamic>? data;
  Map<String, dynamic> answers = {};
  bool busy = false;
  String? error;
  int tab = 0;
  int? proofId;
  Map<String, dynamic> get file =>
      Map<String, dynamic>.from(data?['file'] ?? {});
  Map<String, dynamic> get current =>
      Map<String, dynamic>.from(data?['current'] ?? {});
  List<Map<String, dynamic>> rows(String key) =>
      (data?[key] is List ? (data![key] as List) : [])
          .map((x) => Map<String, dynamic>.from(x as Map))
          .toList();
  bool get taskOnly => [
        'installation_only',
        'portal_only',
        'field_only',
        'loan_only'
      ].any((k) => flag(data?[k]));
  bool get portal => flag(data?['portal_only']);
  bool get closed => ['Completed', 'Cancelled'].contains(file['file_status']);
  String money(dynamic value) =>
      NumberFormat.currency(locale: 'en_IN', symbol: '\u20B9', decimalDigits: 0)
          .format(num.tryParse('$value') ?? 0);
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    team.dispose();
    super.dispose();
  }

  Future<void> load() async {
    try {
      final d = widget.branch == null
          ? await repo.detail(widget.fileId)
          : await repo.branchDetail(widget.fileId, widget.branch!);
      if (!mounted) return;
      setState(() {
        final firstLoad = data == null;
        final stageChanged = data?['current']?['key'] != d['current']?['key'];
        data = d;
        if (firstLoad || stageChanged) {
          team.text = '${file['installation_team'] ?? ''}';
          proofId = null;
          answers = {};
        }
        error = null;
      });
    } catch (e) {
      if (mounted)
        setState(() => error = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> run(Future<dynamic> Function() operation,
      {bool reset = false}) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await operation();
      if (reset) {
        answers = {};
        proofId = null;
      }
      await load();
    } catch (e) {
      if (mounted)
        setState(() => error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<String?> reason(String title, {String? confirmation}) async {
    final controller = TextEditingController();
    final result = await showDialog<String>(
        context: context,
        builder: (ctx) => StatefulBuilder(
            builder: (ctx, update) => AlertDialog(
                    title: Text(title),
                    content: Column(mainAxisSize: MainAxisSize.min, children: [
                      if (confirmation != null)
                        Text(
                            'Permanently removes this project, payments, history and documents. The linked lead remains. Type $confirmation to confirm.'),
                      TextField(
                          controller: controller,
                          onChanged: (_) => update(() {}),
                          maxLines: confirmation == null ? 3 : 1,
                          decoration: InputDecoration(
                              labelText: confirmation == null
                                  ? 'Reason'
                                  : 'Project file number'))
                    ]),
                    actions: [
                      TextButton(
                          onPressed: () => Navigator.pop(ctx),
                          child: const Text('Back')),
                      FilledButton(
                          onPressed: (confirmation == null
                                  ? controller.text.trim().isNotEmpty
                                  : controller.text == confirmation)
                              ? () => Navigator.pop(ctx, controller.text.trim())
                              : null,
                          child: const Text('Confirm'))
                    ])));
    controller.dispose();
    return result;
  }

  Future<void> act(String action) async {
    String remarks = '';
    if (['Hold', 'Cancel'].contains(action)) {
      final value = await reason('$action file');
      if (value == null) return;
      remarks = value;
    }
    if (['Proceed', 'Pass'].contains(action)) {
      if (flag(current['team']) && team.text.trim().isEmpty) {
        setState(() => error = 'Enter the installation team.');
        return;
      }
      if (flag(current['feedback']))
        for (final key in [
          'plant_started',
          'wifi_connected',
          'customer_explained'
        ]) {
          if (!['Yes', 'No'].contains(answers[key]) ||
              (answers[key] == 'No' &&
                  '${answers['${key}_remark'] ?? ''}'.trim().isEmpty)) {
            setState(() => error =
                'Answer all feedback questions and add a reason for each No.');
            return;
          }
        }
    }
    final docs = rows('documents')
        .where((d) => d['workflow_step'] == current['key'])
        .toList();
    await run(
        () => repo.action(widget.fileId, {
              'action': action,
              if (widget.branch != null) 'branch': widget.branch,
              'version': int.parse('${file['version']}'),
              'remarks': remarks,
              'installation_team': team.text.trim(),
              ...answers,
              if (proofId != null || docs.isNotEmpty)
                'document_id': proofId ?? docs.first['id']
            }),
        reset: true);
  }

  Future<File?> pickGeoTaggedProofPhoto() async {
    final source = await ImageSourcePickerSheet.show(
      context: context,
      title: 'Upload work photo',
    );
    if (source == null) return null;

    final selected = await imagePicker.pickImage(
      source: source,
      imageQuality: 92,
    );
    if (selected == null) return null;

    final sourceFile = File(selected.path);
    if (source == ImageSource.gallery) return sourceFile;

    if (!mounted) return null;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final photo = await geoTaggedPhotos.stampCameraPhoto(sourceFile);
      return photo.file;
    } catch (e) {
      if (mounted) {
        setState(() => error = e.toString().replaceFirst('Exception: ', ''));
      }
      return null;
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> upload({bool proof = false, String? docType}) async {
    final usePhotoSourcePicker = proof && docType == null && !flag(current['pdf']);
    if (usePhotoSourcePicker) {
      final photo = await pickGeoTaggedProofPhoto();
      if (photo == null) return;
      await run(() async {
        final result = await repo.upload(widget.fileId, photo,
            step: '${current['key']}');
        proofId = int.tryParse('${result['document_id']}');
      });
      return;
    }
    final result = await FilePicker.pickFiles(
        type: FileType.custom,
        allowedExtensions: proof
            ? (docType != null ? ['pdf', 'jpg', 'jpeg', 'png', 'webp'] : flag(current['pdf']) ? ['pdf'] : ['jpg', 'jpeg', 'png', 'webp'])
            : ['pdf', 'jpg', 'jpeg', 'png', 'webp']);
    final path = result?.files.single.path;
    if (path == null) return;
    await run(() async {
      final result = await repo.upload(widget.fileId, File(path),
          step: proof ? '${current['key']}' : null,
          docType: docType ?? 'Other');
      if (proof) proofId = int.tryParse('${result['document_id']}');
    });
  }

  Future<void> view(Map<String, dynamic> doc) async {
    await run(() async {
      final bytes = await repo.document(int.parse('${doc['id']}'));
      if (!mounted) return;
      if ('${doc['file_url']}'.toLowerCase().endsWith('.pdf')) {
        await Navigator.push(
            context,
            MaterialPageRoute(
                builder: (_) => Scaffold(
                    appBar: AppBar(title: Text('${doc['doc_type']}')),
                    body: PdfPreview(
                        build: (_) async => bytes,
                        allowPrinting: true,
                        allowSharing: true))));
      } else {
        await Navigator.push(
            context,
            MaterialPageRoute(
                builder: (_) => Scaffold(
                    appBar: AppBar(title: Text('${doc['doc_type']}')),
                    body: Center(
                        child:
                            InteractiveViewer(child: Image.memory(bytes))))));
      }
    });
  }

  Widget panel(String title, List<Widget> children) => Card(
      color: Colors.white,
      margin: const EdgeInsets.only(bottom: 14),
      child: Padding(
          padding: const EdgeInsets.all(16),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(title,
                style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 17,
                    color: Color(0xff0b3a63))),
            const SizedBox(height: 14),
            ...children
          ])));
  Widget detailTable(List<List<dynamic>> items) => Table(
      columnWidths: const {0: FlexColumnWidth(1), 1: FlexColumnWidth(1.15)},
      defaultVerticalAlignment: TableCellVerticalAlignment.middle,
      children: items
          .asMap()
          .entries
          .map((entry) => TableRow(
                  decoration: BoxDecoration(
                      color: entry.key.isEven
                          ? const Color(0xfff5f8fb)
                          : Colors.white),
                  children: [
                    for (final value in entry.value)
                      Padding(
                          padding: const EdgeInsets.all(10),
                          child: Text(
                              value == null || '$value'.isEmpty
                                  ? '-'
                                  : '$value',
                              style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: entry.value.indexOf(value) == 1
                                      ? FontWeight.w600
                                      : FontWeight.normal)))
                  ]))
          .toList());
  @override
  Widget build(BuildContext context) {
    return Scaffold(
        backgroundColor: const Color(0xfff6f8fc),
        appBar: AppBar(
            title: Text('${file['file_number'] ?? 'Project workspace'}'),
            actions: [
              IconButton(
                  onPressed: busy ? null : load,
                  icon: const Icon(Icons.refresh))
            ]),
        body: data == null
            ? Center(
                child: error != null
                    ? Text(error!)
                    : const CircularProgressIndicator())
            : Column(children: [
                Padding(
                    padding: const EdgeInsets.fromLTRB(16, 6, 16, 10),
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${file['customer_name']}',
                              style: const TextStyle(
                                  fontSize: 22, fontWeight: FontWeight.w800)),
                          Text(
                              '${file['phone_number'] ?? ''} \u2022 ${file['aen_office'] ?? ''}'),
                          Wrap(spacing: 8, children: [
                            Chip(label: Text('${file['file_status']}')),
                            Chip(
                                label: Text(flag(file['awaiting_approval'])
                                    ? 'Awaiting admin approval'
                                    : file['track'] == 'load'
                                        ? 'Load Extension'
                                        : 'Solar Installation'))
                          ])
                        ])),
                if (busy) const LinearProgressIndicator(),
                if (error != null)
                  Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      color: Colors.red.shade50,
                      child: Text(error!,
                          style: TextStyle(color: Colors.red.shade800))),
                SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(children: [
                      for (final item in [
                        [0, 'Overview & action'],
                        [1, taskOnly ? 'My task tracking' : 'Full tracking'],
                        if (!taskOnly) [2, 'Payments & expenses'],
                        [3, 'Documents'],
                        [4, 'Activity log']
                      ])
                        Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 4),
                            child: ChoiceChip(
                                label: Text(item[1] as String),
                                selected: tab == item[0],
                                onSelected: (_) =>
                                    setState(() => tab = item[0] as int)))
                    ])),
                Expanded(
                    child: ListView(
                        padding: const EdgeInsets.all(16),
                        children: switch (tab) {
                          0 => overview(),
                          1 => tracking(),
                          2 => payments(),
                          3 => documents(),
                          _ => activity()
                        }))
              ]));
  }

  List<Widget> overview() => [
        panel('Current desk', [
          Text(taskOnly&&file['file_status']=='Completed' ? '${file['stage_name']??'My task completed'}' : '${current['name'] ?? '-'}',
              style:
                  const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          Text('${current['role'] ?? ''}'),
          const SizedBox(height: 16),
          if (!closed && flag(file['can_act'])) ...[
            if (!portal && current['requiredDocuments'] is List)
              for (final type in current['requiredDocuments'] as List) ...[
                Text('$type *'),
                OutlinedButton.icon(
                    onPressed: busy ? null : () => upload(proof: true, docType: '$type'),
                    icon: const Icon(Icons.upload_file),
                    label: Text('Upload $type')),
                for (final document in rows('documents').where((d) =>
                    d['workflow_step'] == current['key'] && d['doc_type'] == type))
                  TextButton(onPressed: busy ? null : () => view(document),
                      child: Text('View $type')),
              ],
            if (flag(current['team']))
              TextField(
                  controller: team,
                  decoration: const InputDecoration(
                      labelText: 'Installation team *',
                      border: OutlineInputBorder())),
            if (!portal &&
                (current['proof'] != null || flag(current['pdf']))) ...[
              const SizedBox(height: 12),
              Text('${current['proof'] ?? 'Work Completion PDF'} *'),
              OutlinedButton.icon(
                  onPressed: busy ? null : () => upload(proof: true),
                  icon: Icon(flag(current['pdf'])
                      ? Icons.upload_file
                      : Icons.add_a_photo_outlined),
                  label: Text(flag(current['pdf'])
                      ? 'Upload PDF'
                      : 'Camera / Gallery')),
              Text(
                  flag(current['pdf'])
                      ? 'PDF - Maximum 10 MB'
                      : 'Camera photo adds GPS map, location, date and time. Gallery photo stays unchanged.',
                  style: const TextStyle(fontSize: 12, color: Colors.blueGrey)),
              ...rows('documents')
                  .where((d) => d['workflow_step'] == current['key'])
                  .map((d) => TextButton(
                      onPressed: busy ? null : () => view(d),
                      child: Text('View ${d['doc_type']}')))
            ],
            if (flag(current['feedback'])) ...feedback(),
            const SizedBox(height: 14),
            Wrap(spacing: 8, runSpacing: 8, children: [
              FilledButton(
                  onPressed: busy
                      ? null
                      : () => act(
                          current['key'] == 'approval' ? 'Pass' : 'Proceed'),
                  child: Text(current['key'] == 'approval'
                      ? 'Pass & approve'
                      : (portal ||
                              flag(data?['field_only']) ||
                              flag(data?['loan_only']))
                          ? 'Proceed'
                          : taskOnly
                              ? 'Complete my task'
                              : 'Proceed to next desk')),
              if (flag(current['team']))
                OutlinedButton(
                    onPressed: busy ? null : () => act('In Process'),
                    child: const Text('Mark in process')),
              OutlinedButton(
                  onPressed: busy ? null : () => act('Hold'),
                  child: const Text('Hold'))
            ])
          ] else
            Text(closed
                ? '${file['file_status']}'
                : 'Waiting for ${file['assigned_role'] ?? 'assigned desk'}.'),
          if (file['rate_approval_status'] == 'Approved')
            const Padding(
                padding: EdgeInsets.only(top: 12),
                child: Text('\u2713 Admin passed',
                    style: TextStyle(color: Colors.green))),
          if (flag(file['can_cancel']))
            TextButton(
                onPressed: busy ? null : () => act('Cancel'),
                child: const Text('Cancel file',
                    style: TextStyle(color: Colors.red))),
          if (flag(file['can_delete']))
            TextButton(
                onPressed: busy
                    ? null
                    : () async {
                        final c = await reason('Permanently delete project',
                            confirmation: '${file['file_number']}');
                        if (c == null) return;
                        await run(() async {
                          await repo.delete(widget.fileId, c,
                              int.parse('${file['version']}'));
                          if (mounted) Navigator.pop(context);
                        });
                      },
                child: const Text('Permanently delete project',
                    style: TextStyle(color: Colors.red))),
        ]),
        panel('Project summary', [
          detailTable([
            ['Reference name', file['reference_name']],
            ['Reference phone', file['reference_phone']],
            ['AEN office', file['aen_office']],
            ['K-number', file['k_number']],
            ['Connection category', file['connection_category']],
            ['Property type', file['property_type']],
            ['Current Sanctioned Load', unit('current_sanctioned_load', 'kW')],
            ['Load Extension To', unit('extended_load_kw', 'kW')],
            ['Modification type', file['modification_type']],
            ['Modification remarks', file['modification_remarks']],
            if (!taskOnly) ...[
              ['Total project cost', money(file['total_project_cost'])],
              [
                'Financing option',
                flag(file['is_loan']) ? 'Bank loan' : 'Direct payment'
              ]
            ],
            if ((!taskOnly && flag(file['is_loan'])) ||
                flag(data?['loan_only'])) ...[
              ['Loan amount (file)', money(file['loan_amount'])],
              ['Loan bank', file['loan_bank_name']]
            ],
            ['In-subsidy capacity', unit('kw_with_subsidy', 'kW')],
            ['Without-subsidy capacity', unit('kw_without_subsidy', 'kW')],
            [
              'Total solar capacity',
              '${(num.tryParse('${file['kw_with_subsidy']}') ?? 0) + (num.tryParse('${file['kw_without_subsidy']}') ?? 0)} kW'
            ],
            ['Panel company', file['panel_company']],
            ['Panel wattage', file['panel_wattage']],
            ['Inverter company', file['inverter_company']],
            ['Inverter capacity', unit('inverter_capacity_kw', 'kW')],
            ['Inverter phase', file['inverter_phase']],
            ['Front structure height', unit('structure_height_front', 'ft')],
            ['Back structure height', unit('structure_height_back', 'ft')],
            ['Other site notes', file['other_site_notes']],
            if (!taskOnly) ...[
              ['Payment entries', money(data?['recorded_received'])],
              ['Pending verification', money(data?['pending_verification'])],
              ['Verified received', money(data?['total_paid'])],
              ['Balance after verified payments', money(data?['balance_due'])]
            ],
            ['Installation team', file['installation_team']],
            ['Created', file['created_at']]
          ])
        ])
      ];
  String? unit(String key, String suffix) =>
      file[key] == null ? null : '${file[key]} $suffix';
  List<Widget> feedback() =>
      ['plant_started', 'wifi_connected', 'customer_explained']
          .map((key) => Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Column(children: [
                DropdownButtonFormField<String>(
                    value: answers[key],
                    decoration: InputDecoration(
                        labelText: const {
                          'plant_started': 'Plant started?',
                          'wifi_connected': 'Connected to Wi-Fi?',
                          'customer_explained':
                              'Everything explained to customer?'
                        }[key],
                        border: const OutlineInputBorder()),
                    items: const ['Yes', 'No']
                        .map((v) => DropdownMenuItem(value: v, child: Text(v)))
                        .toList(),
                    onChanged:
                        busy ? null : (v) => setState(() => answers[key] = v)),
                if (answers[key] == 'No')
                  TextField(
                      onChanged: (v) => answers['${key}_remark'] = v,
                      decoration:
                          const InputDecoration(labelText: 'Reason for No *'))
              ])))
          .toList();
  List<Widget> tracking() => [
        panel(
            taskOnly ? 'My task tracking' : 'From approval to subsidy',
            rows('steps').map((s) {
              final done = file['file_status'] == 'Completed' ||
                  rows('events').any((e) =>
                      e['step_key'] == s['key'] &&
                      ['Proceed', 'Pass'].contains(e['action']));
              return ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(
                      done
                          ? Icons.check_circle
                          : current['key'] == s['key']
                              ? Icons.pending
                              : Icons.circle_outlined,
                      color: done ? Colors.green : Colors.blueGrey),
                  title: Text('${s['name']}'),
                  subtitle: Text('${s['role']}'),
                  trailing: Text(done
                      ? 'Done'
                      : current['key'] == s['key']
                          ? 'Current'
                          : ''));
            }).toList())
      ];
  List<Widget> payments() => [
        panel('Payment summary', [
          detailTable([
            ['Project cost', money(file['total_project_cost'])],
            ['Payment entries', money(data?['recorded_received'])],
            ['Pending verification', money(data?['pending_verification'])],
            ['Verified received', money(data?['total_paid'])],
            ['Balance', money(data?['balance_due'])]
          ]),
          if (flag(file['can_add_payment']))
            FilledButton.icon(
                onPressed: busy ? null : () => entry(false),
                icon: const Icon(Icons.add),
                label: const Text('Submit payment to Accounts'))
        ]),
        ...rows('payments').map((p) => panel(money(p['amount']), [
              Text('${p['payment_stage']} \u2022 ${p['payment_mode']}'),
              Text('Reference: ${p['reference_number'] ?? '-'}'),
              Text(
                  'Added by ${p['created_by_name'] ?? p['added_by_name'] ?? '-'}'),
              Text(
                  flag(p['is_verified'])
                      ? 'Verified by ${p['verified_by_name'] ?? 'Accounts'}'
                      : 'Pending Accounts verification',
                  style: TextStyle(
                      color: flag(p['is_verified'])
                          ? Colors.green
                          : Colors.orange.shade800)),
              if (flag(file['can_verify']) &&
                  !flag(p['is_verified']) &&
                  p['status'] == 'Pending' &&
                  file['file_status'] != 'Cancelled')
                TextButton(
                    onPressed: busy
                        ? null
                        : () => run(() => repo.verify(int.parse('${p['id']}'))),
                    child: const Text('Verify payment')),
              if (flag(file['can_cancel_payment']) &&
                  !flag(p['is_verified']) && p['status'] == 'Pending' &&
                  file['file_status'] != 'Cancelled')
                TextButton(
                    onPressed: busy ? null : () async {
                      final value = await reason('Cancel payment entry');
                      if (value == null || value.trim().isEmpty || !mounted) return;
                      await run(() => repo.cancelPayment(int.parse('${p['id']}'), value));
                    },
                    child: const Text('Cancel payment entry')),
              TextButton.icon(
                  onPressed: busy ? null : () => receipt(p),
                  icon: const Icon(Icons.receipt_long_outlined),
                  label: const Text('Payment receipt')),
            ])),
        panel('Expenses', [
          if (flag(file['can_verify']) && !closed)
            OutlinedButton(
                onPressed: busy ? null : () => entry(true),
                child: const Text('Add expense')),
          ...rows('expenses').map((e) => ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text('${e['expense_category']} \u2022 ${money(e['amount'])}'),
              subtitle: Text(
                  '${e['description'] ?? ''} \u2022 ${flag(e['is_cleared']) ? 'Cleared' : 'Unclear'}'),
              trailing: flag(file['can_verify']) &&
                      file['file_status'] != 'Cancelled'
                  ? TextButton(
                      onPressed: busy
                          ? null
                          : () => run(
                              () => repo.clearExpense(int.parse('${e['id']}'))),
                      child: Text(
                          flag(e['is_cleared']) ? 'Mark unclear' : 'Clear'))
                  : null))
        ])
      ];
  Future<void> receipt(Map<String, dynamic> payment) async {
    await run(() async {
      final document = pdf.Document();
      document.addPage(pdf.Page(
          build: (_) => pdf.Column(
                  crossAxisAlignment: pdf.CrossAxisAlignment.start,
                  children: [
                    pdf.Text('Smart Sun Power - Payment receipt',
                        style: pdf.TextStyle(
                            fontSize: 20, fontWeight: pdf.FontWeight.bold)),
                    pdf.SizedBox(height: 20),
                    for (final line in [
                      'File: ${file['file_number']}',
                      'Customer: ${file['customer_name']}',
                      'Amount: INR ${payment['amount']}',
                      'Stage: ${payment['payment_stage']}',
                      'Mode: ${payment['payment_mode']}',
                      'Reference: ${payment['reference_number'] ?? '-'}',
                      'Recorded: ${payment['created_at'] ?? '-'}',
                      flag(payment['is_verified'])
                          ? 'Verified by ${payment['verified_by_name'] ?? 'Accounts'}'
                          : 'Pending Accounts verification'
                    ])
                      pdf.Padding(
                          padding: const pdf.EdgeInsets.only(bottom: 10),
                          child: pdf.Text(line)),
                  ])));
      await Printing.layoutPdf(onLayout: (_) => document.save());
    });
  }

  Future<void> entry(bool expense) async {
    final amount = TextEditingController(),
        reference = TextEditingController(),
        bank = TextEditingController();
    String mode = 'Cash',
        stage = 'Pre-Install',
        category = 'Civil Material Cost';
    final formKey = GlobalKey<FormState>();
    final value = await showDialog<Map<String, dynamic>>(
        context: context,
        builder: (ctx) => StatefulBuilder(
            builder: (ctx, update) => AlertDialog(
                    title: Text(
                        expense ? 'Record project expense' : 'Record payment'),
                    content: SingleChildScrollView(
                        child: Form(
                            key: formKey,
                            child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  TextFormField(
                                      controller: amount,
                                      keyboardType:
                                          const TextInputType.numberWithOptions(
                                              decimal: true),
                                      decoration: const InputDecoration(
                                          labelText: 'Amount *'),
                                      validator: (v) =>
                                          (num.tryParse(v ?? '') ?? 0) > 0
                                              ? null
                                              : 'Enter a positive amount'),
                                  DropdownButtonFormField<String>(
                                      value: expense ? category : mode,
                                      items: (expense
                                              ? [
                                                  'Civil Material Cost',
                                                  'JVVNL Expense',
                                                  'Other Expense',
                                                  'Sales Incentive'
                                                ]
                                              : [
                                                  'Cash',
                                                  'QR',
                                                  'Online',
                                                  'NEFT',
                                                  'Cheque'
                                                ])
                                          .map((s) => DropdownMenuItem(
                                              value: s, child: Text(s)))
                                          .toList(),
                                      onChanged: (v) => update(() {
                                            if (expense) {
                                              category = v!;
                                            } else {
                                              mode = v!;
                                            }
                                          })),
                                  if (!expense)
                                    DropdownButtonFormField<String>(
                                        value: stage,
                                        items: [
                                          'Initial Advance',
                                          'Pre-Install',
                                          'Post-Install',
                                          'Final Settlement'
                                        ]
                                            .map((s) => DropdownMenuItem(
                                                value: s, child: Text(s)))
                                            .toList(),
                                        onChanged: (v) =>
                                            update(() => stage = v!)),
                                  TextField(
                                      controller: reference,
                                      decoration: InputDecoration(
                                          labelText: expense
                                              ? 'Description'
                                              : 'Reference / cheque number')),
                                  if (!expense)
                                    TextField(
                                        controller: bank,
                                        decoration: const InputDecoration(
                                            labelText: 'Bank name'))
                                ]))),
                    actions: [
                      TextButton(
                          onPressed: () => Navigator.pop(ctx),
                          child: const Text('Back')),
                      FilledButton(
                          onPressed: () {
                            if (formKey.currentState!.validate())
                              Navigator.pop(
                                  ctx,
                                  expense
                                      ? {
                                          'amount': num.parse(amount.text),
                                          'expense_category': category,
                                          'description': reference.text
                                        }
                                      : {
                                          'amount': num.parse(amount.text),
                                          'payment_mode': mode,
                                          'payment_stage': stage,
                                          'reference_number': reference.text,
                                          'bank_name': bank.text
                                        });
                          },
                          child: Text(
                              expense ? 'Add expense' : 'Submit to Accounts'))
                    ])));
    amount.dispose();
    reference.dispose();
    bank.dispose();
    if (value != null)
      await run(() => expense
          ? repo.expense(widget.fileId, value)
          : repo.payment(widget.fileId, value));
  }

  List<Widget> documents() => [
        panel('Project documents', [
          if (!portal && !closed && (!taskOnly || flag(file['can_act'])))
            OutlinedButton.icon(
                onPressed: busy ? null : upload,
                icon: const Icon(Icons.upload_file),
                label: const Text('Upload PDF or photo')),
          if (rows('documents').isEmpty)
            const Text('No documents uploaded yet.'),
          ...rows('documents').map((d) => ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text('${d['doc_type']}'),
              subtitle: Text('${d['original_filename'] ?? ''}'),
              trailing: IconButton(
                  onPressed: busy ? null : () => view(d),
                  icon: const Icon(Icons.visibility_outlined))))
        ])
      ];
  List<Widget> activity() => [
        panel(
            'Activity log',
            rows('timeline')
                .reversed
                .map((e) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title:
                        Text('${e['stage_name'] ?? e['action_taken'] ?? ''}'),
                    subtitle: Text(
                        '${e['action_taken'] ?? ''}\n${e['remarks'] ?? ''}\n${e['performed_by_name'] ?? ''} \u2022 ${e['created_at'] ?? ''}')))
                .toList()),
        ...rows('events')
            .where(
                (e) => e['step_key'] == 'feedback' && e['action'] == 'Proceed')
            .map((event) {
          Map<String, dynamic> payload = {};
          try {
            final raw = event['payload'];
            payload = Map<String, dynamic>.from(
                raw is String ? jsonDecode(raw) : raw ?? {});
          } catch (_) {}
          return panel('Customer feedback', [
            for (final key in [
              'plant_started',
              'wifi_connected',
              'customer_explained'
            ])
              Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text('${const {
                    'plant_started': 'Plant started',
                    'wifi_connected': 'Wi-Fi connected',
                    'customer_explained': 'Customer explanation'
                  }[key]}: ${payload[key] ?? '-'} ${payload['${key}_remark'] ?? ''}')),
            Text(
                '${event['performed_by_name'] ?? ''} \u2022 ${event['created_at'] ?? ''}',
                style: const TextStyle(color: Colors.blueGrey, fontSize: 12)),
          ]);
        }),
      ];
}
