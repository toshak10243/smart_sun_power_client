import 'package:flutter/material.dart';
import 'dart:async';
import '../../../back_office/data/web_workflow_repository.dart';
import '../../../back_office/data/workflow_sections.dart';
import '../../../back_office/presentation/screens/workflow_file_screen.dart';

class BackOfficeTasksScreen extends StatefulWidget {
  final String? initialDesk;
  final bool isStandalone;
  final WebWorkflowRepository? repository;
  const BackOfficeTasksScreen(
      {super.key, this.initialDesk, this.isStandalone = true, this.repository});
  @override
  State<BackOfficeTasksScreen> createState() => _BackOfficeTasksScreenState();
}

class _BackOfficeTasksScreenState extends State<BackOfficeTasksScreen>
    with WidgetsBindingObserver {
  late final _repo = widget.repository ?? WebWorkflowRepository();
  final _search = TextEditingController();
  Map<String, dynamic> _data = {};
  bool _loading = true;
  String? _error;
  String _track = '', _person = 'all', _status = 'all';
  Timer? _refreshTimer;
  int _page = 0;
  List<WorkflowFile> get files => _maps(_data['files']);
  List<WorkflowFile> _maps(dynamic v) => v is List
      ? v.map((e) => Map<String, dynamic>.from(e as Map)).toList()
      : [];
  bool get admin => flag(_data['is_admin']);
  WorkflowFile? get selectedPerson {
    for (final person in _maps(_data['desk_users'])) {
      if ('${person['id']}' == _person) return person;
    }
    return null;
  }

  List<WorkflowSection> get sections => admin
      ? adminSections
      : roleSections[_data['role']] ??
          const [
            WorkflowSection('all', 'All Files'),
            WorkflowSection('solar', 'Solar Installation'),
            WorkflowSection('load', 'Load Extension'),
            WorkflowSection('completed', 'Completed')
          ];
  List<WorkflowSection> get cards => admin ? adminCards : sections;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _load(silent: true);
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    _search.dispose();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent)
      setState(() {
        _loading = true;
        _error = null;
      });
    try {
      final d = await _repo.queue();
      if (!mounted) return;
      setState(() {
        _data = d;
        if (_person != 'all' &&
            !_maps(d['desk_users']).any((p) => '${p['id']}' == _person))
          _person = 'all';
        _page = 0;
        if (d['role'] == 'Accounts')
          _refreshTimer ??= Timer.periodic(const Duration(seconds: 30), (_) {
            if (mounted &&
                !_loading &&
                WidgetsBinding.instance.lifecycleState ==
                    AppLifecycleState.resumed) {
              _load(silent: true);
            }
          });
        if (!sections.any((s) => s.key == _track)) _track = sections.first.key;
        _loading = false;
        _error = null;
      });
    } catch (e) {
      if (mounted)
        setState(() {
          _loading = false;
          _error = e.toString().replaceFirst('Exception: ', '');
        });
    }
  }

  List<WorkflowFile> get visible {
    if (_page * 20 >= files.length) _page = 0;
    final selected = sections.firstWhere((s) => s.key == _track,
        orElse: () => sections.first);
    final people = _maps(_data['desk_users']);
    final person = people.where((p) => '${p['id']}' == _person).firstOrNull;
    final query = _search.text.trim().toLowerCase();
    final result = files.where((f) {
      if (!matchesSection(f, selected)) return false;
      if (_track != 'all' && _status != 'all' && f['file_status'] != _status)
        return false;
      if (person != null &&
          f['assigned_role'] != person['role_name'] &&
          !(person['role_name'] == 'Accounts' &&
              (num.tryParse('${f['pending_payments']}') ?? 0) > 0))
        return false;
      return query.isEmpty ||
          [
            'file_number',
            'customer_name',
            'phone_number',
            'stage_name',
            'aen_office'
          ].any((k) => '${f[k] ?? ''}'.toLowerCase().contains(query));
    }).toList();
    if (admin)
      result.sort((a, b) {
        int order(WorkflowFile f) => adminSections
            .indexWhere((s) => s.key != 'all' && matchesSection(f, s));
        final d = order(a).compareTo(order(b));
        return d != 0
            ? d
            : (int.tryParse('${b['id']}') ?? 0)
                .compareTo(int.tryParse('${a['id']}') ?? 0);
      });
    return result;
  }

  void select(String key) => setState(() {
        _page = 0;
        _track = key;
        _status = 'all';
        _person = 'all';
      });
  void reset() => setState(() {
        _page = 0;
        _search.clear();
        _person = 'all';
        _status = 'all';
        _track = admin ? 'all' : sections.first.key;
      });
  @override
  Widget build(BuildContext context) {
    return Scaffold(
        backgroundColor: const Color(0xfff6f8fc),
        appBar: AppBar(title: const Text('Back-Office Operations'), actions: [
          IconButton(
              tooltip: 'Refresh',
              onPressed: _loading ? null : _load,
              icon: const Icon(Icons.refresh))
        ]),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : RefreshIndicator(
                onRefresh: _load,
                child: ListView(padding: const EdgeInsets.all(16), children: [
                  Text(
                      '${_data['role'] ?? 'Operations'} • ${files.length} files',
                      style: const TextStyle(color: Color(0xff64748b))),
                  const SizedBox(height: 16),
                  if (_error != null)
                    Card(
                        child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(children: [
                              Text(_error!),
                              TextButton(
                                  onPressed: _load, child: const Text('Retry'))
                            ]))),
                  LayoutBuilder(builder: (_, box) {
                    final columns = box.maxWidth > 800 ? 4 : 2;
                    return GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: columns,
                            crossAxisSpacing: 10,
                            mainAxisSpacing: 10,
                            mainAxisExtent: 154),
                        itemCount: cards.length,
                        itemBuilder: (_, i) {
                          final s = cards[i];
                          final count =
                              files.where((f) => matchesSection(f, s)).length;
                          final done =
                              s.key.endsWith('done') || s.key == 'completed';
                          return Material(
                              color: Colors.white,
                              shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                  side: BorderSide(
                                      color: _track == s.key
                                          ? const Color(0xff005bac)
                                          : const Color(0xffe2e8f0))),
                              child: InkWell(
                                  borderRadius: BorderRadius.circular(12),
                                  onTap: () => select(s.key),
                                  child: Padding(
                                      padding: const EdgeInsets.all(12),
                                      child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Expanded(
                                                child: Text(s.label,
                                                    style: const TextStyle(
                                                        fontSize: 12,
                                                        fontWeight:
                                                            FontWeight.w600,
                                                        color: Color(
                                                            0xff475569)))),
                                            if (s.owner != null)
                                              Text(s.owner!,
                                                  style: const TextStyle(
                                                      fontSize: 12,
                                                      color:
                                                          Color(0xff005bac))),
                                            Row(
                                                mainAxisAlignment:
                                                    MainAxisAlignment
                                                        .spaceBetween,
                                                children: [
                                                  Text('$count',
                                                      style: const TextStyle(
                                                          fontSize: 26,
                                                          fontWeight:
                                                              FontWeight.w800,
                                                          color: Color(
                                                              0xff0b3a63))),
                                                  Icon(
                                                      done
                                                          ? Icons.task_alt
                                                          : Icons
                                                              .folder_outlined,
                                                      color: done
                                                          ? Colors.green
                                                          : const Color(
                                                              0xff005bac))
                                                ])
                                          ]))));
                        });
                  }),
                  const SizedBox(height: 18),
                  SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                          children: sections
                              .map((s) => Padding(
                                  padding: const EdgeInsets.only(right: 8),
                                  child: ChoiceChip(
                                      label: Text(
                                          '${s.label} (${files.where((f) => matchesSection(f, s)).length})'),
                                      selected: _track == s.key,
                                      onSelected: (_) => select(s.key))))
                              .toList())),
                  const SizedBox(height: 12),
                  TextField(
                      controller: _search,
                      onChanged: (_) => setState(() {
                            _page = 0;
                          }),
                      decoration: const InputDecoration(
                          filled: true,
                          fillColor: Colors.white,
                          prefixIcon: Icon(Icons.search),
                          hintText: 'Search customer, file or phone',
                          border: OutlineInputBorder())),
                  const SizedBox(height: 10),
                  if (admin)
                    DropdownButtonFormField<String>(
                        value: _person,
                        isExpanded: true,
                        decoration: const InputDecoration(
                            labelText: 'Assigned person',
                            border: OutlineInputBorder()),
                        items: [
                          const DropdownMenuItem(
                              value: 'all', child: Text('All people')),
                          ..._maps(_data['desk_users']).map((p) => DropdownMenuItem(
                              value: '${p['id']}',
                              child: Text(
                                  '${p['full_name']} (${p['role_name']}) • ${p['pending_count']} pending',
                                  overflow: TextOverflow.ellipsis)))
                        ],
                        onChanged: (v) => setState(() {
                              _page = 0;
                              _person = v!;
                              _track = 'all';
                              _status = 'all';
                            })),
                  const SizedBox(height: 10),
                  Row(children: [
                    Expanded(
                        child: DropdownButtonFormField<String>(
                            isExpanded: true,
                            value: _status,
                            decoration: const InputDecoration(
                                labelText: 'Status',
                                border: OutlineInputBorder()),
                            items: const [
                              'all',
                              'Active',
                              'On Hold',
                              'Completed',
                              'Cancelled'
                            ]
                                .map((s) => DropdownMenuItem(
                                    value: s,
                                    child:
                                        Text(s == 'all' ? 'All statuses' : s)))
                                .toList(),
                            onChanged: (v) => setState(() {
                                  _status = v!;
                                  _page = 0;
                                }))),
                    IconButton(
                        tooltip: 'Clear filters',
                        onPressed: reset,
                        icon: const Icon(Icons.filter_alt_off_outlined))
                  ]),
                  const SizedBox(height: 14),
                  if (selectedPerson != null)
                    Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Text(
                            '${selectedPerson!['full_name']}: ${selectedPerson!['pending_count']} pending files, including on hold.${flag(selectedPerson!['shared_desk']) ? ' This role has a shared queue.' : ''}',
                            style: const TextStyle(color: Color(0xff005bac)))),
                  Text('${visible.length} matching files',
                      style: const TextStyle(color: Color(0xff64748b))),
                  const SizedBox(height: 8),
                  if (visible.isEmpty)
                    Card(
                        child: Padding(
                            padding: const EdgeInsets.all(32),
                            child: Column(children: [
                              const Icon(Icons.folder_open,
                                  size: 42, color: Colors.blueGrey),
                              const SizedBox(height: 12),
                              const Text('No matching files'),
                              TextButton(
                                  onPressed: reset,
                                  child:
                                      const Text('Clear filters • All Files'))
                            ]))),
                  ...visible.skip(_page * 20).take(20).map((f) => Card(
                      color: Colors.white,
                      margin: const EdgeInsets.only(bottom: 10),
                      child: InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: () => _open(f),
                          child: Padding(
                              padding: const EdgeInsets.all(16),
                              child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(children: [
                                      Expanded(
                                          child: Text(
                                              '${f['customer_name'] ?? 'Project'}',
                                              style: const TextStyle(
                                                  fontWeight: FontWeight.w700,
                                                  fontSize: 16))),
                                      const Icon(Icons.arrow_forward,
                                          color: Color(0xff005bac))
                                    ]),
                                    Text(
                                        '${f['file_number']} • ${f['phone_number'] ?? ''}',
                                        style: const TextStyle(
                                            color: Colors.blueGrey,
                                            fontSize: 12)),
                                    const Divider(height: 24),
                                    Text('${f['stage_name'] ?? '-'}',
                                        style: const TextStyle(
                                            fontWeight: FontWeight.w600)),
                                    const SizedBox(height: 6),
                                    Text(
                                        '${f['assigned_person_names'] ?? f['assigned_role'] ?? ''}'),
                                    const SizedBox(height: 8),
                                    Wrap(spacing: 8, children: [
                                      Chip(label: Text('${f['file_status']}')),
                                      if (f['sla_deadline'] != null)
                                        Chip(
                                            label: Text(
                                                'Due: ${f['sla_deadline']}',
                                                style: const TextStyle(
                                                    fontSize: 11)))
                                    ])
                                  ]))))),
                  Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Page ${_page + 1}'),
                        TextButton(
                            onPressed: _page > 0
                                ? () => setState(() => _page--)
                                : null,
                            child: const Text('Previous')),
                        TextButton(
                            onPressed: (_page + 1) * 20 < visible.length
                                ? () => setState(() => _page++)
                                : null,
                            child: const Text('Next'))
                      ]),
                ])));
  }

  Future<void> _open(WorkflowFile f) async {
    await Navigator.push(
        context,
        MaterialPageRoute(
            builder: (_) =>
                WorkflowFileScreen(fileId: int.parse('${f['id']}'),
                    branch: _data['role'] == 'Back Office Online' &&
                        _track == 'online_loan_pending' && !flag(f['loan_online_done'])
                        ? 'loan' : null)));
    if (mounted) _load(silent: true);
  }
}
