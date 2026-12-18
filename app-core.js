const { app, BrowserWindow, Tray, Menu, ipcMain, Notification, nativeImage, shell, dialog, screen } = require("electron");
const path = require("path");
const fs = require("fs");

module.exports = function startApp(ctx = {}) {
  const appRoot = ctx.appRoot || __dirname;
  const activeVersion = ctx.version || app.getVersion();
  const patchDir = ctx.patchDir || path.join(app.getPath("userData"), "app-update");

  const Lunar = require(path.join(appRoot, "src", "lunar.js"));
  const Updater = require(path.join(appRoot, "src", "updater.js"));

  const DATA_FILE = path.join(app.getPath("userData"), "data.json");
const DEFAULT_DATA = {
  tasks: [],
  notes: {},
  settings: {
    theme: "auto",
    minimizeToTray: true,
    launchAtStartup: false,
    startMinimized: false,
    showWidget: false,
    autoCheckUpdate: true,
    updateRepo: "baolevan-cyber/lich-van-nien",
    timeZone: 7,
  },
};

let mainWindow = null;
let widgetWindow = null;
let tray = null;
let isQuitting = false;
let store = DEFAULT_DATA;

function loadData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    store = {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
      settings: Object.assign({}, DEFAULT_DATA.settings, parsed.settings || {}),
    };
  } catch (e) {
    store = JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
}

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), "utf-8");
    } catch (e) {
      console.error("Lỗi lưu dữ liệu:", e);
    }
  }, 150);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: "#141427",
    show: false,
    icon: path.join(appRoot, "assets", "icon.png"),
    webPreferences: {
      preload: path.join(appRoot, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(appRoot, "src", "index.html"));

  mainWindow.once("ready-to-show", () => {
    if (!store.settings.startMinimized) {
      mainWindow.show();
    }
  });

  mainWindow.on("close", (e) => {
    if (!isQuitting && store.settings.minimizeToTray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

function createWidgetWindow() {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.show();
    return;
  }
  const display = screen.getPrimaryDisplay();
  const { width, height } = display.workAreaSize;
  const w = 264;
  const h = 152;
  widgetWindow = new BrowserWindow({
    width: w,
    height: h,
    x: Math.max(0, width - w - 20),
    y: Math.max(0, height - h - 20),
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: "#1b1a33",
    icon: path.join(appRoot, "assets", "icon.png"),
    webPreferences: {
      preload: path.join(appRoot, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  widgetWindow.loadFile(path.join(appRoot, "src", "widget.html"));
  widgetWindow.on("closed", () => {
    widgetWindow = null;
  });
}

function setWidgetVisible(visible) {
  store.settings.showWidget = !!visible;
  persist();
  if (visible) {
    createWidgetWindow();
  } else if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.close();
    widgetWindow = null;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("data:changed", store);
  }
  if (tray) tray.emit("refresh");
}

function createTray() {
  const trayIconPath = path.join(appRoot, "assets", "tray.png");
  let image = nativeImage.createFromPath(trayIconPath);
  if (process.platform === "win32" && !image.isEmpty()) {
    image = image.resize({ width: 32, height: 32 });
  }
  tray = new Tray(image);
  tray.setToolTip("Lịch Vạn Niên");

  const buildMenu = () =>
    Menu.buildFromTemplate([
      {
        label: "Mở Lịch Vạn Niên",
        click: () => {
          mainWindow.show();
          mainWindow.focus();
        },
      },
      {
        label: "Hiện Widget mini luôn nổi",
        type: "checkbox",
        checked: !!store.settings.showWidget,
        click: (item) => {
          setWidgetVisible(item.checked);
        },
      },
      { type: "separator" },
      {
        label: "Khởi động cùng Windows",
        type: "checkbox",
        checked: store.settings.launchAtStartup,
        click: (item) => {
          store.settings.launchAtStartup = item.checked;
          applyLaunchAtStartup(item.checked);
          persist();
        },
      },
      {
        label: "Thu nhỏ xuống khay khi đóng",
        type: "checkbox",
        checked: store.settings.minimizeToTray,
        click: (item) => {
          store.settings.minimizeToTray = item.checked;
          persist();
        },
      },
      { type: "separator" },
      {
        label: "Thoát",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);

  tray.setContextMenu(buildMenu());
  tray.on("refresh", () => tray.setContextMenu(buildMenu()));
  tray.on("click", () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  ipcMain.on("tray:refresh-menu", () => tray.setContextMenu(buildMenu()));
}

function applyLaunchAtStartup(enabled) {
  if (process.platform === "win32" || process.platform === "darwin") {
    app.setLoginItemSettings({ openAtLogin: enabled, openAsHidden: true });
  }
}

// ----- Reminder scheduling -----
function computeNextOccurrence(task, afterDate) {
  const base = new Date(afterDate.getTime());
  const due = new Date(task.dueAt);
  const result = new Date(due.getTime());

  switch (task.repeat) {
    case "daily":
      while (result.getTime() <= base.getTime()) {
        result.setDate(result.getDate() + 1);
      }
      return result.toISOString();
    case "weekly":
      while (result.getTime() <= base.getTime()) {
        result.setDate(result.getDate() + 7);
      }
      return result.toISOString();
    case "monthly":
      while (result.getTime() <= base.getTime()) {
        result.setMonth(result.getMonth() + 1);
      }
      return result.toISOString();
    case "yearly":
      while (result.getTime() <= base.getTime()) {
        result.setFullYear(result.getFullYear() + 1);
      }
      return result.toISOString();
    case "yearly-lunar": {
      if (!task.lunar) return null;
      const tz = store.settings.timeZone || 7;
      let year = base.getFullYear();
      const hh = due.getHours();
      const mm = due.getMinutes();
      for (let i = 0; i < 5; i++) {
        const lunarYearGuess = year + i;
        const solar = Lunar.convertLunar2Solar(task.lunar.day, task.lunar.month, lunarYearGuess, 0, tz);
        if (!solar) continue;
        const candidate = new Date(solar.year, solar.month - 1, solar.day, hh, mm, 0);
        if (candidate.getTime() > base.getTime()) {
          return candidate.toISOString();
        }
      }
      return null;
    }
    default:
      return null; // "none" - không lặp lại
  }
}

function checkReminders() {
  const now = new Date();
  let changed = false;
  store.tasks.forEach((task) => {
    if (task.done || !task.dueAt) return;
    const due = new Date(task.dueAt);
    if (due.getTime() <= now.getTime()) {
      fireNotification(task);
      changed = true;
      if (task.repeat && task.repeat !== "none") {
        const next = computeNextOccurrence(task, now);
        if (next) {
          task.dueAt = next;
        } else {
          task.done = true;
        }
      } else {
        task.done = true;
      }
    }
  });
  if (changed) {
    persist();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("data:changed", store);
    }
  }
}

function fireNotification(task) {
  try {
    const n = new Notification({
      title: "⏰ Nhắc việc: " + task.title,
      body: task.note || "Đến giờ thực hiện công việc này.",
      icon: path.join(appRoot, "assets", "icon.png"),
    });
    n.on("click", () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send("reminder:clicked", task.id);
      }
    });
    n.show();
  } catch (e) {
    console.error("Không thể hiển thị thông báo:", e);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("reminder:due", task);
  }
}

// ----- IPC -----
ipcMain.handle("data:get", () => store);

ipcMain.handle("data:save-tasks", (e, tasks) => {
  store.tasks = tasks;
  persist();
  return true;
});

ipcMain.handle("data:save-notes", (e, notes) => {
  store.notes = notes;
  persist();
  return true;
});

ipcMain.handle("data:save-settings", (e, settings) => {
  store.settings = Object.assign({}, store.settings, settings);
  if (Object.prototype.hasOwnProperty.call(settings, "launchAtStartup")) {
    applyLaunchAtStartup(!!settings.launchAtStartup);
  }
  if (Object.prototype.hasOwnProperty.call(settings, "showWidget")) {
    setWidgetVisible(!!settings.showWidget);
  }
  persist();
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.webContents.send("data:changed", store);
  }
  if (tray) tray.emit("refresh");
  return true;
});

ipcMain.handle("data:export", async () => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: "Xuất sao lưu dữ liệu Lịch Vạn Niên",
    defaultPath: `lich-van-nien-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: "JSON Backup", extensions: ["json"] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  const payload = JSON.stringify(
    { tasks: store.tasks, notes: store.notes, settings: store.settings, exportedAt: new Date().toISOString() },
    null,
    2
  );
  fs.writeFileSync(res.filePath, payload, "utf-8");
  return { canceled: false, filePath: res.filePath };
});

ipcMain.handle("data:import", async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: "Nhập sao lưu dữ liệu Lịch Vạn Niên",
    filters: [{ name: "JSON Backup", extensions: ["json"] }],
    properties: ["openFile"],
  });
  if (res.canceled || !res.filePaths || !res.filePaths.length) return { canceled: true };
  try {
    const raw = fs.readFileSync(res.filePaths[0], "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.tasks) || typeof parsed.notes !== "object" || parsed.notes === null) {
      return { canceled: false, error: "File sao lưu không đúng định dạng Lịch Vạn Niên." };
    }
    store = {
      tasks: parsed.tasks,
      notes: parsed.notes,
      settings: Object.assign({}, DEFAULT_DATA.settings, parsed.settings || {}),
    };
    persist();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("data:changed", store);
    }
    return { canceled: false, tasksCount: store.tasks.length, notesCount: Object.keys(store.notes).length };
  } catch (err) {
    return { canceled: false, error: "Không thể đọc file JSON: " + err.message };
  }
});

ipcMain.handle("calendar:save-png", async (e, dataUrl, defaultName) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: "Lưu ảnh lịch tháng",
    defaultPath: defaultName || "lich-thang.png",
    filters: [{ name: "PNG Image", extensions: ["png"] }],
  });
  if (res.canceled || !res.filePath) return { canceled: true };
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  fs.writeFileSync(res.filePath, Buffer.from(base64, "base64"));
  return { canceled: false, filePath: res.filePath };
});

ipcMain.handle("task:snooze", (e, taskId, minutes) => {
  const task = store.tasks.find((t) => t.id === taskId);
  if (!task) return false;
  const mins = Math.max(1, Number(minutes) || 10);
  task.dueAt = new Date(Date.now() + mins * 60000).toISOString();
  task.done = false;
  persist();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("data:changed", store);
  }
  return true;
});

ipcMain.handle("widget:toggle", (e, visible) => {
  setWidgetVisible(typeof visible === "boolean" ? visible : !store.settings.showWidget);
  return !!store.settings.showWidget;
});

ipcMain.handle("app:show-main", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

async function runUpdateCheck(silent = true) {
  const res = await Updater.checkForUpdates({
    repo: store.settings.updateRepo || DEFAULT_DATA.settings.updateRepo,
    currentVersion: activeVersion,
  });
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (res.hasUpdate || !silent) {
      mainWindow.webContents.send("update:available", res);
    }
  }
  return res;
}

ipcMain.handle("update:check", () => runUpdateCheck(false));

ipcMain.handle("update:download-and-install", async (e, info) => {
  if (!info) return { error: "Thiếu thông tin bản cập nhật." };

  // Ưu tiên 1: Gói cập nhật delta nhẹ (.lvn) — chỉ cập nhật các file thay đổi
  if (info.patchUrl) {
    const patchName = path.basename(info.patchName || `update-${info.latestVersion}.lvn`);
    const patchTempPath = path.join(app.getPath("temp"), patchName);
    try {
      await Updater.downloadFile(info.patchUrl, patchTempPath, (percent) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("update:progress", percent);
        }
      });
      Updater.applyLvnPatch({
        patchFilePath: patchTempPath,
        currentAppRoot: appRoot,
        patchDir,
      });
      try { fs.unlinkSync(patchTempPath); } catch (_) {}
      setTimeout(() => {
        isQuitting = true;
        app.relaunch();
        app.exit(0);
      }, 600);
      return { patched: true, version: info.latestVersion };
    } catch (err) {
      return { error: err.message || "Áp dụng gói cập nhật thất bại." };
    }
  }

  // Ưu tiên 2: Bộ cài Setup (.exe) trên Windows
  if (!info.downloadUrl || process.platform !== "win32") {
    if (info.releaseUrl) {
      shell.openExternal(info.releaseUrl);
      return { openedBrowser: true };
    }
    return { error: "Không tìm thấy liên kết tải bản cập nhật." };
  }
  const fileName = path.basename(info.assetName || `LichVanNien-Setup-${info.latestVersion}.exe`);
  const destPath = path.join(app.getPath("temp"), fileName);
  try {
    await Updater.downloadFile(info.downloadUrl, destPath, (percent) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("update:progress", percent);
      }
    });
    const openErr = await shell.openPath(destPath);
    if (openErr) {
      return { error: "Không thể mở trình cài đặt: " + openErr };
    }
    setTimeout(() => {
      isQuitting = true;
      app.quit();
    }, 800);
    return { started: true, filePath: destPath };
  } catch (err) {
    return { error: err.message || "Tải bản cập nhật thất bại." };
  }
});

ipcMain.handle("app:get-version", () => activeVersion);

ipcMain.handle("app:open-external", (e, url) => {
  shell.openExternal(url);
});

app.whenReady().then(() => {
  loadData();
  createWindow();
  createTray();
  if (store.settings.showWidget) {
    createWidgetWindow();
  }
  applyLaunchAtStartup(store.settings.launchAtStartup);

  setInterval(checkReminders, 20000);
  setTimeout(checkReminders, 3000);
  if (store.settings.autoCheckUpdate !== false) {
    setTimeout(() => runUpdateCheck(true), 6000);
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow.show();
  });
});

app.on("before-quit", () => {
  isQuitting = true;
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    // giữ chạy nền qua tray; không quit tự động
  }
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}
};
