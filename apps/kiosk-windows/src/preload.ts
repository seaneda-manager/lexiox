import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('kiosk', {
  pair: (pin: string) => ipcRenderer.invoke('pair', pin),
  unlock: (password: string) => ipcRenderer.invoke('unlock', password),
  requestExit: () => ipcRenderer.invoke('request-exit'),
  closeUnlock: () => ipcRenderer.invoke('close-unlock'),
  retry: () => ipcRenderer.invoke('retry'),
});
