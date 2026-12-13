/**
 * Renderer 프로세스
 * UI 로직 및 사용자 상호작용
 */

declare global {
  interface Window {
    kioskAPI: any;
  }
}

class KioskRenderer {
  private syncIntervalId: NodeJS.Timeout | null = null;
  private syncData: any = null;
  private sessionStartTime: number = 0;

  constructor() {
    this.init();
  }

  /**
   * 초기화
   */
  private async init(): Promise<void> {
    console.log('Kiosk Renderer 초기화...');

    // IPC 리스너 등록
    this.setupIPCListeners();

    // 초기 동기화
    await this.sync();

    // 60초마다 자동 동기화
    this.startAutoSync();

    // 렉시옥스 로드 대기
    this.waitForLexiOX();
  }

  /**
   * IPC 리스너 설정
   */
  private setupIPCListeners(): void {
    if (!window.kioskAPI) {
      console.error('kioskAPI 로드 실패');
      return;
    }

    // 자동 로그아웃
    window.kioskAPI.onAutoLogout(() => {
      console.log('자동 로그아웃 (무활동)');
      this.logout('timeout');
    });

    // 비밀번호 프롬프트 표시
    window.kioskAPI.onShowPasswordPrompt(() => {
      this.showPasswordPrompt();
    });

    // 비밀번호 프롬프트 숨기기
    window.kioskAPI.onHidePasswordPrompt(() => {
      this.hidePasswordPrompt();
    });
  }

  /**
   * 비밀번호 동기화
   */
  private async sync(): Promise<void> {
    try {
      this.syncData = await window.kioskAPI.sync();
      if (this.syncData) {
        console.log('비밀번호 동기화 완료');
      }
    } catch (error) {
      console.error('동기화 실패:', error);
    }
  }

  /**
   * 자동 동기화 시작 (60초)
   */
  private startAutoSync(): void {
    this.syncIntervalId = setInterval(() => {
      this.sync();
    }, 60000);
  }

  /**
   * 자동 동기화 중지
   */
  private stopAutoSync(): void {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
    }
  }

  /**
   * 렉시옥스 로드 대기
   */
  private waitForLexiOX(): void {
    // 렉시옥스 페이지 로드 완료 대기
    document.addEventListener('DOMContentLoaded', () => {
      this.addExitButton();
    });

    // 페이지가 이미 로드된 경우
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      this.addExitButton();
    }
  }

  /**
   * 나가기 버튼 추가 (렉시옥스 UI에 오버레이)
   */
  private addExitButton(): void {
    // Kiosk UI 오버레이 생성
    const overlay = document.createElement('div');
    overlay.id = 'kiosk-overlay';
    overlay.style.cssText = `
      position: fixed;
      bottom: 10px;
      right: 10px;
      z-index: 10000;
      display: flex;
      gap: 10px;
    `;

    // 나가기 버튼
    const exitBtn = document.createElement('button');
    exitBtn.innerHTML = '🔓 나가기';
    exitBtn.style.cssText = `
      padding: 10px 20px;
      background-color: #dc2626;
      color: white;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-size: 14px;
      font-weight: bold;
      transition: background-color 0.2s;
    `;

    exitBtn.onmouseenter = () => {
      exitBtn.style.backgroundColor = '#b91c1c';
    };
    exitBtn.onmouseleave = () => {
      exitBtn.style.backgroundColor = '#dc2626';
    };

    exitBtn.onclick = () => {
      this.showPasswordPrompt();
    };

    overlay.appendChild(exitBtn);
    document.body.appendChild(overlay);
  }

  /**
   * 비밀번호 프롬프트 표시
   */
  private showPasswordPrompt(): void {
    if (!this.syncData) {
      alert('비밀번호를 가져올 수 없습니다');
      return;
    }

    const dialog = document.createElement('div');
    dialog.id = 'password-prompt';
    dialog.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 10001;
    `;

    const form = document.createElement('div');
    form.style.cssText = `
      background: white;
      padding: 30px;
      border-radius: 10px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
      text-align: center;
      min-width: 300px;
    `;

    const title = document.createElement('h2');
    title.textContent = '비밀번호 입력';
    title.style.cssText = 'margin-bottom: 20px; font-size: 20px; font-weight: bold;';

    const input = document.createElement('input');
    input.type = 'password';
    input.placeholder = '비밀번호';
    input.style.cssText = `
      width: 100%;
      padding: 10px;
      margin-bottom: 15px;
      border: 1px solid #ddd;
      border-radius: 6px;
      font-size: 16px;
      box-sizing: border-box;
    `;

    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = 'display: flex; gap: 10px;';

    const submitBtn = document.createElement('button');
    submitBtn.textContent = '확인';
    submitBtn.style.cssText = `
      flex: 1;
      padding: 10px;
      background-color: #2563eb;
      color: white;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-weight: bold;
    `;

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = '취소';
    cancelBtn.style.cssText = `
      flex: 1;
      padding: 10px;
      background-color: #6b7280;
      color: white;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-weight: bold;
    `;

    submitBtn.onclick = async () => {
      const password = input.value;

      // 비밀번호 검증
      const isValid = window.kioskAPI.verifyPassword(
        this.syncData.password_hash,
        this.syncData.password_salt,
        password
      );

      if (isValid) {
        // 로그아웃
        await this.logout('password');
        dialog.remove();
      } else {
        alert('비밀번호가 틀렸습니다');
        input.value = '';
        input.focus();
      }
    };

    cancelBtn.onclick = () => {
      dialog.remove();
    };

    form.appendChild(title);
    form.appendChild(input);
    buttonContainer.appendChild(submitBtn);
    buttonContainer.appendChild(cancelBtn);
    form.appendChild(buttonContainer);
    dialog.appendChild(form);
    document.body.appendChild(dialog);

    input.focus();

    // Enter 키로 제출
    input.onkeypress = (e) => {
      if (e.key === 'Enter') {
        submitBtn.click();
      }
    };

    // Escape 키로 취소
    input.onkeydown = (e) => {
      if (e.key === 'Escape') {
        cancelBtn.click();
      }
    };
  }

  /**
   * 비밀번호 프롬프트 숨기기
   */
  private hidePasswordPrompt(): void {
    const dialog = document.getElementById('password-prompt');
    if (dialog) {
      dialog.remove();
    }
  }

  /**
   * 로그아웃
   */
  private async logout(exitMethod: string): Promise<void> {
    // 서버에 로그아웃 기록
    await window.kioskAPI.logout(exitMethod);

    // 애플리케이션 종료 또는 초기 화면으로 돌아가기
    this.stopAutoSync();
    alert('로그아웃되었습니다');
    // 여기서 초기 화면(PIN 입력) 등으로 돌아갈 수 있음
  }
}

// 페이지 로드 완료 후 초기화
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new KioskRenderer();
  });
} else {
  new KioskRenderer();
}
