const https = require("https");
const http = require("http");
const fs = require("fs");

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

  // Ưu tiên bộ cài NSIS (.exe không có chữ portable), sau đó tới bất kỳ file .exe nào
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

module.exports = {
  compareSemver,
  parseGitHubRelease,
  checkForUpdates,
  downloadFile,
};
