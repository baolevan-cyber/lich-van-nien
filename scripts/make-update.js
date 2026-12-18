#!/usr/bin/env node
/*
 * Tạo gói cập nhật delta nhẹ (.lvn) chỉ chứa các file thay đổi (hoặc toàn bộ mã nguồn app, không kèm Electron ~80MB).
 * Cách dùng:
 *   node scripts/make-update.js                  # tự động diff với tag trước đó (nếu có)
 *   node scripts/make-update.js --since v1.0.1   # chỉ đóng gói các file thay đổi từ v1.0.1
 *   node scripts/make-update.js --full           # đóng gói toàn bộ mã nguồn app (~2MB)
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf-8"));
const args = process.argv.slice(2);

function getArg(name) {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
}

const isFull = args.includes("--full");
const version = getArg("--version") || pkg.version;
let sinceRef = getArg("--since");

if (!isFull && !sinceRef) {
  try {
    sinceRef = execSync("git describe --tags --abbrev=0 HEAD^", { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] })
      .toString("utf-8")
      .trim();
  } catch (_) {
    sinceRef = null;
  }
}

const ALLOWED_TOP = new Set(["app-core.js", "preload.js", "package.json"]);
function isPatchablePath(rel) {
  const norm = rel.replace(/\\/g, "/");
  if (ALLOWED_TOP.has(norm)) return true;
  if (norm.startsWith("src/") || norm.startsWith("assets/")) return true;
  return false;
}

function collectAllFiles(dir, prefix = "") {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectAllFiles(full, rel));
    } else if (isPatchablePath(rel)) {
      out.push(rel);
    }
  }
  return out;
}

const files = {};
const deleted = [];

if (sinceRef && !isFull) {
  console.log(`Đóng gói các thay đổi từ ${sinceRef} -> v${version}...`);
  const diffOut = execSync(`git diff --name-status ${sinceRef} HEAD`, { cwd: ROOT }).toString("utf-8");
  for (const line of diffOut.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.split(/\t/);
    const status = parts[0];
    const rel = (parts[2] || parts[1] || "").replace(/\\/g, "/");
    if (!isPatchablePath(rel)) continue;
    if (status.startsWith("D")) {
      deleted.push(rel);
    } else {
      const fullPath = path.join(ROOT, rel);
      if (fs.existsSync(fullPath)) {
        files[rel] = fs.readFileSync(fullPath).toString("base64");
      }
    }
  }
} else {
  console.log(`Đóng gói toàn bộ mã nguồn app cho v${version}...`);
  const all = [
    ...["app-core.js", "preload.js", "package.json"].filter((f) => fs.existsSync(path.join(ROOT, f))),
    ...collectAllFiles(path.join(ROOT, "src"), "src"),
    ...collectAllFiles(path.join(ROOT, "assets"), "assets"),
  ];
  for (const rel of all) {
    files[rel] = fs.readFileSync(path.join(ROOT, rel)).toString("base64");
  }
}

const payload = {
  format: "lvn-patch-v1",
  version,
  baseVersion: sinceRef ? sinceRef.replace(/^v/i, "") : null,
  createdAt: new Date().toISOString(),
  files,
  deleted,
};

const outDir = path.join(ROOT, "release");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `update-v${version}.lvn`);
const gz = zlib.gzipSync(Buffer.from(JSON.stringify(payload), "utf-8"), { level: 9 });
fs.writeFileSync(outFile, gz);

const kb = (gz.length / 1024).toFixed(1);
console.log(`Đã tạo: ${outFile} (${kb} KB, ${Object.keys(files).length} file cập nhật, ${deleted.length} file xoá)`);
