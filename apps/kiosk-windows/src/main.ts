import { app, BrowserWindow, Menu } from 'electron';
import path from 'path';
import isDev from 'electron-is-dev';

let mainWindow: BrowserWindow | null = null;
let inactivityTimer: NodeJS.Timeout | null = null;
const INACTIVITY_TIMEOUT = 30 * 60 * 1000; // 30분 (기본값, 서버에서 받음)

class KioskWindow {
  private window: BrowserWindow | null = null;
  private isPasswordPromptOpen = false;

  constructor() {
    this.createWindow();
    this.setupKeyboardShortcuts();
    this.startInactivityTimer();
  }

  private createWindow(): void {
    this.window = new BrowserWindow({
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        nodeIntegration: false,
        contextIsolation: true,
        enableRemoteModule: false,
      },
      fullscreen: true, // 전체 화면
      autoHideMenuBar: true,
      frame: false, // 프레임 제거
    });

    // 렉시옥스 로드 (또는 로컬 개발 서버)
    const kioskUrl = isDev
      ? 'http://localhost:3000/'
      : `file://${path.join(__dirname, '../public/index.html')}`;

    this.window.loadURL(kioskUrl);

    if (isDev) {
      this.window.webContents.openDevTools(); // 개발 모드에서만 개발자 도구
    }

    this.window.on('closed', () => {
      this.window = null;
      this.stopInactivityTimer();
    });

    // Alt+Tab, Windows 키 등 차단
    this.disableSystemShortcuts();
  }

  /**
   * 시스템 단축키 차단 (Kiosk 모드 보안)
   */
  private disableSystemShortcuts(): void {
    if (!this.window) return;

    this.window.webContents.on('before-input-event', (event, input) => {
      // Alt+Tab 차단
      if (input.alt && input.key.toLowerCase() === 'tab') {
        event.preventDefault();
      }

      // Windows 키 차단
      if (input.key === 'Super' || input.key === 'Meta') {
        event.preventDefault();
      }

      // Alt+F4 차단 (나가기는 비밀번호만으로)
      if (input.alt && input.key === 'F4') {
        event.preventDefault();
      }

      // Ctrl+Alt+Delete 비활성화 (일부 시스템에서만 가능)
      if (input.control && input.alt && input.key.toLowerCase() === 'delete') {
        event.preventDefault();
      }

      // F11 (전체화면) 차단
      if (input.key === 'F11') {
        event.preventDefault();
      }

      // F12 (개발자 도구) 차단
      if (input.key === 'F12') {
        event.preventDefault();
      }
    });
  }

  /**
   * 비활동 타이머 시작
   */
  private startInactivityTimer(): void {
    this.resetInactivityTimer();

    if (this.window) {
      // 마우스/키보드 활동 감지
      this.window.webContents.on('before-input-event', () => {
        this.resetInactivityTimer();
      });

      this.window.on('mouse-move', () => {
        this.resetInactivityTimer();
      });
    }
  }

  /**
   * 비활동 타이머 리셋
   */
  private resetInactivityTimer(): void {
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
    }

    inactivityTimer = setTimeout(() => {
      if (!this.isPasswordPromptOpen && this.window) {
        // 자동 로그아웃 (IPC를 통해 렌더러에 알림)
        this.window.webContents.send('kiosk:auto-logout');
      }
    }, INACTIVITY_TIMEOUT);
  }

  /**
   * 비활동 타이머 정지
   */
  private stopInactivityTimer(): void {
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
  }

  /**
   * 비밀번호 프롬프트 표시
   */
  public showPasswordPrompt(): void {
    this.isPasswordPromptOpen = true;
    if (this.window) {
      this.window.webContents.send('kiosk:show-password-prompt');
    }
  }

  /**
   * 비밀번호 프롬프트 숨기기
   */
  public hidePasswordPrompt(): void {
    this.isPasswordPromptOpen = false;
  }

  /**
   * 메뉴 비활성화 (Kiosk 모드)
   */
  private disableMenu(): void {
    // 우클릭 컨텍스트 메뉴 비활성화
    if (this.window) {
      this.window.webContents.on('context-menu', (e) => {
        e.preventDefault();
      });
    }

    // 메뉴바 제거
    Menu.setApplicationMenu(null);
  }

  /**
   * 초기화 완료 후 메뉴 비활성화
   */
  public onReady(): void {
    this.disableMenu();
  }

  /**
   * 창이 활성화되면 (다른 앱에서 돌아올 때)
   */
  public onWindowFocus(): void {
    if (this.window) {
      this.window.setFullScreen(true);
      this.window.focus();
    }
  }
}

// Electron 앱 초기화
app.on('ready', () => {
  const kiosk = new KioskWindow();
  mainWindow = kiosk.window;
  kiosk.onReady();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null && !mainWindow?.isVisible()) {
    // 창 복구
  }
});

// 개발 모드에서 Ctrl+R (새로고침) 허용
app.on('web-contents-created', (event, contents) => {
  contents.on('before-input-event', (event, input) => {
    if (isDev && input.control && input.key.toLowerCase() === 'r') {
      // 개발 모드: 새로고침 허용
      return;
    }
  });
});
