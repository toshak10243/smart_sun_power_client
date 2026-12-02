import 'package:flutter/material.dart';
import '../../../back_office/data/web_workflow_repository.dart';
import '../../../back_office/presentation/screens/workflow_file_screen.dart';

class SalesLeadTrackerBottomSheet extends StatefulWidget {
  final int leadId;
  final String leadName;
  const SalesLeadTrackerBottomSheet(
      {super.key, required this.leadId, required this.leadName});
  static Future<void> show(
      BuildContext context, int leadId, String leadName) async {
    await Navigator.push(
        context,
        MaterialPageRoute(
            builder: (_) => SalesLeadTrackerBottomSheet(
                leadId: leadId, leadName: leadName)));
  }

  @override
  State<SalesLeadTrackerBottomSheet> createState() =>
      _SalesLeadTrackerBottomSheetState();
}

class _SalesLeadTrackerBottomSheetState
    extends State<SalesLeadTrackerBottomSheet> {
  late Future<Map<String, dynamic>> request;
  @override
  void initState() {
    super.initState();
    request =
        WebWorkflowRepository().request('/files/web/lead/${widget.leadId}');
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<Map<String, dynamic>>(
      future: request,
      builder: (context, snapshot) {
        if (snapshot.hasData)
          return WorkflowFileScreen(
              fileId: int.parse('${snapshot.data!['file']['id']}'));
        return Scaffold(
            appBar: AppBar(title: Text(widget.leadName)),
            body: Center(
                child: snapshot.hasError
                    ? Padding(
                        padding: const EdgeInsets.all(24),
                        child:
                            Column(mainAxisSize: MainAxisSize.min, children: [
                          Text('${snapshot.error}'
                              .replaceFirst('Exception: ', '')),
                          TextButton(
                              onPressed: () => setState(() => request =
                                  WebWorkflowRepository().request(
                                      '/files/web/lead/${widget.leadId}')),
                              child: const Text('Retry'))
                        ]))
                    : const CircularProgressIndicator()));
      });
}
