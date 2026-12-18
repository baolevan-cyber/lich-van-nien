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
