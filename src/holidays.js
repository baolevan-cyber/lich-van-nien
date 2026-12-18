/*
 * Danh sách ngày lễ, kỷ niệm phổ biến ở Việt Nam.
 * type: "solar" (ngày cố định dương lịch) | "lunar" (ngày cố định âm lịch, lặp lại hàng năm theo âm lịch)
 * Chỉ mang tính tham khảo phổ thông, không phải văn bản pháp luật.
 */
(function (global) {
  const SOLAR_HOLIDAYS = [
    { m: 1, d: 1, name: "Tết Dương lịch", icon: "🎉" },
    { m: 2, d: 3, name: "Thành lập Đảng Cộng sản Việt Nam", icon: "🚩" },
    { m: 3, d: 8, name: "Quốc tế Phụ nữ", icon: "🌸" },
    { m: 3, d: 26, name: "Thành lập Đoàn TNCS Hồ Chí Minh", icon: "🎗️" },
    { m: 4, d: 30, name: "Giải phóng miền Nam, thống nhất đất nước", icon: "🇻🇳" },
    { m: 5, d: 1, name: "Quốc tế Lao động", icon: "⚒️" },
    { m: 5, d: 7, name: "Chiến thắng Điện Biên Phủ", icon: "🏔️" },
    { m: 5, d: 19, name: "Sinh nhật Chủ tịch Hồ Chí Minh", icon: "⭐" },
    { m: 6, d: 1, name: "Quốc tế Thiếu nhi", icon: "🧒" },
    { m: 6, d: 28, name: "Ngày Gia đình Việt Nam", icon: "👨‍👩‍👧‍👦" },
    { m: 7, d: 27, name: "Ngày Thương binh Liệt sĩ", icon: "🕯️" },
    { m: 8, d: 19, name: "Cách mạng Tháng Tám thành công", icon: "🚩" },
    { m: 9, d: 2, name: "Quốc khánh nước CHXHCN Việt Nam", icon: "🇻🇳" },
    { m: 10, d: 20, name: "Ngày Phụ nữ Việt Nam", icon: "🌺" },
    { m: 11, d: 20, name: "Ngày Nhà giáo Việt Nam", icon: "📚" },
    { m: 12, d: 19, name: "Ngày Toàn quốc kháng chiến (1946)", icon: "🇻🇳" },
    { m: 12, d: 22, name: "Ngày thành lập Quân đội Nhân dân Việt Nam", icon: "🎖️" },
    { m: 12, d: 24, name: "Lễ Giáng sinh (đêm)", icon: "🎄" },
    { m: 12, d: 25, name: "Lễ Giáng sinh", icon: "🎄" },
    { m: 2, d: 14, name: "Lễ Tình nhân (Valentine)", icon: "❤️" },
    { m: 10, d: 31, name: "Halloween", icon: "🎃" },
  ];

  // Ngày lễ/Tết theo âm lịch: { m, d } là tháng/ngày ÂM LỊCH, lặp lại hằng năm
  const LUNAR_HOLIDAYS = [
    { m: 1, d: 1, name: "Tết Nguyên Đán (Mùng 1 Tết)", icon: "🧧" },
    { m: 1, d: 2, name: "Mùng 2 Tết", icon: "🧧" },
    { m: 1, d: 3, name: "Mùng 3 Tết", icon: "🧧" },
    { m: 1, d: 15, name: "Tết Nguyên Tiêu (Rằm tháng Giêng)", icon: "🏮" },
    { m: 3, d: 10, name: "Giỗ Tổ Hùng Vương", icon: "🛕" },
    { m: 4, d: 15, name: "Lễ Phật Đản", icon: "☸️" },
    { m: 5, d: 5, name: "Tết Đoan Ngọ", icon: "🌞" },
    { m: 7, d: 15, name: "Lễ Vu Lan (Rằm tháng Bảy)", icon: "🙏" },
    { m: 8, d: 15, name: "Tết Trung Thu", icon: "🥮" },
    { m: 10, d: 10, name: "Tết Thường Tân (Cơm mới)", icon: "🌾" },
    { m: 12, d: 23, name: "Ông Công, Ông Táo", icon: "🐟" },
    { m: 12, d: 30, name: "Tất niên (30 Tết)", icon: "🎆" },
  ];

  function getSolarHoliday(dd, mm) {
    return SOLAR_HOLIDAYS.filter((h) => h.m === mm && h.d === dd);
  }

  function getLunarHoliday(lunarDay, lunarMonth, lunarLeap) {
    if (lunarLeap) return []; // tháng nhuận không tính ngày lễ âm
    return LUNAR_HOLIDAYS.filter((h) => h.m === lunarMonth && h.d === lunarDay);
  }

  global.HolidayUtil = { SOLAR_HOLIDAYS, LUNAR_HOLIDAYS, getSolarHoliday, getLunarHoliday };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = global.HolidayUtil;
  }
})(typeof window !== "undefined" ? window : globalThis);
