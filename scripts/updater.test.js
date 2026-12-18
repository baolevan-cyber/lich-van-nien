const test = require("node:test");
const assert = require("node:assert/strict");
const Updater = require("../src/updater.js");

test("compareSemver so sánh phiên bản chính xác", () => {
  assert.equal(Updater.compareSemver("1.0.1", "1.0.0"), 1);
  assert.equal(Updater.compareSemver("v1.2.0", "1.1.9"), 1);
  assert.equal(Updater.compareSemver("1.0.0", "v1.0.0"), 0);
  assert.equal(Updater.compareSemver("1.0.0", "1.0.1"), -1);
  assert.equal(Updater.compareSemver("2.0.0", "1.9.9"), 1);
});

test("parseGitHubRelease ưu tiên bộ cài NSIS .exe hơn bản portable", () => {
  const mockRelease = {
    tag_name: "v1.1.0",
    name: "Lịch Vạn Niên v1.1.0",
    body: "- Thêm giao diện Lịch Ngày mới\n- Thêm cập nhật tự động",
    html_url: "https://github.com/baolevan-cyber/lich-van-nien/releases/tag/v1.1.0",
    assets: [
      {
        name: "Lich Van Nien 1.1.0-portable.exe",
        browser_download_url: "https://example.com/portable.exe",
        size: 70000000,
      },
      {
        name: "Lich Van Nien Setup 1.1.0.exe",
        browser_download_url: "https://example.com/setup.exe",
        size: 75000000,
      },
    ],
  };

  const info = Updater.parseGitHubRelease(mockRelease, "1.0.0");
  assert.equal(info.hasUpdate, true);
  assert.equal(info.latestVersion, "1.1.0");
  assert.equal(info.assetName, "Lich Van Nien Setup 1.1.0.exe");
  assert.equal(info.downloadUrl, "https://example.com/setup.exe");

  const upToDate = Updater.parseGitHubRelease(mockRelease, "1.1.0");
  assert.equal(upToDate.hasUpdate, false);
});

test("parseGitHubRelease ưu tiên gói cập nhật delta .lvn khi có sẵn", () => {
  const mockRelease = {
    tag_name: "v1.0.3",
    html_url: "https://github.com/baolevan-cyber/lich-van-nien/releases/tag/v1.0.3",
    assets: [
      {
        name: "update-v1.0.3.lvn",
        browser_download_url: "https://example.com/update-v1.0.3.lvn",
        size: 18432,
      },
    ],
  };
  const info = Updater.parseGitHubRelease(mockRelease, "1.0.2");
  assert.equal(info.hasUpdate, true);
  assert.equal(info.patchName, "update-v1.0.3.lvn");
  assert.equal(info.patchUrl, "https://example.com/update-v1.0.3.lvn");
  assert.equal(info.patchSize, 18432);
});

test("applyLvnPatch áp dụng đúng các file thay đổi và ghi manifest.json", () => {
  const fs = require("fs");
  const os = require("os");
  const path = require("path");
  const zlib = require("zlib");

  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "lvn-test-"));
  const currentRoot = path.join(tmpBase, "builtin");
  const patchDir = path.join(tmpBase, "patch");
  fs.mkdirSync(path.join(currentRoot, "src"), { recursive: true });
  fs.writeFileSync(path.join(currentRoot, "app-core.js"), "// core v1");
  fs.writeFileSync(path.join(currentRoot, "src", "app.js"), "// app v1");
  fs.writeFileSync(path.join(currentRoot, "src", "old.js"), "// remove me");

  const patchPayload = {
    format: "lvn-patch-v1",
    version: "1.0.3",
    files: {
      "src/app.js": Buffer.from("// app v1.0.3").toString("base64"),
    },
    deleted: ["src/old.js"],
  };
  const patchFile = path.join(tmpBase, "update-v1.0.3.lvn");
  fs.writeFileSync(patchFile, zlib.gzipSync(Buffer.from(JSON.stringify(patchPayload))));

  const res = Updater.applyLvnPatch({ patchFilePath: patchFile, currentAppRoot: currentRoot, patchDir });
  assert.equal(res.version, "1.0.3");
  assert.equal(res.fileCount, 1);
  assert.equal(fs.readFileSync(path.join(patchDir, "src", "app.js"), "utf-8"), "// app v1.0.3");
  assert.equal(fs.readFileSync(path.join(patchDir, "app-core.js"), "utf-8"), "// core v1");
  assert.equal(fs.existsSync(path.join(patchDir, "src", "old.js")), false);
  const manifest = JSON.parse(fs.readFileSync(path.join(patchDir, "manifest.json"), "utf-8"));
  assert.equal(manifest.version, "1.0.3");

  fs.rmSync(tmpBase, { recursive: true, force: true });
});
