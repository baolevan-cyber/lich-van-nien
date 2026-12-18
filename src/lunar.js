/*
 * Chuyển đổi Dương lịch <-> Âm lịch (múi giờ Việt Nam, UTC+7)
 * Thuật toán thiên văn công bố bởi Hồ Ngọc Đức (dựa trên Jean Meeus, Astronomical Algorithms)
 * Nguồn tham khảo công thức: https://www.informatik.uni-leipzig.de/~duc/amlich/
 */
(function (global) {
  const PI = Math.PI;
  function INT(d) {
    return Math.floor(d);
  }

  function jdFromDate(dd, mm, yy) {
    let a = INT((14 - mm) / 12);
    let y = yy + 4800 - a;
    let m = mm + 12 * a - 3;
    let jd =
      dd +
      INT((153 * m + 2) / 5) +
      365 * y +
      INT(y / 4) -
      INT(y / 100) +
      INT(y / 400) -
      32045;
    if (jd < 2299161) {
      jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
    }
    return jd;
  }

  function jdToDate(jd) {
    let a, b, c;
    if (jd > 2299160) {
      a = jd + 32044;
      b = INT((4 * a + 3) / 146097);
      c = a - INT((b * 146097) / 4);
    } else {
      b = 0;
      c = jd + 32082;
    }
    const d = INT((4 * c + 3) / 1461);
    const e = c - INT((1461 * d) / 4);
    const m = INT((5 * e + 2) / 153);
    const day = e - INT((153 * m + 2) / 5) + 1;
    const month = m + 3 - 12 * INT(m / 10);
    const year = b * 100 + d - 4800 + INT(m / 10);
    return [day, month, year];
  }

  function NewMoon(k) {
    const T = k / 1236.85;
    const T2 = T * T;
    const T3 = T2 * T;
    const dr = PI / 180;
    let Jd1 =
      2415020.75933 +
      29.53058868 * k +
      0.0001178 * T2 -
      0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr);
    C1 += 0.0021 * Math.sin(2 * dr * M);
    C1 -= 0.4068 * Math.sin(Mpr * dr);
    C1 += 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 += 0.0104 * Math.sin(dr * 2 * F);
    C1 -= 0.0051 * Math.sin(dr * (M + Mpr));
    C1 -= 0.0074 * Math.sin(dr * (M - Mpr));
    C1 += 0.0004 * Math.sin(dr * (2 * F + M));
    C1 -= 0.0004 * Math.sin(dr * (2 * F - M));
    C1 -= 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 += 0.001 * Math.sin(dr * (2 * F - Mpr));
    C1 += 0.0005 * Math.sin(dr * (2 * Mpr + M));
    let deltat;
    if (T < -11) {
      deltat =
        0.001 +
        0.000839 * T +
        0.0002261 * T2 -
        0.00000845 * T3 -
        0.000000081 * T * T3;
    } else {
      deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
    }
    return Jd1 + C1 - deltat;
  }

  function SunLongitude(jdn) {
    const T = (jdn - 2451545.0) / 36525;
    const T2 = T * T;
    const dr = PI / 180;
    const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M);
    DL += 0.00029 * Math.sin(dr * 3 * M);
    let L = L0 + DL;
    L = L * dr;
    L = L - PI * 2 * INT(L / (PI * 2));
    return L;
  }

  function getSunLongitude(dayNumber, timeZone) {
    return INT((SunLongitude(dayNumber - 0.5 - timeZone / 24) / PI) * 6);
  }

  // Dùng riêng cho 24 tiết khí: chia vòng hoàng đạo thành 24 cung 15 độ
  function getSunLongitude24(dayNumber, timeZone) {
    return INT((SunLongitude(dayNumber - 0.5 - timeZone / 24) / PI) * 12);
  }

  function getNewMoonDay(k, timeZone) {
    return INT(NewMoon(k) + 0.5 + timeZone / 24);
  }

  function getLunarMonth11(yy, timeZone) {
    const off = jdFromDate(31, 12, yy) - 2415021;
    const k = INT(off / 29.530588853);
    let nm = getNewMoonDay(k, timeZone);
    const sunLong = getSunLongitude(nm, timeZone);
    if (sunLong >= 9) {
      nm = getNewMoonDay(k - 1, timeZone);
    }
    return nm;
  }

  function getLeapMonthOffset(a11, timeZone) {
    const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    let last = getSunLongitude(getNewMoonDay(k + 1, timeZone), timeZone);
    let i = 1;
    let arc = last;
    do {
      last = arc;
      i++;
      arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
    } while (arc !== last && i < 14);
    return i - 1;
  }

  function convertSolar2Lunar(dd, mm, yy, timeZone) {
    const dayNumber = jdFromDate(dd, mm, yy);
    const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
    let monthStart = getNewMoonDay(k + 1, timeZone);
    if (monthStart > dayNumber) {
      monthStart = getNewMoonDay(k, timeZone);
    }
    let a11 = getLunarMonth11(yy, timeZone);
    let b11 = a11;
    let lunarYear;
    if (a11 >= monthStart) {
      lunarYear = yy;
      a11 = getLunarMonth11(yy - 1, timeZone);
    } else {
      lunarYear = yy + 1;
      b11 = getLunarMonth11(yy + 1, timeZone);
    }
    const lunarDay = dayNumber - monthStart + 1;
    const diff = INT((monthStart - a11) / 29);
    let lunarLeap = 0;
    let lunarMonth = diff + 11;
    if (b11 - a11 > 365) {
      const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
      if (diff >= leapMonthDiff) {
        lunarMonth = diff + 10;
        if (diff === leapMonthDiff) {
          lunarLeap = 1;
        }
      }
    }
    if (lunarMonth > 12) {
      lunarMonth -= 12;
    }
    if (lunarMonth >= 11 && diff < 4) {
      lunarYear -= 1;
    }
    return { day: lunarDay, month: lunarMonth, year: lunarYear, leap: lunarLeap, jd: dayNumber };
  }

  function convertLunar2Solar(lunarDay, lunarMonth, lunarYear, lunarLeap, timeZone) {
    let a11, b11;
    if (lunarMonth < 11) {
      a11 = getLunarMonth11(lunarYear - 1, timeZone);
      b11 = getLunarMonth11(lunarYear, timeZone);
    } else {
      a11 = getLunarMonth11(lunarYear, timeZone);
      b11 = getLunarMonth11(lunarYear + 1, timeZone);
    }
    let off = lunarMonth - 11;
    if (off < 0) off += 12;
    if (b11 - a11 > 365) {
      const leapOff = getLeapMonthOffset(a11, timeZone);
      let leapMonth = leapOff - 2;
      if (leapMonth < 0) leapMonth += 12;
      if (lunarLeap !== 0 && lunarMonth !== leapMonth) {
        return null;
      } else if (lunarLeap !== 0 || off >= leapOff) {
        off += 1;
      }
    }
    const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853) + off;
    const monthStart = getNewMoonDay(k, timeZone);
    const [day, month, year] = jdToDate(monthStart + lunarDay - 1);
    return { day, month, year };
  }

  // ----- Can Chi -----
  const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
  const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
  const CON_GIAP = ["Chuột", "Trâu", "Hổ", "Mèo", "Rồng", "Rắn", "Ngựa", "Dê", "Khỉ", "Gà", "Chó", "Lợn"];

  function canChiYear(lunarYear) {
    const canIdx = ((lunarYear + 6) % 10 + 10) % 10;
    const chiIdx = ((lunarYear + 8) % 12 + 12) % 12;
    return { can: CAN[canIdx], chi: CHI[chiIdx], canIdx, chiIdx, conGiap: CON_GIAP[chiIdx] };
  }

  function canChiMonth(lunarMonth, lunarYear) {
    const yearCanIdx = ((lunarYear + 6) % 10 + 10) % 10;
    const month1Can = (2 * yearCanIdx + 2) % 10;
    const canIdx = (month1Can + (lunarMonth - 1)) % 10;
    const chiIdx = (lunarMonth + 1) % 12;
    return { can: CAN[canIdx], chi: CHI[chiIdx] };
  }

  function canChiDay(jd) {
    const canIdx = ((jd + 9) % 10 + 10) % 10;
    const chiIdx = ((jd + 1) % 12 + 12) % 12;
    return { can: CAN[canIdx], chi: CHI[chiIdx], canIdx, chiIdx };
  }

  // Giờ hoàng đạo: bảng 6 nhóm ngày (theo Chi ngày) -> 6 Chi giờ tốt trong 12 giờ
  const HOUR_GOOD_TABLE = {
    0: [0, 1, 3, 6, 8, 9], // Tý, Ngọ
    6: [0, 1, 3, 6, 8, 9],
    1: [2, 3, 5, 8, 10, 11], // Sửu, Mùi
    7: [2, 3, 5, 8, 10, 11],
    2: [0, 1, 4, 5, 7, 10], // Dần, Thân
    8: [0, 1, 4, 5, 7, 10],
    3: [0, 2, 3, 6, 7, 9], // Mão, Dậu
    9: [0, 2, 3, 6, 7, 9],
    4: [2, 4, 5, 8, 9, 11], // Thìn, Tuất
    10: [2, 4, 5, 8, 9, 11],
    5: [0, 1, 4, 6, 7, 10], // Tỵ, Hợi
    11: [0, 1, 4, 6, 7, 10],
  };
  const HOUR_RANGE = [
    "23h-1h", "1h-3h", "3h-5h", "5h-7h", "7h-9h", "9h-11h",
    "11h-13h", "13h-15h", "15h-17h", "17h-19h", "19h-21h", "21h-23h",
  ];

  function goodHours(dayChiIdx) {
    const goodSet = HOUR_GOOD_TABLE[dayChiIdx] || [];
    return CHI.map((chiName, idx) => ({
      chi: chiName,
      range: HOUR_RANGE[idx],
      good: goodSet.includes(idx),
    }));
  }

  // Ngày hoàng đạo/hắc đạo trong tháng: dùng chung bảng theo Chi tháng -> Chi ngày tốt
  function isGoodDay(monthChiIdx, dayChiIdx) {
    const goodSet = HOUR_GOOD_TABLE[monthChiIdx] || [];
    return goodSet.includes(dayChiIdx);
  }

  // Trực (Thập nhị kiến trừ)
  const TRUC = ["Kiến", "Trừ", "Mãn", "Bình", "Định", "Chấp", "Phá", "Nguy", "Thành", "Thu", "Khai", "Bế"];
  function getTruc(monthChiIdx, dayChiIdx) {
    const idx = ((dayChiIdx - monthChiIdx) % 12 + 12) % 12;
    return TRUC[idx];
  }

  // Tiết khí (24 tiết khí), dựa theo kinh độ mặt trời
  const TIET_KHI = [
    "Xuân phân", "Thanh minh", "Cốc vũ", "Lập hạ", "Tiểu mãn", "Mang chủng",
    "Hạ chí", "Tiểu thử", "Đại thử", "Lập thu", "Xử thử", "Bạch lộ",
    "Thu phân", "Hàn lộ", "Sương giáng", "Lập đông", "Tiểu tuyết", "Đại tuyết",
    "Đông chí", "Tiểu hàn", "Đại hàn", "Lập xuân", "Vũ thủy", "Kinh trập",
  ];
  function getTietKhi(jd, timeZone) {
    const idx = ((getSunLongitude24(jd + 1, timeZone) % 24) + 24) % 24;
    return TIET_KHI[idx];
  }

  // Ngũ hành Nạp Âm (60 Hoa Giáp -> 30 cặp)
  const NAP_AM = [
    { name: "Hải Trung Kim", element: "Kim" },
    { name: "Lư Trung Hỏa", element: "Hỏa" },
    { name: "Đại Lâm Mộc", element: "Mộc" },
    { name: "Lộ Bàng Thổ", element: "Thổ" },
    { name: "Kiếm Phong Kim", element: "Kim" },
    { name: "Sơn Đầu Hỏa", element: "Hỏa" },
    { name: "Giản Hạ Thủy", element: "Thủy" },
    { name: "Thành Đầu Thổ", element: "Thổ" },
    { name: "Bạch Lạp Kim", element: "Kim" },
    { name: "Dương Liễu Mộc", element: "Mộc" },
    { name: "Tuyền Trung Thủy", element: "Thủy" },
    { name: "Ốc Thượng Thổ", element: "Thổ" },
    { name: "Tích Lịch Hỏa", element: "Hỏa" },
    { name: "Tùng Bách Mộc", element: "Mộc" },
    { name: "Trường Lưu Thủy", element: "Thủy" },
    { name: "Sa Trung Kim", element: "Kim" },
    { name: "Sơn Hạ Hỏa", element: "Hỏa" },
    { name: "Bình Địa Mộc", element: "Mộc" },
    { name: "Bích Thượng Thổ", element: "Thổ" },
    { name: "Kim Bạch Kim", element: "Kim" },
    { name: "Phúc Đăng Hỏa", element: "Hỏa" },
    { name: "Thiên Hà Thủy", element: "Thủy" },
    { name: "Đại Trạch Thổ", element: "Thổ" },
    { name: "Thoa Xuyến Kim", element: "Kim" },
    { name: "Tang Đố Mộc", element: "Mộc" },
    { name: "Đại Khê Thủy", element: "Thủy" },
    { name: "Sa Trung Thổ", element: "Thổ" },
    { name: "Thiên Thượng Hỏa", element: "Hỏa" },
    { name: "Thạch Lựu Mộc", element: "Mộc" },
    { name: "Đại Hải Thủy", element: "Thủy" },
  ];

  function getNapAm(jd) {
    const sexagenaryIdx = ((jd + 49) % 60 + 60) % 60;
    return NAP_AM[Math.floor(sexagenaryIdx / 2)];
  }

  // Nhị thập bát tú (28 sao) theo chu kỳ ngày Julian (khớp thứ trong tuần theo Ngọc Hạp Thông Thư)
  const NHI_THAP_BAT_TU = [
    { name: "Giác", full: "Giác Mộc Giao", good: true, note: "Tốt cho khai trương, cưới hỏi, xuất hành" },
    { name: "Cang", full: "Cang Kim Long", good: false, note: "Hợp cầu phúc, nên tránh cưới hỏi, động thổ" },
    { name: "Đê", full: "Đê Thổ Lạc", good: false, note: "Thường kiêng khởi công, cưới gả, đi xa" },
    { name: "Phòng", full: "Phòng Nhật Thố", good: true, note: "Đại cát: tốt cho cưới hỏi, xây dựng, giao dịch" },
    { name: "Tâm", full: "Tâm Nguyệt Hồ", good: false, note: "Sao xấu, chỉ nên làm việc nhỏ thường nhật" },
    { name: "Vĩ", full: "Vĩ Hỏa Hổ", good: true, note: "Tốt cho khởi tạo, cưới hỏi, ký kết" },
    { name: "Cơ", full: "Cơ Thủy Báo", good: true, note: "Tốt cho sửa chữa, khai trương, xuất hành" },
    { name: "Đẩu", full: "Đẩu Mộc Giải", good: true, note: "Cát tinh: tốt cho xây dựng, cầu tài, giao dịch" },
    { name: "Ngưu", full: "Ngưu Kim Ngưu", good: false, note: "Hợp việc nhỏ, nên tránh đại sự cưới hỏi" },
    { name: "Nữ", full: "Nữ Thổ Bức", good: false, note: "Không hợp động thổ, cưới gả, khai trương" },
    { name: "Hư", full: "Hư Nhật Thử", good: false, note: "Nên tránh khởi công, ký kết quan trọng" },
    { name: "Nguy", full: "Nguy Nguyệt Yến", good: false, note: "Sao hung: tránh xuất hành xa, xây dựng" },
    { name: "Thất", full: "Thất Hỏa Trư", good: true, note: "Tốt cho xây dựng, cưới hỏi, khai trương" },
    { name: "Bích", full: "Bích Thủy Dư", good: true, note: "Đại cát: thuận lợi hầu hết các việc lớn" },
    { name: "Khuê", full: "Khuê Mộc Lang", good: false, note: "Hợp học hành, nên cân nhắc khi động thổ" },
    { name: "Lâu", full: "Lâu Kim Cẩu", good: true, note: "Tốt cho cưới hỏi, cầu tài, tu tạo" },
    { name: "Vị", full: "Vị Thổ Trĩ", good: true, note: "Cát tinh: tốt cho khai trương, ký kết, xuất hành" },
    { name: "Mão", full: "Mão Nhật Kê", good: false, note: "Nên tránh khởi tạo, cưới hỏi" },
    { name: "Tất", full: "Tất Nguyệt Ô", good: true, note: "Tốt cho xây dựng, giao dịch, cưới gả" },
    { name: "Chủy", full: "Chủy Hỏa Hầu", good: false, note: "Sao xấu: hạn chế việc trọng đại" },
    { name: "Sâm", full: "Sâm Thủy Viên", good: true, note: "Tốt cho cầu tài, khai trương, xuất hành" },
    { name: "Tỉnh", full: "Tỉnh Mộc Hãn", good: true, note: "Tốt cho sửa sang, học tập, giao dịch" },
    { name: "Quỷ", full: "Quỷ Kim Dương", good: false, note: "Nên tránh cưới hỏi, xuất hành xa" },
    { name: "Liễu", full: "Liễu Thổ Chương", good: false, note: "Sao xấu: kiêng khởi công, ký kết lớn" },
    { name: "Tinh", full: "Tinh Nhật Mã", good: false, note: "Chỉ hợp việc thường nhật, tránh đại sự" },
    { name: "Trương", full: "Trương Nguyệt Lộc", good: true, note: "Đại cát: tốt cho cưới hỏi, khai trương, cầu tài" },
    { name: "Dực", full: "Dực Hỏa Xà", good: false, note: "Nên tránh cưới gả, động thổ" },
    { name: "Chẩn", full: "Chẩn Thủy Dẫn", good: true, note: "Tốt cho xuất hành, nhậm chức, ký kết" },
  ];

  function getNhiThapBatTu(jd) {
    const idx = ((jd + 11) % 28 + 28) % 28;
    return NHI_THAP_BAT_TU[idx];
  }

  // Gợi ý ngày tốt theo từng việc cụ thể (tổng hợp theo 12 Kiến Trừ, Hoàng Đạo & Nhị Thập Bát Tú)
  const TRUC_GOOD_FOR = {
    cuoiHoi: ["Mãn", "Định", "Thành", "Khai"],
    dongTho: ["Kiến", "Mãn", "Định", "Thành", "Khai"],
    xuatHanh: ["Trừ", "Định", "Thành", "Khai"],
    khaiTruong: ["Mãn", "Thành", "Khai"],
    kyKet: ["Định", "Chấp", "Thành", "Khai"],
  };
  const TRUC_BAD_FOR = {
    cuoiHoi: ["Phá", "Nguy", "Bế"],
    dongTho: ["Phá", "Nguy", "Thu", "Bế"],
    xuatHanh: ["Phá", "Nguy", "Bế"],
    khaiTruong: ["Phá", "Nguy", "Bế"],
    kyKet: ["Phá", "Nguy", "Bế"],
  };

  function getActivityAdvice(monthChiIdx, dayChiIdx, jd) {
    const truc = getTruc(monthChiIdx, dayChiIdx);
    const goodDay = isGoodDay(monthChiIdx, dayChiIdx);
    const star = getNhiThapBatTu(jd);

    const activities = [
      { key: "cuoiHoi", label: "Cưới hỏi" },
      { key: "dongTho", label: "Động thổ / Xây dựng" },
      { key: "xuatHanh", label: "Xuất hành" },
      { key: "khaiTruong", label: "Khai trương" },
      { key: "kyKet", label: "Ký hợp đồng" },
    ];

    return activities.map((act) => {
      let score = 0;
      const reasons = [];
      if (TRUC_GOOD_FOR[act.key].includes(truc)) {
        score += 1;
        reasons.push(`Trực ${truc} thuận`);
      } else if (TRUC_BAD_FOR[act.key].includes(truc)) {
        score -= 2;
        reasons.push(`Trực ${truc} kỵ`);
      }
      if (goodDay) {
        score += 1;
        reasons.push("Hoàng Đạo");
      } else {
        score -= 1;
        reasons.push("Hắc Đạo");
      }
      if (star.good) {
        score += 1;
        reasons.push(`Sao ${star.name} cát`);
      } else {
        score -= 1;
        reasons.push(`Sao ${star.name} hung`);
      }

      let status = "neutral";
      let statusLabel = "Bình thường";
      if (score >= 2) {
        status = "good";
        statusLabel = "Nên làm";
      } else if (score <= -2) {
        status = "bad";
        statusLabel = "Nên tránh";
      }
      return {
        key: act.key,
        label: act.label,
        status,
        statusLabel,
        reason: reasons.join(" · "),
      };
    });
  }

  global.LunarUtil = {
    jdFromDate,
    jdToDate,
    getSunLongitude24,
    convertSolar2Lunar,
    convertLunar2Solar,
    canChiYear,
    canChiMonth,
    canChiDay,
    goodHours,
    isGoodDay,
    getTruc,
    getTietKhi,
    getNapAm,
    getNhiThapBatTu,
    getActivityAdvice,
    CAN,
    CHI,
    CON_GIAP,
    TRUC,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = global.LunarUtil;
  }
})(typeof window !== "undefined" ? window : globalThis);
