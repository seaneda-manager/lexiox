import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'services/kiosk_service.dart';
import 'screens/pin_input_screen.dart';
import 'screens/lexiox_screen.dart';

void main() {
  // 상태바 숨기기
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);

  // 화면 방향 고정 (세로)
  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);

  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => KioskService()),
      ],
      child: MaterialApp(
        title: 'LEXiOX Kiosk',
        theme: ThemeData(
          primarySwatch: Colors.blue,
          useMaterial3: true,
        ),
        home: const KioskApp(),
        debugShowCheckedModeBanner: false,
      ),
    );
  }
}

/// Kiosk 메인 앱
class KioskApp extends StatefulWidget {
  const KioskApp({Key? key}) : super(key: key);

  @override
  State<KioskApp> createState() => _KioskAppState();
}

class _KioskAppState extends State<KioskApp> {
  late KioskService _kioskService;

  @override
  void initState() {
    super.initState();
    _kioskService = context.read<KioskService>();

    // 비활동 타이머 시작
    _kioskService.startInactivityTimer();
  }

  @override
  void dispose() {
    _kioskService.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Consumer<KioskService>(
      builder: (context, kioskService, _) {
        // 상태에 따라 화면 전환
        if (kioskService.isRegistered) {
          // 렉시옥스 화면
          return const LexiOXScreen();
        } else {
          // PIN 입력 화면
          return const PinInputScreen();
        }
      },
    );
  }
}
