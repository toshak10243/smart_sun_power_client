import 'package:flutter/material.dart';
import '../core/network/api_client.dart';

/// The same status contract is used by Sales, Manager and Admin.
class LeadStageRules {
  static DateTime indiaNow() =>
      DateTime.now().toUtc().add(const Duration(hours: 5, minutes: 30));
  static Future<Map<String, dynamic>> saveEdit(
      int id, Map<String, dynamic> details, Map<String, dynamic> fields,
      {ApiClient? client}) async {
    bool detailsSaved = false;
    try {
      final api = client ?? ApiClient();
      final fresh = await api.dio.get('/leads/$id');
      final current =
          Map<String, dynamic>.from(fresh.data['data'] ?? fresh.data);
      await api.dio
          .put('/leads/$id', data: {...details, 'status': current['status']});
      detailsSaved = true;
      final r = await api.dio.patch('/leads/$id/status', data: fields);
      return Map<String, dynamic>.from(r.data as Map);
    } catch (e) {
      String message = detailsSaved
          ? 'Details were saved, but the stage could not be confirmed. Please retry the stage change.'
          : 'Unable to save changes. Your edits are still here.';
      try {
        final dynamic d = e;
        if (d.response?.data is Map) message = '${d.response.data['message']}';
      } catch (_) {}
      return {'success': false, 'message': message};
    }
  }

  static const statuses = [
    'New Lead',
    'Contacted',
    'Follow-up Pending',
    'Site Visit Scheduled',
    'Site Visit Completed',
    'Quotation Sent',
    'Negotiation',
    'In Progress',
    'No Response',
    'Won',
    'Lost',
    'Not Interested'
  ];
  static const active = [
    'Contacted',
    'Follow-up Pending',
    'Follow-up',
    'Negotiation',
    'In Progress',
    'Quotation Sent'
  ];
  static const closed = ['Won', 'Lost', 'Not Interested'];
  static const reasons = [
    'Price issue',
    'Already installed',
    'Not interested in solar',
    'Competitor selected',
    'No response',
    'Other'
  ];
  static String? validate(
      String status, Map<String, dynamic> fields, DateTime now) {
    final today = DateTime(now.year, now.month, now.day);
    String? dateError(String key, String label) {
      final d = DateTime.tryParse('${fields[key] ?? ''}');
      if (d == null) return '$label is required.';
      if (DateTime(d.year, d.month, d.day).isBefore(today))
        return '$label cannot be in the past.';
      return null;
    }

    if (active.contains(status)) {
      final e = dateError('next_follow_up_date', 'Next follow-up date');
      if (e != null) return e;
    }
    final note = '${fields['remark'] ?? ''}'.trim();
    if (status == 'Not Interested') {
      if (!reasons.contains(fields['reason_category']))
        return 'Select a reason category.';
      if (note.replaceAll(RegExp(r'\s'), '').length < 10)
        return 'Enter at least 10 non-space characters of explanation.';
    }
    if (status == 'No Response') {
      if ((num.tryParse('${fields['call_attempts']}') ?? 0) < 1)
        return 'Select the call attempt count.';
      if (note.isEmpty) return 'Enter the call outcome and notes.';
      final e = dateError('next_follow_up_date', 'Next retry date');
      if (e != null) return e;
    }
    if (status == 'Quotation Sent') {
      if ((num.tryParse('${fields['required_kw']}') ?? 0) <= 0)
        return 'Enter quoted capacity above zero.';
      if ((num.tryParse('${fields['quotation_amount']}') ?? 0) <= 0)
        return 'Enter quotation amount above zero.';
      if (note.isEmpty) return 'Enter quotation notes.';
    }
    if (status == 'Site Visit Scheduled') {
      final e = dateError('site_visit_date', 'Site visit date');
      if (e != null) return e;
      if ('${fields['site_visit_time'] ?? ''}'.trim().isEmpty)
        return 'Select a visit time.';
      if (note.isEmpty) return 'Enter scheduling notes.';
    }
    if (status == 'Site Visit Completed') {
      for (final key in ['visit_outcome', 'customer_response', 'next_action']) {
        if ('${fields[key] ?? ''}'.trim().isEmpty)
          return 'Complete the visit outcome, customer response and next action.';
      }
      if (note.isEmpty) return 'Enter the detailed visit summary.';
    }
    return null;
  }
}

class LeadStageDialog extends StatefulWidget {
  final int leadId;
  final String status;
  final bool allowReopen;
  final ApiClient? apiClient;
  final bool collectOnly;
  final Map<String, dynamic> initialFields;
  const LeadStageDialog(
      {super.key,
      required this.leadId,
      required this.status,
      this.allowReopen = false,
      this.apiClient,
      this.collectOnly = false,
      this.initialFields = const {}});
  static Future<Map<String, dynamic>?> collect(
          BuildContext context, int id, String status) =>
      showModalBottomSheet<Map<String, dynamic>>(
          context: context,
          isScrollControlled: true,
          isDismissible: false,
          enableDrag: false,
          builder: (_) => LeadStageDialog(
              leadId: id,
              status: status,
              allowReopen: true,
              collectOnly: true));
  static Future<bool> show(BuildContext context, int id, String status,
          {bool allowReopen = false,
          Map<String, dynamic> initialFields = const {}}) async =>
      await showModalBottomSheet<bool>(
          context: context,
          isScrollControlled: true,
          isDismissible: false,
          enableDrag: false,
          builder: (_) => LeadStageDialog(
              leadId: id,
              status: status,
              allowReopen: allowReopen,
              initialFields: initialFields)) ??
      false;
  @override
  State<LeadStageDialog> createState() => _LeadStageDialogState();
}

class _LeadStageDialogState extends State<LeadStageDialog> {
  late final api = widget.apiClient ?? ApiClient();
  final Map<String, TextEditingController> controllers = {};
  Map<String, dynamic> lead = {};
  bool loading = true, busy = false;
  String? error;
  String reason = 'Price issue',
      outcome = 'Feasible',
      nextAction = 'Send Quotation',
      callOutcome = 'Ringing - Not Answered';
  int attempts = 1;
  TextEditingController c(String key) =>
      controllers.putIfAbsent(key, () => TextEditingController());
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    for (final controller in controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> load() async {
    try {
      final r = await api.dio.get('/leads/${widget.leadId}');
      if (!mounted) return;
      lead = Map<String, dynamic>.from(r.data['data'] ?? r.data);
      c('required_kw').text = '${lead['required_kw'] ?? ''}';
      c('quotation_amount').text = '${lead['quotation_amount'] ?? ''}';
      for (final field in widget.initialFields.entries) {
        if (field.value != null && '${field.value}'.trim().isNotEmpty)
          c(field.key).text = '${field.value}';
      }
      attempts =
          ((int.tryParse('${lead['call_attempts']}') ?? 0) + 1).clamp(1, 4);
      setState(() => loading = false);
    } catch (_) {
      if (mounted)
        setState(() {
          error = 'Unable to load lead. Check connection and retry.';
          loading = false;
        });
    }
  }

  Future<void> pickDate(String key) async {
    final today = DateUtils.dateOnly(LeadStageRules.indiaNow());
    final d = await showDatePicker(
        context: context,
        initialDate: today,
        firstDate: today,
        lastDate: DateTime(today.year + 5));
    if (d != null && mounted)
      setState(() => c(key).text =
          '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}');
  }

  Map<String, dynamic> payload() {
    final p = <String, dynamic>{
      'status': widget.status,
      for (final entry in controllers.entries)
        if (entry.value.text.trim().isNotEmpty)
          entry.key: entry.value.text.trim()
    };
    if (widget.status == 'Not Interested') p['reason_category'] = reason;
    if (widget.status == 'No Response') {
      p['call_attempts'] = attempts;
      final raw = p['remark'] ?? '';
      p['remark'] = raw;
      p['customer_details'] = {
        'call_attempts': attempts,
        'call_outcome': callOutcome,
        'call_notes': raw
      };
    }
    if (widget.status == 'Site Visit Completed') {
      p['visit_outcome'] = outcome;
      p['next_action'] = nextAction;
    }
    return p;
  }

  Future<void> save() async {
    if (busy || lead.isEmpty) return;
    final p = payload();
    final validation =
        LeadStageRules.validate(widget.status, p, LeadStageRules.indiaNow());
    if (validation != null) {
      setState(() => error = validation);
      return;
    }
    if (!widget.allowReopen && LeadStageRules.closed.contains(lead['status'])) {
      setState(() => error = 'Only Manager or Admin can change a closed lead.');
      return;
    }
    if (widget.collectOnly) {
      setState(() => busy = true);
      Navigator.pop(context, p);
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      if (widget.status == 'No Response')
        p['remark'] =
            '[No Response - attempt $attempts] Outcome: $callOutcome | Notes: ${p['remark']}';
      await api.dio.patch('/leads/${widget.leadId}/status', data: p);
      if (mounted) Navigator.pop(context, true);
    } catch (e) {
      if (mounted) setState(() => error = 'Unable to save. ${apiError(e)}');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  String apiError(Object e) {
    try {
      final dynamic d = e;
      final body = d.response?.data;
      if (body is Map) return '${body['message'] ?? 'Please retry.'}';
    } catch (_) {}
    return 'Check your connection and retry.';
  }

  Widget input(String key, String label,
          {bool number = false, bool multiline = false}) =>
      Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: TextField(
              controller: c(key),
              enabled: !busy,
              keyboardType: number
                  ? const TextInputType.numberWithOptions(decimal: true)
                  : TextInputType.multiline,
              maxLines: multiline ? 3 : 1,
              decoration: InputDecoration(
                  labelText: label, border: const OutlineInputBorder())));
  Widget date(String key, String label) => Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
          controller: c(key),
          readOnly: true,
          onTap: busy ? null : () => pickDate(key),
          decoration: InputDecoration(
              labelText: label,
              suffixIcon: const Icon(Icons.calendar_today),
              border: const OutlineInputBorder())));
  Widget select(String label, String value, List<String> choices,
          ValueChanged<String> change) =>
      Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: DropdownButtonFormField<String>(
              initialValue: value,
              isExpanded: true,
              decoration: InputDecoration(
                  labelText: label, border: const OutlineInputBorder()),
              items: choices
                  .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                  .toList(),
              onChanged: busy ? null : (v) => setState(() => change(v!))));
  @override
  Widget build(BuildContext context) {
    final s = widget.status;
    return Material(child:PopScope(
        canPop: !busy,
        child: SafeArea(
            child: Padding(
                padding: EdgeInsets.fromLTRB(
                    20, 20, 20, MediaQuery.viewInsetsOf(context).bottom + 16),
                child: SingleChildScrollView(
                    child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                      Row(children: [
                        Expanded(
                            child: Text(s,
                                style: Theme.of(context).textTheme.titleLarge)),
                        IconButton(
                            onPressed:
                                busy ? null : () => Navigator.pop(context),
                            icon: const Icon(Icons.close))
                      ]),
                      if (loading) const LinearProgressIndicator(),
                      if (error != null)
                        Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Text(error!,
                                style: const TextStyle(color: Colors.red))),
                      if (lead.isEmpty && !loading)
                        TextButton(
                            onPressed: load,
                            child: const Text('Retry loading lead')),
                      if (s == 'Not Interested')
                        select('Reason category *', reason,
                            LeadStageRules.reasons, (v) => reason = v),
                      if (LeadStageRules.active.contains(s) ||
                          s == 'No Response')
                        date(
                            'next_follow_up_date',
                            s == 'No Response'
                                ? 'Next retry date *'
                                : 'Next follow-up date *'),
                      if (s == 'No Response') ...[
                        select(
                            'Call attempt *',
                            '$attempts',
                            ['1', '2', '3', '4'],
                            (v) => attempts = int.parse(v)),
                        select(
                            'Call outcome *',
                            callOutcome,
                            [
                              'Ringing - Not Answered',
                              'Switched Off',
                              'Call Busy',
                              'Disconnected / Cut Call',
                              'Out of Network',
                              'Customer Busy - Asked to Call Later',
                              'Number Unreachable',
                              'Other'
                            ],
                            (v) => callOutcome = v)
                      ],
                      if (s == 'Quotation Sent') ...[
                        input('required_kw', 'Quoted capacity (kW) *',
                            number: true),
                        input('quotation_amount', 'Quotation amount *',
                            number: true)
                      ],
                      if (s == 'Site Visit Scheduled') ...[
                        date('site_visit_date', 'Site visit date *'),
                        Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: TextField(
                                controller: c('site_visit_time'),
                                readOnly: true,
                                onTap: busy
                                    ? null
                                    : () async {
                                        final t = await showTimePicker(
                                            context: context,
                                            initialTime: TimeOfDay.now());
                                        if (t != null && context.mounted)
                                          setState(() => c('site_visit_time')
                                              .text = t.format(context));
                                      },
                                decoration: const InputDecoration(
                                    labelText: 'Visit time *',
                                    border: OutlineInputBorder())))
                      ],
                      if (s == 'Site Visit Completed') ...[
                        select(
                            'Visit outcome *',
                            outcome,
                            [
                              'Feasible',
                              'Space Issue',
                              'High Interest',
                              'Not Feasible',
                              'Other'
                            ],
                            (v) => outcome = v),
                        input('customer_response', 'Customer response *',
                            multiline: true),
                        select(
                            'Next action *',
                            nextAction,
                            [
                              'Send Quotation',
                              'Follow-up',
                              'Schedule Another Visit',
                              'Mark Not Interested',
                              'Other'
                            ],
                            (v) => nextAction = v),
                        date('next_follow_up_date',
                            'Next follow-up date (optional)'),
                      ],
                      input(
                          'remark',
                          s == 'Lost'
                              ? 'Notes (optional)'
                              : 'Notes / explanation',
                          multiline: true),
                      FilledButton(
                          onPressed:
                              busy || loading || lead.isEmpty ? null : save,
                          child: Text(busy ? 'Saving…' : 'Save $s'))
                    ]))))));
  }
}
