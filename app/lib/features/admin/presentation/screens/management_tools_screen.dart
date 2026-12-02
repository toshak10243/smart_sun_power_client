import 'package:flutter/material.dart';
import '../../../sales/presentation/screens/back_office_tasks_screen.dart';
import 'closed_leads_screen.dart';
import 'lead_import_screen.dart';
import 'company_settings_screen.dart';

class ManagementToolsScreen extends StatelessWidget {
  final bool admin;
  const ManagementToolsScreen({super.key, this.admin = false});
  @override
  Widget build(BuildContext context) => Scaffold(
      backgroundColor: const Color(0xfff6f8fc),
      appBar: AppBar(title: const Text('Management tools')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        for (final item in <(IconData, String, String, Widget)>[
          (
            Icons.folder_open,
            'Team project tracker',
            'Live stages, files and project history',
            const BackOfficeTasksScreen()
          ),
          (
            Icons.assessment_outlined,
            'Closed leads report',
            'Lost and Not Interested leads',
            const ClosedLeadsScreen()
          ),
          (
            Icons.upload_file,
            'Import leads',
            'Preview CSV or Excel before importing',
            const LeadImportScreen()
          ),
          if (admin)
            (
              Icons.settings_outlined,
              'Company settings',
              'Company, preferences and logo',
              const CompanySettingsScreen()
            ),
        ])
          Card(
              child: ListTile(
                  leading: Icon(item.$1, color: const Color(0xff005bac)),
                  title: Text(item.$2),
                  subtitle: Text(item.$3),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => Navigator.push(
                      context, MaterialPageRoute(builder: (_) => item.$4))))
      ]));
}
