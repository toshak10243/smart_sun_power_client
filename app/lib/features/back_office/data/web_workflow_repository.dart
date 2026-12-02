import 'dart:io';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:solar_crm_mobile/core/network/api_client.dart';

class WebWorkflowRepository {
  final ApiClient _client;
  WebWorkflowRepository({ApiClient? client}) : _client = client ?? ApiClient();
  Future<Map<String, dynamic>> request(String path,
      {String method = 'GET', dynamic data}) async {
    try {
      final response = await _client.dio
          .request(path, data: data, options: Options(method: method));
      return Map<String, dynamic>.from(response.data as Map);
    } on DioException catch (error) {
      final body = error.response?.data;
      throw Exception(body is Map
          ? body['message'] ?? 'Unable to complete request.'
          : 'Connection failed. Please retry.');
    }
  }

  Future<Map<String, dynamic>> queue() => request('/files/web/queue');
  Future<Map<String, dynamic>> detail(int id) =>
      request('/files/web/$id/detail');
  Future<Map<String, dynamic>> branchDetail(int id, String branch) =>
      request('/files/web/$id/detail?branch=${Uri.encodeQueryComponent(branch)}');
  Future<Map<String, dynamic>> action(int id, Map<String, dynamic> data) =>
      request('/files/web/$id/action', method: 'POST', data: data);
  Future<Map<String, dynamic>> payment(int id, Map<String, dynamic> data) =>
      request('/files/web/$id/payments', method: 'POST', data: data);
  Future<Map<String, dynamic>> verify(int id) =>
      request('/files/web/payments/$id/verify', method: 'PATCH');
  Future<Map<String, dynamic>> cancelPayment(int id, String reason) =>
      request('/files/web/payments/$id/cancel', method: 'PATCH',
          data: {'reason': reason});
  Future<Map<String, dynamic>> expense(int id, Map<String, dynamic> data) =>
      request('/files/$id/expense', method: 'POST', data: data);
  Future<Map<String, dynamic>> clearExpense(int id) =>
      request('/files/expense/$id/toggle-clear', method: 'PATCH');
  Future<Map<String, dynamic>> delete(int id, String number, int version) =>
      request('/files/web/$id',
          method: 'DELETE',
          data: {'confirm_file_number': number, 'version': version});
  Future<Map<String, dynamic>> upload(int id, File file,
      {String? step, String docType = 'Other'}) async {
    if (await file.length() > 10 * 1024 * 1024)
      throw Exception('Maximum upload size is 10 MB.');
    return request('/files/web/$id/documents',
        method: 'POST',
        data: FormData.fromMap({
          'file': await MultipartFile.fromFile(file.path,
              filename: file.path.split(RegExp(r'[/\\]')).last),
          'doc_type': docType,
          if (step != null) 'workflow_step': step,
        }));
  }

  Future<Uint8List> document(int id) async {
    final result = await _client.dio.get<List<int>>(
        '/files/web/documents/$id/view',
        options: Options(responseType: ResponseType.bytes));
    return Uint8List.fromList(result.data!);
  }
}
