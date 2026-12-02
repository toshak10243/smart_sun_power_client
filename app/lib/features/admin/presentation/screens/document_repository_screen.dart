import 'package:flutter/material.dart';
import 'package:printing/printing.dart';
import '../../../back_office/data/web_workflow_repository.dart';

class DocumentRepositoryScreen extends StatefulWidget {
  const DocumentRepositoryScreen({super.key});
  @override
  State<DocumentRepositoryScreen> createState() =>
      _DocumentRepositoryScreenState();
}

class _DocumentRepositoryScreenState extends State<DocumentRepositoryScreen> {
  final repo = WebWorkflowRepository();
  final search = TextEditingController();
  List<Map<String, dynamic>> docs = [];
  bool loading = true;
  String? error;
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    search.dispose();
    super.dispose();
  }

  Future<void> load() async {
    setState(() => loading = true);
    try {
      final d = await repo.request('/files/web/documents');
      if (!mounted) return;
      setState(() {
        docs = (d['documents'] as List)
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        error = null;
        loading = false;
      });
    } catch (e) {
      if (mounted)
        setState(() {
          error = e.toString();
          loading = false;
        });
    }
  }

  Future<void> view(Map<String, dynamic> doc) async {
    try {
      final bytes = await repo.document(int.parse('${doc['id']}'));
      if (!mounted) return;
      await Navigator.push(
          context,
          MaterialPageRoute(
              builder: (_) => Scaffold(
                  appBar: AppBar(title: Text('${doc['doc_type']}')),
                  body: '${doc['file_url']}'.toLowerCase().endsWith('.pdf')
                      ? PdfPreview(build: (_) async => bytes)
                      : Center(
                          child:
                              InteractiveViewer(child: Image.memory(bytes))))));
    } catch (e) {
      if (mounted)
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Unable to open document: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final query = search.text.toLowerCase();
    final visible = docs
        .where((d) => [
              'customer_name',
              'file_number',
              'doc_type',
              'original_filename'
            ].any((k) => '${d[k] ?? ''}'.toLowerCase().contains(query)))
        .toList();
    return Scaffold(
        backgroundColor: const Color(0xfff6f8fc),
        appBar: AppBar(title: const Text('Project Documents'), actions: [
          IconButton(onPressed: load, icon: const Icon(Icons.refresh))
        ]),
        body: loading
            ? const Center(child: CircularProgressIndicator())
            : ListView(padding: const EdgeInsets.all(16), children: [
                TextField(
                    controller: search,
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                        prefixIcon: Icon(Icons.search),
                        hintText: 'Search customer, file or document',
                        border: OutlineInputBorder())),
                if (error != null) Text(error!),
                const SizedBox(height: 12),
                Text('${visible.length} documents'),
                ...visible.map((d) => Card(
                    child: ListTile(
                        leading: const Icon(Icons.description_outlined,
                            color: Color(0xff005bac)),
                        title: Text('${d['doc_type']}'),
                        subtitle: Text(
                            '${d['customer_name']} • ${d['file_number']}\n${d['original_filename'] ?? ''}'),
                        isThreeLine: true,
                        trailing: IconButton(
                            onPressed: () => view(d),
                            icon: const Icon(Icons.visibility_outlined)))))
              ]));
  }
}
