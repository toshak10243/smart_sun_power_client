import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:solar_crm_mobile/core/network/api_client.dart';
import 'package:solar_crm_mobile/core/utils/storage_service.dart';
import 'package:solar_crm_mobile/core/navigation/notification_navigation.dart';
import 'package:solar_crm_mobile/shared_widgets/lead_stage_dialog.dart';
import 'package:solar_crm_mobile/features/admin/presentation/screens/management_tools_screen.dart';
import 'package:solar_crm_mobile/features/admin/presentation/screens/closed_leads_screen.dart';
import 'package:solar_crm_mobile/features/admin/presentation/screens/company_settings_screen.dart';
import 'package:solar_crm_mobile/features/admin/presentation/screens/lead_import_screen.dart';

class Adapter implements HttpClientAdapter {
  final int status;
  final dynamic body;
  final List<RequestOptions> requests = [];
  Adapter({this.status = 200, this.body});
  @override
  Future<ResponseBody> fetch(RequestOptions options,
      Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    requests.add(options);
    if (options.method == 'GET' && status == 200)
      return ResponseBody.fromString(
          jsonEncode(body ??
              {
                'data': {'id': 1, 'status': 'New Lead', 'customer_name': 'Test'}
              }),
          200,
          headers: {
            Headers.contentTypeHeader: ['application/json']
          });
    return ResponseBody.fromString(
        body is String ? body : jsonEncode(body ?? {'success': true}), status,
        headers: {
          Headers.contentTypeHeader: [
            body is String ? 'text/html' : 'application/json'
          ]
        });
  }

  @override
  void close({bool force = false}) {}
}

ApiClient mockClient(Adapter adapter) {
  final client = ApiClient();
  client.dio.interceptors.clear();
  client.dio.options.baseUrl = 'https://example.invalid';
  client.dio.httpClientAdapter = adapter;
  return client;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  testWidgets(
      'collecting edit-stage details preserves notes without mutating the server',
      (tester) async {
    final adapter = Adapter();
    Map<String, dynamic>? collected;
    await tester.pumpWidget(MaterialApp(
        home: Builder(
            builder: (context) => Scaffold(
                body: FilledButton(
                    onPressed: () async {
                      collected = await Navigator.push<Map<String, dynamic>>(
                          context,
                          MaterialPageRoute(
                              builder: (_) => LeadStageDialog(
                                  leadId: 1,
                                  status: 'Lost',
                                  allowReopen: true,
                                  collectOnly: true,
                                  initialFields: const {
                                    'remark': 'Notes entered in the lead form'
                                  },
                                  apiClient: mockClient(adapter))));
                    },
                    child: const Text('Open'))))));
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    expect(find.text('Notes entered in the lead form'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Save Lost'));
    await tester.pumpAndSettle();
    expect(collected?['remark'], 'Notes entered in the lead form');
    expect(adapter.requests.where((r) => r.method != 'GET'), isEmpty);
    expect(tester.takeException(), isNull);
  });
  testWidgets('management tools and import fit a narrow phone', (tester) async {
    tester.view.physicalSize = const Size(360, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(
        const MaterialApp(home: ManagementToolsScreen(admin: true)));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Closed leads report'), findsOneWidget);
    await tester.pumpWidget(const MaterialApp(home: LeadImportScreen()));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Choose CSV / Excel'), findsOneWidget);
  });
  testWidgets('closed report loads data and displays error without crashing',
      (tester) async {
    final api = mockClient(Adapter(body: {
      'data': [
        {
          'customer_name': 'Closed customer',
          'status': 'Lost',
          'mobile_number': '9876543210',
          'assigned_to_name': 'Ashok'
        }
      ]
    }));
    await tester
        .pumpWidget(MaterialApp(home: ClosedLeadsScreen(apiClient: api)));
    await tester.pumpAndSettle();
    expect(find.text('Closed customer'), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(MaterialApp(
        home: ClosedLeadsScreen(
            key: const ValueKey('failed'),
            apiClient: mockClient(
                Adapter(status: 503, body: {'message': 'Unavailable'})))));
    await tester.pumpAndSettle();
    expect(find.textContaining('Unable to load closed leads'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  testWidgets(
      'Admin settings preserve server data while rendering editable fields',
      (tester) async {
    FlutterSecureStorage.setMockInitialValues({
      'user_data': jsonEncode({'role_name': 'Super Admin'})
    });
    await tester.pumpWidget(MaterialApp(
        home: CompanySettingsScreen(
            apiClient: mockClient(Adapter(body: {
      'data': {
        'company_name': 'Smart Sun Power',
        'currency': 'INR',
        'enable_2fa': 0
      }
    })))));
    await tester.pumpAndSettle();
    expect(find.text('Smart Sun Power'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  test('HTML server errors are normalized for older screens', () async {
    FlutterSecureStorage.setMockInitialValues({});
    final client = ApiClient();
    final adapter = Adapter(status: 502, body: '<html>Bad gateway</html>');
    client.dio.httpClientAdapter = adapter;
    try {
      await client.dio.get('/leads');
      fail('Expected network failure');
    } on DioException catch (e) {
      expect(e.response!.data, isA<Map>());
      expect(e.response!.data['message'], contains('502'));
      expect(adapter.requests.length, 1);
    }
  });
  test('expired authenticated request notifies session boundary', () async {
    FlutterSecureStorage.setMockInitialValues({'jwt_token': 'test'});
    var expired = 0;
    ApiClient.onUnauthorized = () => expired++;
    addTearDown(() => ApiClient.onUnauthorized = null);
    final client = ApiClient();
    client.dio.httpClientAdapter =
        Adapter(status: 401, body: {'message': 'Expired'});
    try {
      await client.dio.get('/leads');
    } on DioException catch (_) {}
    expect(expired, 1);
  });
  test('unknown notification types cannot open an arbitrary lead', () {
    NotificationNavigation.pending = null;
    NotificationNavigation.authenticated = false;
    NotificationNavigation.open('bulk_import', '45');
    expect(NotificationNavigation.pending, isNull);
    NotificationNavigation.open('payment_verified', '12');
    expect(NotificationNavigation.pending, ('payment_verified', '12'));
    NotificationNavigation.pending = null;
  });
  test('a stale rejected token does not clear a newer login', () async {
    FlutterSecureStorage.setMockInitialValues({'jwt_token': 'old'});
    var expired = 0;
    ApiClient.onUnauthorized = () => expired++;
    addTearDown(() => ApiClient.onUnauthorized = null);
    final client = ApiClient();
    client.dio.httpClientAdapter =
        Adapter(status: 401, body: {'message': 'Expired'});
    client.dio.interceptors
        .add(InterceptorsWrapper(onRequest: (options, handler) async {
      await StorageService.saveToken('new');
      handler.next(options);
    }));
    try {
      await client.dio.get('/leads');
    } on DioException catch (_) {}
    expect(expired, 0);
    expect(await StorageService.getToken(), 'new');
  });
  test(
      'editing details retains current server stage until explicit status action',
      () async {
    final adapter = Adapter();
    final result = await LeadStageRules.saveEdit(
        1,
        {'customer_name': 'Changed', 'status': 'Lost'},
        {'status': 'Lost', 'remark': 'Customer selected competitor'},
        client: mockClient(adapter));
    expect(result['success'], isTrue);
    expect(adapter.requests.map((r) => r.method), ['GET', 'PUT', 'PATCH']);
    expect(adapter.requests[1].data['status'], 'New Lead');
    expect(adapter.requests[2].data['status'], 'Lost');
  });
  for (final status in [
    'No Response',
    'Site Visit Scheduled',
    'Site Visit Completed',
    'Quotation Sent',
    'Contacted',
    'Not Interested'
  ]) {
    testWidgets('$status form fits a phone and guards incomplete submission',
        (tester) async {
      tester.view.physicalSize = const Size(360, 800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final adapter = Adapter();
      await tester.pumpWidget(MaterialApp(
          home: Scaffold(
              body: LeadStageDialog(
                  leadId: 1, status: status, apiClient: mockClient(adapter)))));
      await tester.pumpAndSettle();
      final save = find.widgetWithText(FilledButton, 'Save $status');
      await tester.ensureVisible(save);
      await tester.tap(save);
      await tester.pumpAndSettle();
      expect(adapter.requests.where((r) => r.method == 'PATCH'), isEmpty);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    });
  }
  testWidgets('failed stage submission retains notes for retry',
      (tester) async {
    final adapter = Adapter(status: 500, body: {'message': 'Retry'});
    final api =
        mockClient(adapter); // Replace initial load response separately.
    api.dio.interceptors.add(InterceptorsWrapper(onRequest: (options, handler) {
      if (options.method == 'GET') {
        handler.resolve(Response(requestOptions: options, data: {
          'data': {'id': 1, 'status': 'New Lead'}
        }));
      } else {
        handler.next(options);
      }
    }));
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: LeadStageDialog(leadId: 1, status: 'Lost', apiClient: api))));
    await tester.pumpAndSettle();
    await tester.enterText(
        find.byType(TextField), 'Customer selected another vendor');
    await tester.tap(find.widgetWithText(FilledButton, 'Save Lost'));
    await tester.pumpAndSettle();
    expect(find.text('Customer selected another vendor'), findsOneWidget);
    expect(find.textContaining('Unable to save'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
