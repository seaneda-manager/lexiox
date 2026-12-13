import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'dart:async';
import 'dart:convert';
import 'package:crypto/crypto.dart';

class KioskService extends ChangeNotifier {
  static const String _serverUrl = 'http://10.0.2.2:3000'; // Android 에뮬레이터
  static const String _deviceId = 'ANDROID-TABLET-001';
  static const String _deviceType = 'android';

  bool isRegistered = false;
  String? deviceId;
  String? passwordHash;
  String? passwordSalt;
  int autoLogoutMinutes = 30;
  String passwordMode = 'universal';

  Timer? _syncTimer;
  Timer? _inactivityTimer;
  int _inactivitySeconds = 0;

  String get displayDeviceId => deviceId ?? _deviceId;

  /// PIN 등록
  Future<bool> register(String pinCode) async {
    try {
      final response = await http.post(
        Uri.parse('$_serverUrl/api/kiosk/register'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'device_id_unique': _deviceId,
          'device_type': _deviceType,
          'pin_code': pinCode,
        }),
      );

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = jsonDecode(response.body);
        deviceId = data['device_id'] ?? _deviceId;

        // 초기 동기화
        await sync();

        isRegistered = true;
        notifyListeners();
        return true;
      }
      return false;
    } catch (e) {
      debugPrint('Register failed: $e');
      return false;
    }
  }

  /// 비밀번호 & 설정 동기화
  Future<bool> sync() async {
    try {
      final response = await http.post(
        Uri.parse('$_serverUrl/api/kiosk/sync'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'device_id_unique': _deviceId,
          'device_type': _deviceType,
        }),
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        passwordHash = data['password_hash'];
        passwordSalt = data['password_salt'];
        autoLogoutMinutes = data['auto_logout_minutes'] ?? 30;
        passwordMode = data['password_mode'] ?? 'universal';

        debugPrint('[Sync] 비밀번호 동기화 완료');
        return true;
      }
      return false;
    } catch (e) {
      debugPrint('Sync failed: $e');
      return false;
    }
  }

  /// 자동 동기화 시작 (60초)
  void startAutoSync() {
    _syncTimer?.cancel();

    _syncTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      sync();
    });
  }

  /// 로그인
  Future<bool> login(String? studentId) async {
    try {
      final response = await http.post(
        Uri.parse('$_serverUrl/api/kiosk/login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'device_id_unique': _deviceId,
          'device_type': _deviceType,
          'student_id': studentId,
        }),
      );

      if (response.statusCode == 200) {
        debugPrint('[Login] 세션 시작');
        startInactivityTimer();
        return true;
      }
      return false;
    } catch (e) {
      debugPrint('Login failed: $e');
      return false;
    }
  }

  /// 로그아웃
  Future<bool> logout(String exitMethod) async {
    try {
      final response = await http.post(
        Uri.parse('$_serverUrl/api/kiosk/logout'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'device_id_unique': _deviceId,
          'device_type': _deviceType,
          'exit_method': exitMethod,
          'session_duration_seconds': _inactivitySeconds,
        }),
      );

      return response.statusCode == 200;
    } catch (e) {
      debugPrint('Logout failed: $e');
      return false;
    }
  }

  /// 비밀번호 검증
  bool verifyPassword(String input) {
    if (passwordHash == null || passwordSalt == null) {
      return false;
    }

    final inputHash = sha256.convert(utf8.encode(input + (passwordSalt ?? ''))).toString();
    return inputHash == passwordHash;
  }

  /// 비활동 타이머 시작
  void startInactivityTimer() {
    _inactivityTimer?.cancel();
    _inactivitySeconds = 0;

    _inactivityTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      _inactivitySeconds++;

      // 자동 로그아웃 시간 도달
      if (_inactivitySeconds >= (autoLogoutMinutes * 60)) {
        logout('timeout');
        reset();
      }
    });
  }

  /// 비활동 타이머 리셋
  void resetInactivityTimer() {
    _inactivitySeconds = 0;
  }

  /// 초기화
  void reset() {
    isRegistered = false;
    _inactivityTimer?.cancel();
    _inactivitySeconds = 0;
    notifyListeners();
  }

  /// 정리
  @override
  void dispose() {
    _syncTimer?.cancel();
    _inactivityTimer?.cancel();
    super.dispose();
  }
}
