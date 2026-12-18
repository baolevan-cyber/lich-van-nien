const Lunar = require("../src/lunar.js");

function test(dd, mm, yy, expectDay, expectMonth, expectYear, label) {
  const r = Lunar.convertSolar2Lunar(dd, mm, yy, 7);
  const ok = r.day === expectDay && r.month === expectMonth && r.year === expectYear;
  console.log(
    `${ok ? "OK  " : "FAIL"} ${label}: ${dd}/${mm}/${yy} -> Âm lịch ${r.day}/${r.month}/${r.year}` +
      (r.leap ? " (nhuận)" : "") +
      (ok ? "" : `  (kỳ vọng ${expectDay}/${expectMonth}/${expectYear})`)
  );
}

// Mùng 1 Tết các năm (đã biết công khai, đáng tin cậy)
test(22, 1, 2023, 1, 1, 2023, "Tết Quý Mão");
test(10, 2, 2024, 1, 1, 2024, "Tết Giáp Thìn");
test(29, 1, 2025, 1, 1, 2025, "Tết Ất Tỵ");
test(17, 2, 2026, 1, 1, 2026, "Tết Bính Ngọ");

// Can Chi năm
const years = [
  [2023, "Quý Mão"],
  [2024, "Giáp Thìn"],
  [2025, "Ất Tỵ"],
  [2026, "Bính Ngọ"],
];
years.forEach(([y, expect]) => {
  const cc = Lunar.canChiYear(y);
  const got = `${cc.can} ${cc.chi}`;
  console.log(`${got === expect ? "OK  " : "FAIL"} Can Chi năm ${y}: ${got} (kỳ vọng ${expect})`);
});

// Thử chuyển ngược lại âm -> dương
const back = Lunar.convertLunar2Solar(1, 1, 2024, 0, 7);
console.log(`Chuyển ngược mùng1/1/2024 âm -> dương: ${back.day}/${back.month}/${back.year} (kỳ vọng 10/2/2024)`);

// Ngày hôm nay
const now = new Date();
const todayLunar = Lunar.convertSolar2Lunar(now.getDate(), now.getMonth() + 1, now.getFullYear(), 7);
console.log("Hôm nay dương:", now.getDate() + "/" + (now.getMonth() + 1) + "/" + now.getFullYear());
console.log("Hôm nay âm:", todayLunar);
const dayCC = Lunar.canChiDay(todayLunar.jd);
console.log("Can Chi ngày hôm nay:", dayCC.can, dayCC.chi);
console.log("Can Chi năm:", Lunar.canChiYear(todayLunar.year));
console.log("Can Chi tháng:", Lunar.canChiMonth(todayLunar.month, todayLunar.year));
console.log("Tiết khí hôm nay:", Lunar.getTietKhi(todayLunar.jd, 7));

console.log("\n-- Kiểm tra tiết khí theo vài mốc đã biết --");
function testTietKhi(dd, mm, yy, expect) {
  const jd = Lunar.jdFromDate(dd, mm, yy);
  const got = Lunar.getTietKhi(jd, 7);
  console.log(`${got === expect ? "OK  " : "FAIL"} ${dd}/${mm}/${yy} -> ${got} (kỳ vọng ${expect})`);
}
testTietKhi(20, 3, 2026, "Xuân phân");
testTietKhi(21, 6, 2026, "Hạ chí");
testTietKhi(23, 9, 2026, "Thu phân");
testTietKhi(22, 12, 2026, "Đông chí");
testTietKhi(17, 12, 2026, "Đại tuyết");
testTietKhi(4, 2, 2026, "Lập xuân");
