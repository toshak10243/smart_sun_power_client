import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:solar_crm_mobile/core/services/app_update_service.dart';

void main() {
  testWidgets('Update popup scrolls on narrow screen with large text', (tester) async {
    tester.view.physicalSize = const Size(320, 480);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MaterialApp(home: MediaQuery(
      data: const MediaQueryData(size: Size(320, 480), textScaler: TextScaler.linear(2)),
      child: Scaffold(body: AppUpdateDialog(data: {
        'latest_version': '1.0.2', 'latest_build_number': 3,
        'release_notes': List.filled(8, 'Detailed project and lead notification updates'),
      })),
    )));
    expect(tester.takeException(), isNull);
    await tester.scrollUntilVisible(find.text('Download update'), 200);
    expect(find.text('Download update'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
