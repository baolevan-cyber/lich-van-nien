const { app } = require("electron");
const path = require("path");
const fs = require("fs");
const { compareSemver } = require("./src/updater.js");

const builtInVersion = app.getVersion();
const patchDir = path.join(app.getPath("userData"), "app-update");
const manifestPath = path.join(patchDir, "manifest.json");

let activeRoot = __dirname;
let activeVersion = builtInVersion;

try {
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    const patchedCore = path.join(patchDir, "app-core.js");
    if (manifest && manifest.version && compareSemver(manifest.version, builtInVersion) > 0 && fs.existsSync(patchedCore)) {
      activeRoot = patchDir;
      activeVersion = manifest.version;
    }
  }
} catch (err) {
  console.error("Không đọc được bản vá cập nhật, dùng bản gốc:", err);
  activeRoot = __dirname;
  activeVersion = builtInVersion;
}

try {
  require(path.join(activeRoot, "app-core.js"))({
    appRoot: activeRoot,
    version: activeVersion,
    patchDir,
  });
} catch (err) {
  if (activeRoot !== __dirname) {
    console.error("Lỗi khởi chạy bản vá, quay về bản gốc:", err);
    require(path.join(__dirname, "app-core.js"))({
      appRoot: __dirname,
      version: builtInVersion,
      patchDir,
    });
  } else {
    throw err;
  }
}
