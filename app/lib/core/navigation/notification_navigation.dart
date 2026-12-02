import 'package:flutter/material.dart';
import '../network/api_client.dart';
import '../utils/storage_service.dart';
import '../../features/back_office/presentation/screens/workflow_file_screen.dart';
import '../../shared_widgets/lead_project_button.dart';
import '../../shared_widgets/lead_stage_dialog.dart';

class NotificationNavigation {
  static final key = GlobalKey<NavigatorState>();
  static bool authenticated = false;
  static (String, String?)? pending;
  static const projectTypes = {
    'file_created',
    'stage_advanced',
    'parallel_stage_updated',
    'file_hold',
    'file_resumed',
    'file_cancelled',
    'payment_added',
    'payment_verified',
    'payment_cancelled',
    'document_uploaded',
    'rate_approval',
    'expense_added'
  };
  static const leadTypes = {
    'lead_assigned',
    'lead_created',
    'lead_won',
    'lead_lost',
    'followup_today',
    'status_changed',
    'followup_added'
  };
  static void flush() {
    final value = pending;
    if (value != null && authenticated && key.currentState != null) {
      pending = null;
      open(value.$1, value.$2);
    }
  }

  static void open(String type, String? reference) {
    if (!projectTypes.contains(type) && !leadTypes.contains(type)) return;
    final id = int.tryParse(reference ?? '');
    if (id == null || id <= 0) return;
    if (!authenticated || key.currentState == null) {
      pending = (type, reference);
      return;
    }
    key.currentState!.push(MaterialPageRoute(
        builder: (_) => projectTypes.contains(type)
            ? WorkflowFileScreen(fileId: id)
            : NotificationLeadScreen(id: id)));
  }
}

class NotificationLeadScreen extends StatefulWidget {
  final int id;
  const NotificationLeadScreen({super.key, required this.id});
  @override
  State<NotificationLeadScreen> createState() => _NotificationLeadScreenState();
}

class _NotificationLeadScreenState extends State<NotificationLeadScreen> {
  Map<String, dynamic>? lead;
  String? error;
  bool manager = false;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final user = await StorageService.getUser();
      final role = '${user?['role_name'] ?? user?['role'] ?? ''}'.toLowerCase();
      manager = role.contains('admin') || role.contains('manager');
      final r = await ApiClient().dio.get('/leads/${widget.id}');
      if (mounted)
        setState(() {
          lead = Map<String, dynamic>.from(r.data['data'] ?? r.data);
          error = null;
        });
    } catch (_) {
      if (mounted)
        setState(
            () => error = 'Lead is unavailable or you do not have access.');
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: const Text('Lead details')),
      body: lead == null
          ? Center(
              child: error != null
                  ? Column(mainAxisSize: MainAxisSize.min, children: [
                      Text(error!),
                      TextButton(onPressed: load, child: const Text('Retry'))
                    ])
                  : const CircularProgressIndicator())
          : ListView(padding: const EdgeInsets.all(20), children: [
              Text('${lead!['customer_name']}',
                  style: Theme.of(context).textTheme.headlineSmall),
              for (final k in [
                'lead_code',
                'mobile_number',
                'status',
                'assigned_to_name',
                'reason_category',
                'remark',
                'next_follow_up_date'
              ])
                if (lead![k] != null)
                  Padding(
                      padding: const EdgeInsets.only(top: 10),
                      child: Text('${k.replaceAll('_', ' ')}: ${lead![k]}')),
              if (lead!['status'] == 'Won')
                LeadProjectButton(
                    leadId: widget.id, lead: lead!, onChanged: load),
              if (manager && LeadStageRules.closed.contains(lead!['status']))
                OutlinedButton(
                    onPressed: () async {
                      final updated = await LeadStageDialog.show(
                          context, widget.id, 'Contacted',
                          allowReopen: true);
                      if (updated && mounted) load();
                    },
                    child: const Text('Reopen lead'))
            ]));
}
