// The only bridge between the screens and Windows: named requests and events, nothing else.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('lyra', {
  call: async (name, ...args) => { const r = await ipcRenderer.invoke('lyra', name, args); if (r.error) throw r.error; return r.value; },
  on: (name, fn) => ipcRenderer.on('lyra:' + name, (_e, data) => fn(data)),
  pathOf: file => webUtils.getPathForFile(file),
});
