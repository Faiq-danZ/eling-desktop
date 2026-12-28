const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("eling", {
  run: (op, value) => ipcRenderer.invoke("action", op, value),
  on: (type, fn) => {
    if (["state", "bell", "quick", "fault"].includes(type))
      ipcRenderer.on(type, (_, v) => fn(v));
  },
});
