const test = require("node:test");
const assert = require("node:assert/strict");
const Lunar = require("../src/lunar.js");
const Holiday = require("../src/holidays.js");

test("Tết Nguyên Đán 2023–2027 chuyển đổi chính xác", () => {
  const cases = [
    [22, 1, 2023, 1, 1, 2023],
    [10, 2, 2024, 1, 1, 2024],
    [29, 1, 2025, 1, 1, 2025],
    [17, 2, 2026, 1, 1, 2026],
    [6, 2, 2027, 1, 1, 2027],
  ];
  for (const [dd, mm, yy, ed, em, ey] of cases) {
    const res = Lunar.convertSolar2Lunar(dd, mm, yy, 7);
    assert.equal(res.day, ed);
    assert.equal(res.month, em);
    assert.equal(res.year, ey);
    assert.equal(res.leap, 0);
  }
});

test("Chuyển đổi ngược Âm -> Dương khớp Dương -> Âm", () => {
  const solar = Lunar.convertLunar2Solar(1, 1, 2027, 0, 7);
  assert.deepEqual(solar, { day: 6, month: 2, year: 2027 });
});

test("Can Chi năm và ngày hoạt động đúng", () => {
  const cc2026 = Lunar.canChiYear(2026);
  assert.equal(`${cc2026.can} ${cc2026.chi}`, "Bính Ngọ");

  const jd = Lunar.jdFromDate(18, 12, 2026);
  const ccDay = Lunar.canChiDay(jd);
  assert.equal(`${ccDay.can} ${ccDay.chi}`, "Bính Dần");
});

test("Ngũ hành Nạp Âm của ngày Bính Dần là Lư Trung Hỏa (Hỏa)", () => {
  const jd = Lunar.jdFromDate(18, 12, 2026);
  const napAm = Lunar.getNapAm(jd);
  assert.equal(napAm.name, "Lư Trung Hỏa");
  assert.equal(napAm.element, "Hỏa");
});

test("Nhị thập bát tú trả về đầy đủ thông tin và lặp chu kỳ 28 ngày", () => {
  const jd = Lunar.jdFromDate(18, 12, 2026);
  const star1 = Lunar.getNhiThapBatTu(jd);
  const star2 = Lunar.getNhiThapBatTu(jd + 28);
  assert.equal(star1.name, star2.name);
  assert.equal(typeof star1.good, "boolean");
  assert.ok(star1.full.length > 0);
});

test("Gợi ý theo việc (getActivityAdvice) trả về đủ 5 mục", () => {
  const jd = Lunar.jdFromDate(18, 12, 2026);
  const lunar = Lunar.convertSolar2Lunar(18, 12, 2026, 7);
  const monthCC = Lunar.canChiMonth(lunar.month, lunar.year);
  const dayCC = Lunar.canChiDay(jd);
  const advice = Lunar.getActivityAdvice(Lunar.CHI.indexOf(monthCC.chi), dayCC.chiIdx, jd);
  assert.equal(advice.length, 5);
  for (const item of advice) {
    assert.ok(["good", "neutral", "bad"].includes(item.status));
    assert.ok(item.label && item.statusLabel && item.reason);
  }
});

test("Ngày lễ âm/dương trả về đúng mốc", () => {
  const tet = Holiday.getLunarHoliday(1, 1, 0);
  assert.ok(tet.some((h) => h.name.includes("Tết Nguyên Đán")));
  const leapTet = Holiday.getLunarHoliday(1, 1, 1);
  assert.equal(leapTet.length, 0);
  const quocKhanh = Holiday.getSolarHoliday(2, 9);
  assert.ok(quocKhanh.some((h) => h.name.includes("Quốc khánh")));
});
