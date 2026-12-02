import 'package:flutter/material.dart';
import '../../../sales/presentation/screens/back_office_tasks_screen.dart';

/// Both staff entry points use the same server-authoritative workspace.
class DepartmentDashboardScreen extends StatelessWidget {
  final VoidCallback onOpenOperations;
  final String deskKey;
  const DepartmentDashboardScreen(
      {super.key, required this.onOpenOperations, required this.deskKey});
  @override
  Widget build(BuildContext context) =>
      BackOfficeTasksScreen(initialDesk: deskKey, isStandalone: false);
}
