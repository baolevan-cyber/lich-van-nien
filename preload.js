const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  getData: () => ipcRenderer.invoke("data:get"),
  saveTasks: (tasks) => ipcRenderer.invoke("data:save-tasks", tasks),
  saveNotes: (notes) => ipcRenderer.invoke("data:save-notes", notes),
  saveSettings: (settings) => ipcRenderer.invoke("data:save-settings", settings),
  exportData: () => ipcRenderer.invoke("data:export"),
  importData: () => ipcRenderer.invoke("data:import"),
  saveCalendarPng: (dataUrl, defaultName) => ipcRenderer.invoke("calendar:save-png", dataUrl, defaultName),
  snoozeTask: (taskId, minutes) => ipcRenderer.invoke("task:snooze", taskId, minutes),
  toggleWidget: (visible) => ipcRenderer.invoke("widget:toggle", visible),
  showMainWindow: () => ipcRenderer.invoke("app:show-main"),
  getVersion: () => ipcRenderer.invoke("app:get-version"),
  openExternal: (url) => ipcRenderer.invoke("app:open-external", url),
  checkForUpdates: () => ipcRenderer.invoke("update:check"),
  downloadAndInstallUpdate: (info) => ipcRenderer.invoke("update:download-and-install", info),
  onUpdateAvailable: (cb) => ipcRenderer.on("update:available", (e, info) => cb(info)),
  onUpdateProgress: (cb) => ipcRenderer.on("update:progress", (e, percent) => cb(percent)),
  onDataChanged: (cb) => ipcRenderer.on("data:changed", (e, data) => cb(data)),
  onReminderDue: (cb) => ipcRenderer.on("reminder:due", (e, task) => cb(task)),
  onReminderClicked: (cb) => ipcRenderer.on("reminder:clicked", (e, id) => cb(id)),
  platform: process.platform,
});
