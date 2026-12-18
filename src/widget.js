(function () {
  "use strict";
  const WEEKDAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const TZ = 7;

  function applyTheme(theme) {
    let eff = theme || "auto";
    if (eff === "auto") {
      eff = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", eff);
  }

  function render() {
    const now = new Date();
    const l = LunarUtil.convertSolar2Lunar(now.getDate(), now.getMonth() + 1, now.getFullYear(), TZ);
    const dayCC = LunarUtil.canChiDay(l.jd);
    const yearCC = LunarUtil.canChiYear(l.year);
    const monthCC = LunarUtil.canChiMonth(l.month, l.year);
    const good = LunarUtil.isGoodDay(LunarUtil.CHI.indexOf(monthCC.chi), dayCC.chiIdx);

    document.getElementById("w-weekday").textContent = WEEKDAYS[now.getDay()];
    document.getElementById("w-day").textContent = now.getDate();
    document.getElementById("w-month-year").textContent = `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`;
    document.getElementById("w-lunar").textContent = `Âm: ${l.day}/${l.month}${l.leap ? "N" : ""} · ${yearCC.can} ${yearCC.chi}`;
    document.getElementById("w-canchi").textContent = `Ngày ${dayCC.can} ${dayCC.chi} · ${good ? "Hoàng Đạo" : "Hắc Đạo"}`;
  }

  async function init() {
    const data = await window.api.getData();
    applyTheme(data.settings && data.settings.theme);
    render();
    setInterval(render, 60000);

    document.getElementById("w-close").addEventListener("click", () => window.api.toggleWidget(false));
    document.getElementById("w-open").addEventListener("click", () => window.api.showMainWindow());
    document.getElementById("widget-root").addEventListener("dblclick", () => window.api.showMainWindow());

    window.api.onDataChanged((newData) => {
      if (newData && newData.settings) applyTheme(newData.settings.theme);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
