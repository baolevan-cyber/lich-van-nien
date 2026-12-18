const https = require("https");
const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function normalizeVersion(v) {
  return String(v || "")
    .trim()
    .replace(/^v/i, "")
    .split("-")[0]
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
}

/**
 * So sánh 2 phiên bản semver (a > b => 1, a < b => -1, a === b => 0)
 */
function compareSemver(a, b) {
  const pa = normalizeVersion(a);
  const pb = normalizeVersion(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function parseGitHubRelease(release, currentVersion) {
  if (!release || !release.tag_name) {
    return { hasUpdate: false, currentVersion, error: "Không đọc được thông tin phiên bản." };
  }
  const latestVersion = String(release.tag_name).replace(/^v/i, "");
  const hasUpdate = compareSemver(latestVersion, currentVersion) > 0;
  const assets = Array.isArray(release.assets) ? release.assets : [];

  // Ưu tiên gói cập nhật delta nhẹ (.lvn), sau đó mới tới bộ cài Setup (.exe)
  const lvnAsset = assets.find((a) => typeof a.name === "string" && a.name.toLowerCase().endsWith(".lvn")) || null;
  const exeAssets = assets.filter((a) => typeof a.name === "string" && a.name.toLowerCase().endsWith(".exe"));
  const setupAsset =
    exeAssets.find((a) => !a.name.toLowerCase().includes("portable")) || exeAssets[0] || null;

  return {
    hasUpdate,
    currentVersion,
    latestVersion,
    tagName: release.tag_name,
    name: release.name || release.tag_name,
    notes: release.body || "",
    releaseUrl: release.html_url || "",
    patchUrl: lvnAsset ? lvnAsset.browser_download_url : null,
    patchName: lvnAsset ? lvnAsset.name : null,
    patchSize: lvnAsset ? lvnAsset.size : 0,
    downloadUrl: setupAsset ? setupAsset.browser_download_url : null,
    assetName: setupAsset ? setupAsset.name : null,
    assetSize: setupAsset ? setupAsset.size : 0,
  };
}

function requestJson(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith("https:") ? https : http;
    const req = mod.get(
      url,
      {
        headers: {
          "User-Agent": "Lich-Van-Nien-Updater",
          Accept: "application/vnd.github+json",
        },
        timeout: 12000,
      },
      (res) => {
        if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
          res.resume();
          return resolve(requestJson(res.headers.location, maxRedirects - 1));
        }
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          if (res.statusCode === 404) {
            return reject(new Error("Chưa có bản phát hành (Release) nào trên GitHub."));
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`Máy chủ trả về mã lỗi HTTP ${res.statusCode}.`));
          }
          try {
            resolve(JSON.parse(data));
          } catch (err) {
            reject(new Error("Dữ liệu JSON từ GitHub không hợp lệ."));
          }
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("Hết thời gian kết nối tới máy chủ cập nhật."));
    });
    req.on("error", reject);
  });
}

async function checkForUpdates({ repo, currentVersion }) {
  const cleanRepo = String(repo || "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");
  if (!/^[^/]+\/[^/]+$/.test(cleanRepo)) {
    return {
      hasUpdate: false,
      currentVersion,
      error: "Tên kho GitHub không hợp lệ (cần dạng owner/repo).",
    };
  }
  try {
    const apiUrl = `https://api.github.com/repos/${cleanRepo}/releases/latest`;
    const release = await requestJson(apiUrl);
    return parseGitHubRelease(release, currentVersion);
  } catch (err) {
    return {
      hasUpdate: false,
      currentVersion,
      error: err.message || "Không thể kiểm tra cập nhật.",
    };
  }
}

function downloadFile(url, destPath, onProgress, maxRedirects = 6) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith("https:") ? https : http;
    const req = mod.get(
      url,
      {
        headers: { "User-Agent": "Lich-Van-Nien-Updater" },
        timeout: 120000,
      },
      (res) => {
        if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location && maxRedirects > 0) {
          res.resume();
          return resolve(downloadFile(res.headers.location, destPath, onProgress, maxRedirects - 1));
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          return reject(new Error(`Tải bản cập nhật thất bại (HTTP ${res.statusCode}).`));
        }
        const total = parseInt(res.headers["content-length"] || "0", 10);
        let received = 0;
        const file = fs.createWriteStream(destPath);
        res.on("data", (chunk) => {
          received += chunk.length;
          if (onProgress && total > 0) {
            onProgress(Math.min(100, Math.round((received / total) * 100)));
          }
        });
        res.pipe(file);
        file.on("finish", () => {
          file.close(() => resolve(destPath));
        });
        file.on("error", (err) => {
          fs.unlink(destPath, () => reject(err));
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("Quá thời gian tải bản cập nhật."));
    });
    req.on("error", (err) => {
      fs.unlink(destPath, () => reject(err));
    });
  });
}

function copyDirRecursive(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function safeResolveWithin(baseDir, relPath) {
  const normalized = String(relPath || "").replace(/\\/g, "/").replace(/^\/+/, "");
  const resolved = path.resolve(baseDir, normalized);
  const baseResolved = path.resolve(baseDir);
  if (!resolved.startsWith(baseResolved + path.sep)) {
    throw new Error(`Đường dẫn không hợp lệ trong gói cập nhật: ${relPath}`);
  }
  return resolved;
}

function applyLvnPatch({ patchFilePath, currentAppRoot, patchDir }) {
  const compressed = fs.readFileSync(patchFilePath);
  const payload = JSON.parse(zlib.gunzipSync(compressed).toString("utf-8"));
  if (!payload || payload.format !== "lvn-patch-v1" || !payload.version || typeof payload.files !== "object") {
    throw new Error("Gói cập nhật .lvn không đúng định dạng.");
  }

  fs.mkdirSync(patchDir, { recursive: true });

  // Nếu lần đầu vá từ bản gốc (app.asar), sao chép bộ file nền sang patchDir trước
  if (path.resolve(currentAppRoot) !== path.resolve(patchDir)) {
    for (const topFile of ["app-core.js", "preload.js", "package.json"]) {
      const srcFile = path.join(currentAppRoot, topFile);
      if (fs.existsSync(srcFile)) {
        fs.copyFileSync(srcFile, path.join(patchDir, topFile));
      }
    }
    copyDirRecursive(path.join(currentAppRoot, "src"), path.join(patchDir, "src"));
    copyDirRecursive(path.join(currentAppRoot, "assets"), path.join(patchDir, "assets"));
  }

  const fileEntries = Object.entries(payload.files);
  for (const [relPath, base64Content] of fileEntries) {
    const target = safeResolveWithin(patchDir, relPath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, Buffer.from(base64Content, "base64"));
  }

  if (Array.isArray(payload.deleted)) {
    for (const relPath of payload.deleted) {
      const target = safeResolveWithin(patchDir, relPath);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
  }

  fs.writeFileSync(
    path.join(patchDir, "manifest.json"),
    JSON.stringify({ version: payload.version, updatedAt: new Date().toISOString() }, null, 2),
    "utf-8"
  );

  return { version: payload.version, fileCount: fileEntries.length };
}

module.exports = {
  compareSemver,
  parseGitHubRelease,
  checkForUpdates,
  downloadFile,
  applyLvnPatch,
};
