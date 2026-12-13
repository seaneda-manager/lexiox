import { createHash } from 'crypto';
import { app, BrowserView, BrowserWindow, globalShortcut, ipcMain, IpcMainInvokeEvent, Menu, powerMonitor, session } from 'electron';
import fs from 'fs';
import path from 'path';

interface Settings {
  device_name: string;
  auto_logout_minutes: number;
  password_hash: string;
  password_salt: string;
}
type Config = Settings & { token: string };

const SERVER_URL = process.env.LEXIOX_URL || 'https://www.lexiox.com';
// 개발·점검용: 잠그지 않고 일반 창으로 연다.
const WINDOWED = process.argv.includes('--windowed');
const EXIT_SHORTCUT = 'CommandOrControl+Shift+Q';

let main: BrowserWindow | null = null;
let unlock: BrowserView | null = null;
let config: Config | null = null;
let allowQuit = false;
let idleCleared = false;

const configPath = () => path.join(app.getPath('userData'), 'kiosk.json');
const page = (name: string) => path.join(__dirname, '../public', name);

function loadConfig(): Config | null {
  try {
    return JSON.parse(fs.readFileSync(configPath(), 'utf-8'));
  } catch {
    return null;
  }
}

function saveConfig(next: Config | null) {
  config = next;
  if (next) fs.writeFileSync(configPath(), JSON.stringify(next));
  else fs.rmSync(configPath(), { force: true });
  if (app.isPackaged && !WINDOWED) app.setLoginItemSettings({ openAtLogin: !!next });
}

async function api(route: string, body: object = {}, token = config?.token) {
  const res = await fetch(`${SERVER_URL}/api/kiosk/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  return { status: res.status, data: (await res.json().catch(() => ({}))) as any };
}

function isAllowed(url: string) {
  try {
    const { origin, protocol, hostname } = new URL(url);
    if (origin === new URL(SERVER_URL).origin) return true;
    return protocol === 'https:' && (hostname === 'lexiox.com' || hostname.endsWith('.lexiox.com'));
  } catch {
    return false;
  }
}

const locked = () => !!config && !WINDOWED;

// 전체 화면만으로는 Windows 키를 눌렀을 때 작업 표시줄과 다른 창이 위로 올라온다.
function applyLock() {
  if (!main) return;
  main.setKiosk(locked());
  main.setMinimizable(!locked());
  main.setAlwaysOnTop(locked(), 'screen-saver');
}

function reclaimFocus() {
  if (!main || !locked() || allowQuit) return;
  if (main.isFocused() && !main.isMinimized()) return;
  if (main.isMinimized()) main.restore();
  applyLock();
  main.moveTop();
  main.focus();
  unlock?.webContents.focus();
}

function showHome() {
  if (!main) return;
  closeUnlock();
  applyLock();
  if (config) void main.loadURL(SERVER_URL).catch(() => {});
  else void main.loadFile(page('setup.html'));
}

function createWindow() {
  main = new BrowserWindow({
    width: 1280,
    height: 800,
    kiosk: locked(),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), devTools: WINDOWED },
  });

  const contents = main.webContents;
  contents.setWindowOpenHandler(({ url }) => {
    if (isAllowed(url)) void contents.loadURL(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event, url) => {
    if (!isAllowed(url)) event.preventDefault();
  });
  contents.on('did-fail-load', (_event, code, _desc, _url, isMainFrame) => {
    if (isMainFrame && code !== -3) void main?.loadFile(page('offline.html'));
  });
  contents.on('before-input-event', (event, input) => {
    if (locked() && ((input.alt && input.key === 'F4') || input.key === 'F11' || input.key === 'F12')) {
      event.preventDefault();
    }
  });
  // 렉시옥스 화면 위에 나가기 버튼을 올린다.
  contents.on('did-finish-load', () => {
    if (!config || contents.getURL().startsWith('file:')) return;
    void contents.executeJavaScript(`
      if (!document.getElementById('kiosk-exit')) {
        const b = document.createElement('button');
        b.id = 'kiosk-exit';
        b.textContent = '키오스크 나가기';
        b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:6px 10px;border:0;border-radius:6px;background:#374151;color:#fff;font-size:12px;opacity:.6;cursor:pointer';
        b.onclick = () => window.kiosk.requestExit();
        document.body.appendChild(b);
      }
    `);
  });

  main.on('blur', () => setTimeout(reclaimFocus, 100));
  main.on('minimize', () => setTimeout(reclaimFocus, 100));
  main.on('close', (event) => {
    if (locked() && !allowQuit) event.preventDefault();
  });
  main.on('closed', () => {
    main = null;
  });
  showHome();
}

// 별도 창을 띄우면 Windows 가 작업 표시줄을 올리므로 같은 창 위에 덮는다.
function openUnlock() {
  if (!main) return;
  if (!config) return app.quit();
  if (unlock) return unlock.webContents.focus();
  unlock = new BrowserView({
    webPreferences: { preload: path.join(__dirname, 'preload.js'), devTools: WINDOWED },
  });
  main.addBrowserView(unlock);
  const [width, height] = main.getContentSize();
  unlock.setBounds({ x: 0, y: 0, width, height });
  unlock.setAutoResize({ width: true, height: true });
  void unlock.webContents.loadFile(page('unlock.html')).then(() => unlock?.webContents.focus());
}

function closeUnlock() {
  if (!main || !unlock) return;
  main.removeBrowserView(unlock);
  unlock.webContents.close();
  unlock = null;
  main.webContents.focus();
}

// PIN 입력과 암호 확인은 앱에 들어 있는 화면에서만 받는다.
const fromLocalPage = (event: IpcMainInvokeEvent) => !!event.senderFrame?.url.startsWith('file:');

ipcMain.handle('pair', async (event, pin: string) => {
  if (!fromLocalPage(event)) return { error: '허용되지 않은 요청' };
  try {
    const { status, data } = await api('register', { pin_code: pin, device_type: 'windows' }, '');
    if (status !== 201) return { error: data.error || `연결 실패 (${status})` };
    saveConfig(data as Config);
    void api('login').catch(() => {});
    showHome();
    return {};
  } catch {
    return { error: '서버에 연결할 수 없습니다. 인터넷을 확인하세요.' };
  }
});

ipcMain.handle('unlock', async (event, password: string) => {
  if (!fromLocalPage(event) || !config) return false;
  const hash = createHash('sha256').update(password + config.password_salt).digest('hex');
  if (hash !== config.password_hash) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return false;
  }
  allowQuit = true;
  await api('logout').catch(() => {});
  await session.defaultSession.clearStorageData();
  app.quit();
  return true;
});

ipcMain.handle('request-exit', () => openUnlock());
ipcMain.handle('close-unlock', () => closeUnlock());
ipcMain.handle('retry', () => showHome());

// 서버에서 암호·설정 변경을 받는다. 인터넷이 끊겨도 저장된 설정으로 잠금은 유지된다.
async function sync() {
  if (!config) return;
  try {
    const { status, data } = await api('sync');
    if (status === 200) saveConfig({ ...(data as Settings), token: config.token });
    else if (status === 401) {
      // 관리자가 기기를 삭제했거나 새로 연결한 경우: 연결 해제
      saveConfig(null);
      await session.defaultSession.clearStorageData();
      showHome();
    }
  } catch {
    // 오프라인
  }
}

// 자리를 비우면 학생 로그인을 지우고 처음 화면으로 돌아간다.
async function checkIdle() {
  if (!config) return;
  if (powerMonitor.getSystemIdleTime() < config.auto_logout_minutes * 60) {
    idleCleared = false;
  } else if (!idleCleared) {
    idleCleared = true;
    await session.defaultSession.clearStorageData();
    showHome();
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => main?.focus());
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    config = loadConfig();
    if (config) await session.defaultSession.clearStorageData();
    createWindow();
    globalShortcut.register(EXIT_SHORTCUT, openUnlock);
    if (config) {
      void sync();
      void api('login').catch(() => {});
    }
    setInterval(sync, 60_000);
    setInterval(reclaimFocus, 1_000);
    setInterval(checkIdle, 30_000);
  });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => app.quit());
}
