import 'package:flutter/material.dart';
import '../features/sales/data/repositories/back_office_repository.dart';
import '../features/back_office/presentation/screens/workflow_file_screen.dart';
import 'won_stage_dialog.dart';

class LeadProjectButton extends StatefulWidget {
  final int leadId;
  final dynamic lead;
  final VoidCallback onChanged;
  const LeadProjectButton(
      {super.key,
      required this.leadId,
      required this.lead,
      required this.onChanged});
  @override
  State<LeadProjectButton> createState() => _LeadProjectButtonState();
}

class _LeadProjectButtonState extends State<LeadProjectButton> {
  bool busy = false;
  Future<void> open() async {
    setState(() => busy = true);
    try {
      final file = await BackOfficeRepository().existingProject(widget.leadId);
      if (!mounted) return;
      if (file == null) {
        await WonStageDialog.show(context, widget.lead, widget.onChanged);
      } else {
        await Navigator.push(
            context,
            MaterialPageRoute(
                builder: (_) =>
                    WorkflowFileScreen(fileId: int.parse('${file['id']}'))));
        widget.onChanged();
      }
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('$e'.replaceFirst('Exception: ', ''))));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: OutlinedButton.icon(
          onPressed: busy ? null : open,
          icon: const Icon(Icons.folder_open_outlined),
          label: Text(busy ? 'Opening project…' : 'Project File / Payments')));
}
