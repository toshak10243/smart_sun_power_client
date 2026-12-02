import 'package:flutter/material.dart';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:solar_crm_mobile/features/back_office/data/web_workflow_repository.dart';
import 'package:solar_crm_mobile/features/sales/presentation/screens/back_office_tasks_screen.dart';
import 'package:solar_crm_mobile/features/back_office/presentation/screens/workflow_file_screen.dart';

class DetailRepository extends WebWorkflowRepository {
  Map<String, dynamic>? submitted;
  @override
  Future<Map<String, dynamic>> detail(int id) async => {
        'portal_only': true,
        'file': {
          'id': id,
          'version': 7,
          'file_number': 'SSP-7',
          'customer_name': 'Portal client',
          'file_status': 'Active',
          'can_act': true,
          'can_cancel': false,
          'can_add_payment': false
        },
        'current': {
          'key': 'installation_details',
          'name': 'Online installation',
          'role': 'Portal Entry'
        },
        'steps': [],
        'documents': [],
        'events': [],
        'timeline': [],
        'payments': [],
        'expenses': []
      };
  @override
  Future<Map<String, dynamic>> action(int id, Map<String, dynamic> data) async {
    submitted = data;
    return {'success': true};
  }
}

class QueueRepository extends WebWorkflowRepository {
  final String role;
  QueueRepository(this.role);
  @override
  Future<Map<String, dynamic>> queue() async => {
        'role': role,
        'is_admin': role == 'Super Admin',
        'desk_users': [],
        'files': [
          {
            'id': 1,
            'file_number': 'SSP-1',
            'customer_name': 'Completed client',
            'phone_number': '9999999999',
            'file_status': 'Completed',
            'workflow_step': 'installation',
            'stage_name': 'Installation completed',
            'installation_work_done': 1,
            'can_act': false
          }
        ]
      };
}

void main() {
  testWidgets(
      'Portal action sends exact server version without upload or payment controls',
      (tester) async {
    final repository = DetailRepository();
    await tester.pumpWidget(MaterialApp(
        home: WorkflowFileScreen(fileId: 7, repository: repository)));
    await tester.pumpAndSettle();
    expect(find.text('Payments & expenses'), findsNothing);
    expect(find.textContaining('Upload'), findsNothing);
    expect(find.text('Cancel file'), findsNothing);
    await tester.tap(find.text('Proceed'));
    await tester.pumpAndSettle();
    expect(repository.submitted?['action'], 'Proceed');
    expect(repository.submitted?['version'], 7);
    expect(tester.takeException(), isNull);
  });
  for (final role in [
    'Super Admin',
    'Installation Lead',
    'Back Office Online',
    'Back Office Field',
    'Loan Officer',
    'Accounts',
    'Portal Entry'
  ]) {
    testWidgets('$role workspace fits a narrow phone at large text size',
        (tester) async {
      tester.view.physicalSize = const Size(360, 800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final captureKey = GlobalKey();
      await tester.pumpWidget(RepaintBoundary(
          key: captureKey,
          child: MaterialApp(
              home: MediaQuery(
                  data:
                      const MediaQueryData(textScaler: TextScaler.linear(1.25)),
                  child: BackOfficeTasksScreen(
                      repository: QueueRepository(role))))));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.textContaining(role), findsOneWidget);
      if (role == 'Installation Lead') {
        await tester.runAsync(() async {
          final boundary = captureKey.currentContext!.findRenderObject()
              as RenderRepaintBoundary;
          final image = await boundary.toImage();
          final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
          final output = File('build/back-office-mobile-preview.png');
          await output.parent.create(recursive: true);
          await output.writeAsBytes(bytes!.buffer.asUint8List());
          image.dispose();
        });
      }
      await tester.pumpWidget(const SizedBox.shrink());
    });
  }
  testWidgets('Admin All Files displays a completed client', (tester) async {
    await tester.pumpWidget(MaterialApp(
        home:
            BackOfficeTasksScreen(repository: QueueRepository('Super Admin'))));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Completed client'), 400,
        scrollable: find.byType(Scrollable).first);
    expect(find.text('Completed client'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
