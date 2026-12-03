import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:solar_crm_mobile/shared_widgets/won_stage_dialog.dart';

void main() {
  testWidgets('Won intake starts blank and lets user select inverter phase', (tester) async {
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: WonStageDialog(
      lead: const {'id': 1, 'customer_name': 'Test', 'mobile_number': '9999999999', 'required_kw': 3, 'deal_amount': 200000},
      onSuccess: () {},
    ))));
    for (final field in tester.widgetList<TextField>(find.byType(TextField))) {
      expect(field.controller?.text ?? '', isEmpty);
    }
    final billName = find.widgetWithText(TextField, 'Customer Name (As per Electricity Bill) *');
    expect(billName, findsOneWidget);
    await tester.enterText(billName, 'Electricity Bill Holder');
    expect(find.text('Electricity Bill Holder'), findsOneWidget);
    expect(find.text('Test • 9999999999'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Select inverter phase'), 300,
        scrollable: find.byType(Scrollable).first);
    await tester.tap(find.byKey(const ValueKey('won-inverter-phase')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('3 Phase').last);
    await tester.pumpAndSettle();
    expect(find.text('3 Phase'), findsWidgets);
    expect(tester.takeException(), isNull);
  });
}
