import 'dart:io';
import 'package:dio/dio.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/utils/storage_service.dart';

class CompanySettingsScreen extends StatefulWidget {
  final ApiClient? apiClient;
  const CompanySettingsScreen({super.key, this.apiClient});
  @override
  State<CompanySettingsScreen> createState() => _CompanySettingsScreenState();
}

class _CompanySettingsScreenState extends State<CompanySettingsScreen> {
  late final api = widget.apiClient ?? ApiClient();
  final controllers = <String, TextEditingController>{};
  Map<String, dynamic> settings = {};
  bool loading = true, busy = false, authorized = false;
  String? error;
  static const groups = <String, Map<String, String>>{
    'Company': {
      'company_name': 'Company name',
      'company_email': 'Company email',
      'company_phone': 'Company phone',
      'website': 'Website',
      'gst_number': 'GST number',
      'pan_number': 'PAN number',
      'address': 'Address',
      'city': 'City',
      'state': 'State',
      'country': 'Country',
      'pincode': 'Pincode'
    },
    'Preferences': {
      'currency': 'Currency',
      'timezone': 'Timezone',
      'date_format': 'Date format'
    },
    'Email': {
      'smtp_host': 'SMTP host',
      'smtp_port': 'SMTP port',
      'smtp_username': 'SMTP username',
      'smtp_password': 'SMTP password',
      'smtp_encryption': 'SMTP encryption'
    },
    'Security': {
      'session_timeout': 'Session timeout (minutes)',
      'password_expiry_days': 'Password expiry (days)',
      'otp_length': 'OTP length'
    },
    'Backups': {
      'backup_frequency': 'Backup frequency',
      'backup_retention_days': 'Backup retention (days)'
    },
  };
  static const switches = {
    'enable_2fa': 'Enable two-factor authentication',
    'strong_password': 'Require strong passwords',
    'email_notifications': 'Email notifications',
    'lead_notifications': 'Lead notifications',
    'weekly_reports': 'Weekly reports',
    'system_notifications': 'System notifications'
  };
  static const numeric = [
    'smtp_port',
    'session_timeout',
    'password_expiry_days',
    'otp_length',
    'backup_retention_days'
  ];
  static const choices = <String, List<String>>{
    'currency': ['INR', 'USD', 'EUR'],
    'timezone': ['Asia/Kolkata', 'UTC', 'America/New_York'],
    'date_format': ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'],
    'smtp_encryption': ['TLS', 'SSL', 'NONE'],
    'backup_frequency': ['Daily', 'Weekly', 'Monthly']
  };
  Widget settingField(String key, String label) {
    final options = choices[key];
    if (options != null) {
      final value = controllers[key]!.text;
      final allowed = {...options, if (value.isNotEmpty) value};
      return DropdownButtonFormField<String>(
          key: ValueKey('$key$value'),
          initialValue: value.isEmpty ? options.first : value,
          isExpanded: true,
          decoration: InputDecoration(
              labelText: label, border: const OutlineInputBorder()),
          items: allowed
              .map((s) => DropdownMenuItem(value: s, child: Text(s)))
              .toList(),
          onChanged:
              busy ? null : (v) => setState(() => controllers[key]!.text = v!));
    }
    return TextField(
        controller: controllers[key],
        enabled: !busy,
        obscureText: key == 'smtp_password',
        keyboardType:
            numeric.contains(key) ? TextInputType.number : TextInputType.text,
        decoration: InputDecoration(
            labelText: label, border: const OutlineInputBorder()));
  }

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    for (final c in controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> load() async {
    if (mounted)
      setState(() {
        loading = true;
        error = null;
      });
    try {
      final user = await StorageService.getUser();
      if (!mounted) return;
      final role = '${user?['role_name'] ?? user?['role'] ?? ''}'.toLowerCase();
      authorized = role.contains('admin') || '${user?['role_id']}' == '1';
      if (!authorized)
        throw Exception('Company settings are available only to Admin.');
      final r = await api.dio.get('/settings');
      if (!mounted) return;
      settings = Map<String, dynamic>.from(r.data['data']);
      for (final group in groups.values) {
        for (final key in group.keys) {
          controllers.putIfAbsent(key, () => TextEditingController()).text =
              '${settings[key] ?? ''}';
        }
      }
      for (final entry in choices.entries) {
        if (controllers[entry.key]!.text.isEmpty)
          controllers[entry.key]!.text = entry.value.first;
      }
    } catch (e) {
      error = '$e';
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> save() async {
    final values = {
      ...settings,
      for (final entry in controllers.entries)
        entry.key: entry.value.text.trim()
    };
    for (final key in numeric) {
      final text = '${values[key]}';
      if (text.isNotEmpty) {
        final n = int.tryParse(text);
        if (n == null || n <= 0) {
          setState(() => error =
              'Enter a positive number for ${key.replaceAll('_', ' ')}.');
          return;
        }
        values[key] = n;
      }
    }
    if ('${values['company_name']}'.isEmpty) {
      setState(() => error = 'Company name is required.');
      return;
    }
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await api.dio.put('/settings', data: values);
      settings = values;
      if (mounted)
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('Settings saved.')));
    } catch (_) {
      if (mounted)
        setState(() =>
            error = 'Settings could not be saved. Your edits are still here.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> logo() async {
    try {
      final selected = await FilePicker.pickFiles(
          type: FileType.custom,
          allowedExtensions: ['jpg', 'jpeg', 'png', 'webp']);
      final path = selected?.files.single.path;
      if (path == null) return;
      final file = File(path);
      if (await file.length() > 2 * 1024 * 1024) {
        if (mounted) setState(() => error = 'Maximum logo size is 2 MB.');
        return;
      }
      if (!mounted) return;
      setState(() => busy = true);
      await api.dio.put('/settings/logo',
          data: FormData.fromMap({
            'company_logo': await MultipartFile.fromFile(path,
                filename: path.split(RegExp(r'[/\\]')).last)
          }));
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Company logo updated.')));
    } catch (_) {
      if (mounted) setState(() => error = 'Logo upload failed. Please retry.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
      canPop: !busy,
      child: Scaffold(
          appBar: AppBar(title: const Text('Company settings')),
          body: loading
              ? const Center(child: CircularProgressIndicator())
              : !authorized
                  ? Center(child: Text(error ?? 'Admin only'))
                  : settings.isEmpty
                      ? Center(
                          child:
                              Column(mainAxisSize: MainAxisSize.min, children: [
                          Text(error ?? 'Unable to load settings.'),
                          TextButton(
                              onPressed: load, child: const Text('Retry'))
                        ]))
                      : ListView(padding: const EdgeInsets.all(16), children: [
                          if (error != null)
                            Text(error!,
                                style: const TextStyle(color: Colors.red)),
                          if (busy) const LinearProgressIndicator(),
                          OutlinedButton.icon(
                              onPressed: busy ? null : logo,
                              icon: const Icon(Icons.image_outlined),
                              label: const Text('Upload company logo')),
                          for (final group in groups.entries)
                            Card(
                                child: ExpansionTile(
                                    initiallyExpanded: group.key == 'Company',
                                    title: Text(group.key),
                                    children: [
                                  for (final entry in group.value.entries)
                                    Padding(
                                        padding: const EdgeInsets.fromLTRB(
                                            16, 0, 16, 12),
                                        child: settingField(
                                            entry.key, entry.value))
                                ])),
                          for (final entry in switches.entries)
                            SwitchListTile(
                                title: Text(entry.value),
                                value: settings[entry.key] == true ||
                                    settings[entry.key] == 1,
                                onChanged: busy
                                    ? null
                                    : (v) => setState(
                                        () => settings[entry.key] = v)),
                          const SizedBox(height: 12),
                          FilledButton(
                              onPressed: busy ? null : save,
                              child: const Text('Save settings'))
                        ])));
}
