/*
 * Tạo icon.png (256x256), tray.png (32x32) và icon.ico (chứa nhiều cỡ) bằng vẽ pixel thủ công.
 * Thiết kế: nền gradient tím-xanh bo góc, hình tờ lịch trắng với dải đỏ phía trên và số "VN".
 */
const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

function hexToRgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function drawCalendarIcon(size) {
  const png = new PNG({ width: size, height: size });
  const bg1 = hexToRgb("#6D5BD0");
  const bg2 = hexToRgb("#2FB6A3");
  const radius = size * 0.22;

  function setPx(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const idx = (size * y + x) << 2;
    png.data[idx] = r;
    png.data[idx + 1] = g;
    png.data[idx + 2] = b;
    png.data[idx + 3] = a;
  }

  function roundedMask(x, y) {
    const rx = Math.min(x, size - 1 - x);
    const ry = Math.min(y, size - 1 - y);
    if (rx >= radius || ry >= radius) return true;
    const dx = radius - rx;
    const dy = radius - ry;
    return dx * dx + dy * dy <= radius * radius;
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!roundedMask(x, y)) {
        setPx(x, y, 0, 0, 0, 0);
        continue;
      }
      const t = (x + y) / (2 * size);
      const r = lerp(bg1[0], bg2[0], t);
      const g = lerp(bg1[1], bg2[1], t);
      const b = lerp(bg1[2], bg2[2], t);
      setPx(x, y, r, g, b, 255);
    }
  }

  // Tờ lịch trắng bo góc ở giữa
  const cardW = size * 0.62;
  const cardH = size * 0.58;
  const cardX = (size - cardW) / 2;
  const cardY = size * 0.26;
  const cardR = size * 0.06;
  const redBandH = size * 0.14;

  function inRoundRect(x, y, rx, ry, rw, rh, rr) {
    if (x < rx || x > rx + rw || y < ry || y > ry + rh) return false;
    const cornersX = [rx + rr, rx + rw - rr];
    const cornersY = [ry + rr, ry + rh - rr];
    const nearLeft = x < rx + rr;
    const nearRight = x > rx + rw - rr;
    const nearTop = y < ry + rr;
    const nearBottom = y > ry + rh - rr;
    if ((nearLeft || nearRight) && (nearTop || nearBottom)) {
      const cx = nearLeft ? cornersX[0] : cornersX[1];
      const cy = nearTop ? cornersY[0] : cornersY[1];
      const dx = x - cx;
      const dy = y - cy;
      return dx * dx + dy * dy <= rr * rr;
    }
    return true;
  }

  const red = hexToRgb("#E54D4D");
  const white = [250, 250, 250];
  const dark = hexToRgb("#2B2B40");

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inRoundRect(x, y, cardX, cardY, cardW, cardH, cardR)) continue;
      if (y < cardY + redBandH) {
        setPx(x, y, red[0], red[1], red[2], 255);
      } else {
        setPx(x, y, white[0], white[1], white[2], 255);
      }
    }
  }

  // Hai "móc treo lịch" nhỏ phía trên
  const hookW = size * 0.045;
  const hookH = size * 0.08;
  const hookY = cardY - hookH * 0.6;
  [cardX + cardW * 0.28, cardX + cardW * 0.72].forEach((hx) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (x >= hx - hookW / 2 && x <= hx + hookW / 2 && y >= hookY && y <= hookY + hookH) {
          setPx(x, y, dark[0], dark[1], dark[2], 255);
        }
      }
    }
  });

  // Vẽ số ngày lớn ở giữa thân lịch bằng hình khối đơn giản (dấu chấm lịch + vạch)
  const dotsY = cardY + redBandH + cardH * 0.22;
  const dotR = size * 0.028;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const cx = cardX + cardW * (0.26 + col * 0.24);
      const cy = dotsY + row * dotR * 3.2;
      for (let y = -dotR; y <= dotR; y++) {
        for (let x = -dotR; x <= dotR; x++) {
          if (x * x + y * y <= dotR * dotR) {
            const alive = (row + col) % 3 !== 2;
            const c = alive ? hexToRgb("#6D5BD0") : hexToRgb("#D0D0E0");
            setPx(Math.round(cx + x), Math.round(cy + y), c[0], c[1], c[2], 255);
          }
        }
      }
    }
  }

  // Vạch chữ "lịch" cách điệu (3 thanh ngang) phía dưới
  const barY = cardY + cardH * 0.74;
  const barColor = hexToRgb("#2FB6A3");
  for (let i = 0; i < 3; i++) {
    const bw = cardW * (0.5 - i * 0.1);
    const bx = cardX + (cardW - bw) / 2;
    const by = barY + i * size * 0.045;
    const bh = size * 0.025;
    for (let y = by; y < by + bh; y++) {
      for (let x = bx; x < bx + bw; x++) {
        setPx(Math.round(x), Math.round(y), barColor[0], barColor[1], barColor[2], 255);
      }
    }
  }

  return png;
}

function savePng(png, outPath) {
  return new Promise((resolve, reject) => {
    const buf = PNG.sync.write(png);
    fs.writeFileSync(outPath, buf);
    resolve();
  });
}

function resizePng(src, newSize) {
  const dst = new PNG({ width: newSize, height: newSize });
  for (let y = 0; y < newSize; y++) {
    for (let x = 0; x < newSize; x++) {
      const sx = Math.min(src.width - 1, Math.floor((x * src.width) / newSize));
      const sy = Math.min(src.height - 1, Math.floor((y * src.height) / newSize));
      const si = (src.width * sy + sx) << 2;
      const di = (newSize * y + x) << 2;
      dst.data[di] = src.data[si];
      dst.data[di + 1] = src.data[si + 1];
      dst.data[di + 2] = src.data[si + 2];
      dst.data[di + 3] = src.data[si + 3];
    }
  }
  return dst;
}

function buildIco(pngBuffers, outPath) {
  // ICO container with raw PNG entries (supported by Windows Vista+)
  const count = pngBuffers.length;
  const headerSize = 6 + 16 * count;
  let offset = headerSize;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(count, 4);

  const entries = [];
  pngBuffers.forEach((entry, i) => {
    const { size, buf } = entry;
    const base = 6 + i * 16;
    const w = size >= 256 ? 0 : size;
    const h = size >= 256 ? 0 : size;
    header.writeUInt8(w, base + 0);
    header.writeUInt8(h, base + 1);
    header.writeUInt8(0, base + 2); // colors
    header.writeUInt8(0, base + 3); // reserved
    header.writeUInt16LE(1, base + 4); // color planes
    header.writeUInt16LE(32, base + 6); // bits per pixel
    header.writeUInt32LE(buf.length, base + 8);
    header.writeUInt32LE(offset, base + 12);
    offset += buf.length;
    entries.push(buf);
  });

  const full = Buffer.concat([header, ...entries]);
  fs.writeFileSync(outPath, full);
}

async function main() {
  const assetsDir = path.join(__dirname, "..", "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  const base256 = drawCalendarIcon(256);
  await savePng(base256, path.join(assetsDir, "icon.png"));

  const tray32 = resizePng(base256, 32);
  await savePng(tray32, path.join(assetsDir, "tray.png"));

  const tray16 = resizePng(base256, 16);
  await savePng(tray16, path.join(assetsDir, "tray16.png"));

  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const icoEntries = sizes.map((s) => ({ size: s, buf: PNG.sync.write(resizePng(base256, s)) }));
  buildIco(icoEntries, path.join(assetsDir, "icon.ico"));

  console.log("Đã tạo icon.png, icon.ico, tray.png, tray16.png trong thư mục assets/");
}

main();
