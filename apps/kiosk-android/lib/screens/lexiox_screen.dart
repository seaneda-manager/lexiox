import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../services/kiosk_service.dart';

class LexiOXScreen extends StatefulWidget {
  const LexiOXScreen({Key? key}) : super(key: key);

  @override
  State<LexiOXScreen> createState() => _LexiOXScreenState();
}

class _LexiOXScreenState extends State<LexiOXScreen> {
  late WebViewController _webViewController;
  bool _showPasswordPrompt = false;

  @override
  void initState() {
    super.initState();
    _initializeWebView();
    _login();
  }

  void _initializeWebView() {
    _webViewController = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..loadRequest(Uri.parse('http://10.0.2.2:3000/'));
  }

  Future<void> _login() async {
    final kioskService = context.read<KioskService>();
    await kioskService.login(null);
  }

  void _showExitDialog() {
    setState(() => _showPasswordPrompt = true);

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => _PasswordDialog(
        onSubmit: (password) async {
          final kioskService = context.read<KioskService>();
          final isValid = kioskService.verifyPassword(password);

          if (isValid) {
            await kioskService.logout('password');
            kioskService.reset();
            if (mounted) {
              Navigator.pop(context);
            }
          } else {
            if (mounted) {
              Navigator.pop(context);
              _showErrorSnackBar('비밀번호가 틀렸습니다');
              _showExitDialog(); // 다시 표시
            }
          }
        },
        onCancel: () {
          setState(() => _showPasswordPrompt = false);
          Navigator.pop(context);
        },
      ),
    );
  }

  void _showErrorSnackBar(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Colors.red,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Stack(
        children: [
          // WebView (렉시옥스)
          WebViewWidget(controller: _webViewController),

          // 나가기 버튼 (우측 하단)
          Positioned(
            bottom: 16,
            right: 16,
            child: FloatingActionButton.extended(
              onPressed: _showExitDialog,
              backgroundColor: Colors.red.shade600,
              icon: const Icon(Icons.exit_to_app),
              label: const Text('나가기'),
            ),
          ),
        ],
      ),
    );
  }
}

/// 비밀번호 입력 대화상자
class _PasswordDialog extends StatefulWidget {
  final Function(String) onSubmit;
  final VoidCallback onCancel;

  const _PasswordDialog({
    required this.onSubmit,
    required this.onCancel,
  });

  @override
  State<_PasswordDialog> createState() => _PasswordDialogState();
}

class _PasswordDialogState extends State<_PasswordDialog> {
  late TextEditingController _passwordController;
  bool _obscureText = true;

  @override
  void initState() {
    super.initState();
    _passwordController = TextEditingController();
  }

  @override
  void dispose() {
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('비밀번호 입력'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: 8),
          const Text(
            '이 기기에서 나가려면 비밀번호를 입력해주세요.',
            style: TextStyle(fontSize: 12, color: Colors.grey),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _passwordController,
            obscureText: _obscureText,
            decoration: InputDecoration(
              hintText: '비밀번호',
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(8),
              ),
              suffixIcon: IconButton(
                icon: Icon(
                  _obscureText ? Icons.visibility_off : Icons.visibility,
                ),
                onPressed: () {
                  setState(() => _obscureText = !_obscureText);
                },
              ),
            ),
            onSubmitted: (_) {
              widget.onSubmit(_passwordController.text);
            },
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: widget.onCancel,
          child: const Text('취소'),
        ),
        ElevatedButton(
          onPressed: () {
            widget.onSubmit(_passwordController.text);
          },
          child: const Text('확인'),
        ),
      ],
    );
  }
}
