import 'dart:io';
import 'package:csv/csv.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import '../../../../core/network/api_client.dart';
import '../../../../shared_widgets/lead_stage_dialog.dart';

class ClosedLeadsScreen extends StatefulWidget {
  final ApiClient? apiClient;
  const ClosedLeadsScreen({super.key,this.apiClient});
  @override
  State<ClosedLeadsScreen> createState() => _ClosedLeadsScreenState();
}

class _ClosedLeadsScreenState extends State<ClosedLeadsScreen> {
  late final api = widget.apiClient ?? ApiClient();
  final search = TextEditingController();
  List<Map<String, dynamic>> rows = [];
  bool loading = true;
  String? error;
  String status = 'all', reason = 'all', person = 'all';
  DateTime? from, to;
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  Future<void> load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final r =
          await api.dio.get('/leads/reports/closed-leads', queryParameters: {
        if (from != null) 'from_date': date(from!),
        if (to != null) 'to_date': date(to!),
        if (status != 'all') 'status': status,
        if (reason != 'all') 'reason_category': reason
      });
      if (mounted)
        setState(() {rows = (r.data['data'] as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();if(person!='all'&&!rows.any((r)=>r['assigned_to_name']==person))person='all';});
    } catch (_) {
      if (mounted)
        setState(
            () => error = 'Unable to load closed leads. Retry when connected.');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  String date(DateTime d) => d.toIso8601String().split('T').first;
  List<Map<String, dynamic>> get visible => rows
      .where((r) =>
          (person == 'all' || r['assigned_to_name'] == person) &&
          ['customer_name', 'mobile_number', 'lead_code', 'remark'].any((k) =>
              '${r[k] ?? ''}'
                  .toLowerCase()
                  .contains(search.text.toLowerCase())))
      .toList();
  Future<void> pick(bool start) async {
    final d = await showDatePicker(
        context: context,
        initialDate: DateTime.now(),
        firstDate: DateTime(2020),
        lastDate: DateTime.now());
    if (d == null || !mounted) return;
    setState(() {
      if (start) {
        from = d;
      } else {
        to = d;
      }
    });
    if (from != null && to != null && from!.isAfter(to!)) {
      setState(() => error = 'From date must be before To date.');
      return;
    }
    load();
  }

  Future<void> export() async {
    try {
      final path = '${(await getTemporaryDirectory()).path}/closed-leads.csv';
      final data = csv.encode([
        [
          'Lead code',
          'Customer',
          'Phone',
          'Status',
          'Reason',
          'Notes',
          'Assigned person',
          'Closed date'
        ],
        ...visible.map((r) => [
              'lead_code',
              'customer_name',
              'mobile_number',
              'status',
              'reason_category',
              'remark',
              'assigned_to_name',
              'closed_date'
            ].map((k) => _safe('${r[k] ?? ''}')).toList())
      ]);
      await File(path).writeAsString(data);
      await Share.shareXFiles([XFile(path)]);
    } catch (_) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Unable to export report.')));
    }
  }

  String _safe(String text) =>
      RegExp(r'^[=+@-]').hasMatch(text) ? "'$text" : text;
  Widget drop(String label, String selected, List<String> values,
          ValueChanged<String> change) =>
      Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: DropdownButtonFormField<String>(
              key: ValueKey('$label$selected'),
              initialValue: selected,
              isExpanded: true,
              decoration: InputDecoration(
                  labelText: label, border: const OutlineInputBorder()),
              items: values
                  .map((v) => DropdownMenuItem(
                      value: v, child: Text(v == 'all' ? 'All' : v)))
                  .toList(),
              onChanged: (v) => change(v!)));
  @override
  Widget build(BuildContext context) => Scaffold(
      backgroundColor: const Color(0xfff6f8fc),
      appBar: AppBar(title: const Text('Closed leads report'), actions: [
        IconButton(
            onPressed: loading ? null : export,
            tooltip: 'Export CSV',
            icon: const Icon(Icons.ios_share)),
        IconButton(onPressed: load, icon: const Icon(Icons.refresh))
      ]),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Row(children: [
          Expanded(
              child: OutlinedButton(
                  onPressed: () => pick(true),
                  child: Text(from == null ? 'From date' : date(from!)))),
          const SizedBox(width: 8),
          Expanded(
              child: OutlinedButton(
                  onPressed: () => pick(false),
                  child: Text(to == null ? 'To date' : date(to!))))
        ]),
        drop('Status', status, ['all', 'Lost', 'Not Interested'], (v) {
          setState(() => status = v);
          load();
        }),
        drop('Reason', reason, ['all', ...LeadStageRules.reasons], (v) {
          setState(() => reason = v);
          load();
        }),
        drop(
            'Assigned person',
            person,
            [
              'all',
              ...rows
                  .map((r) => r['assigned_to_name']?.toString())
                  .whereType<String>()
                  .toSet()
            ],
            (v) => setState(() => person = v)),
        TextField(
            controller: search,
            onChanged: (_) => setState(() {}),
            decoration: const InputDecoration(
                labelText: 'Search customer, phone or notes',
                prefixIcon: Icon(Icons.search),
                border: OutlineInputBorder())),
        TextButton(
            onPressed: () {
              setState(() {
                from = null;
                to = null;
                status = 'all';
                reason = 'all';
                person = 'all';
                search.clear();
              });
              load();
            },
            child: const Text('Clear filters')),
        if (loading) const LinearProgressIndicator(),
        if (error != null) Text(error!),
        Text('${visible.length} closed leads'),
        ...visible.map((r) => Card(
            child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${r['customer_name']}',
                          style: const TextStyle(fontWeight: FontWeight.bold)),
                      Text('${r['lead_code']} • ${r['mobile_number']}'),
                      Text('${r['status']} • ${r['reason_category'] ?? '-'}'),
                      Text('${r['remark'] ?? ''}'),
                      Text(
                          '${r['assigned_to_name'] ?? 'Unassigned'} • ${r['closed_date'] ?? ''}',
                          style: const TextStyle(color: Colors.blueGrey))
                    ]))))
      ]));
}
