import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import '../network/api_client.dart';

class AppUpdateService {
  static bool _checked = false;

  static Future<void> check(BuildContext context) async {
    if (_checked) return;
    _checked = true;
    try {
      final package = await PackageInfo.fromPlatform();
      final response = await ApiClient().dio.get('/settings/app-update',
          queryParameters: {
            'version': package.version,
            'build_number': package.buildNumber
          });
      final data = Map<String, dynamic>.from(response.data);
      if (!context.mounted || data['has_update'] != true) return;
      await showDialog<void>(
        context: context,
        barrierDismissible: data['force_update'] != true,
        builder: (_) => AppUpdateDialog(data: data),
      );
    } catch (error) {
      debugPrint('App update check unavailable: $error');
    }
  }
}

class AppUpdateDialog extends StatefulWidget {
  final Map<String, dynamic> data;
  const AppUpdateDialog({super.key, required this.data});
  @override
  State<AppUpdateDialog> createState() => _AppUpdateDialogState();
}

class _AppUpdateDialogState extends State<AppUpdateDialog> {
  String? error;
  bool opening = false;
  Future<void> download() async {
    setState(() {
      opening = true;
      error = null;
    });
    try {
      final uri = Uri.tryParse('${widget.data['download_url'] ?? ''}');
      if (uri == null ||
          uri.scheme != 'https' ||
          !await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        throw Exception('Unable to open download');
      }
    } catch (_) {
      if (mounted)
        setState(() => error = 'Download could not open. Please try again.');
    } finally {
      if (mounted) setState(() => opening = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final mandatory = widget.data['force_update'] == true;
    final notes = widget.data['release_notes'] is List
        ? (widget.data['release_notes'] as List).map((e) => '$e').toList()
        : <String>[];
    return PopScope(
      canPop: !mandatory,
      child: Dialog(
        insetPadding: const EdgeInsets.all(20),
        child: ConstrainedBox(
          constraints: BoxConstraints(
              maxWidth: 440, maxHeight: MediaQuery.sizeOf(context).height * .8),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Icon(Icons.system_update_rounded,
                      size: 48, color: Color(0xFF0B5CAD)),
                  const SizedBox(height: 16),
                  Text('New update available',
                      style: Theme.of(context).textTheme.titleLarge,
                      textAlign: TextAlign.center),
                  const SizedBox(height: 8),
                  Text(
                      'Version ${widget.data['latest_version']} • Build ${widget.data['latest_build_number']}',
                      textAlign: TextAlign.center),
                  const SizedBox(height: 20),
                  for (final note in notes)
                    Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Text('• $note')),
                  if (error != null)
                    Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Text(error!,
                            style: const TextStyle(color: Colors.red))),
                  FilledButton(
                      onPressed: opening ? null : download,
                      child: Text(
                          opening ? 'Opening download…' : 'Download update')),
                  if (!mandatory)
                    TextButton(
                        onPressed: () => Navigator.pop(context),
                        child: const Text('Later')),
                ]),
          ),
        ),
      ),
    );
  }
}
