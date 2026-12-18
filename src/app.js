(function () {
  "use strict";

  const WEEKDAY_NAMES = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const TZ = 7;

  let state = { tasks: [], notes: {}, settings: {} };
  let viewDate = new Date(); // tháng/năm đang xem lịch
  let selectedDate = new Date(); // ngày đang chọn chi tiết
  let currentView = "daily";
  let calendarMode = "month"; // "month" | "year"

  const DAILY_BACKGROUNDS = [
    "../assets/backgrounds/countryside.jpg",
    "../assets/backgrounds/lotus.jpg",
    "../assets/backgrounds/spring.jpg",
  ];

  function getChiHour(date) {
    const h = date.getHours();
    const idx = Math.floor(((h + 1) % 24) / 2);
    return LunarUtil.CHI[idx];
  }

  // ---------- Helpers ----------
  function pad2(n) { return String(n).padStart(2, "0"); }
  function ymd(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function sameDate(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function isWeekend(d) { return d.getDay() === 0 || d.getDay() === 6; }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0); }

  function getLunarInfo(d) {
    return LunarUtil.convertSolar2Lunar(d.getDate(), d.getMonth() + 1, d.getFullYear(), TZ);
  }

  function computeNextOccurrenceClient(task, afterDate) {
    const base = new Date(afterDate.getTime());
    const due = new Date(task.dueAt);
    const result = new Date(due.getTime());
    switch (task.repeat) {
      case "daily":
        while (result.getTime() <= base.getTime()) result.setDate(result.getDate() + 1);
        return result.toISOString();
      case "weekly":
        while (result.getTime() <= base.getTime()) result.setDate(result.getDate() + 7);
        return result.toISOString();
      case "monthly":
        while (result.getTime() <= base.getTime()) result.setMonth(result.getMonth() + 1);
        return result.toISOString();
      case "yearly":
        while (result.getTime() <= base.getTime()) result.setFullYear(result.getFullYear() + 1);
        return result.toISOString();
      case "yearly-lunar": {
        if (!task.lunar) return null;
        let year = base.getFullYear();
        const hh = due.getHours(), mm = due.getMinutes();
        for (let i = 0; i < 5; i++) {
          const solar = LunarUtil.convertLunar2Solar(task.lunar.day, task.lunar.month, year + i, 0, TZ);
          if (!solar) continue;
          const candidate = new Date(solar.year, solar.month - 1, solar.day, hh, mm, 0);
          if (candidate.getTime() > base.getTime()) return candidate.toISOString();
        }
        return null;
      }
      default:
        return null;
    }
  }

  function tasksOnDate(d) {
    const key = ymd(d);
    return state.tasks.filter((t) => t.dueAt && ymd(new Date(t.dueAt)) === key);
  }

  // ---------- Theme ----------
  function applyTheme() {
    const theme = state.settings.theme || "auto";
    let effective = theme;
    if (theme === "auto") {
      effective = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", effective);
  }

  // ---------- Rendering: Calendar ----------
  function renderMonthTitle() {
    const el = document.getElementById("month-title");
    if (calendarMode === "year") {
      el.textContent = `Năm ${viewDate.getFullYear()}`;
    } else {
      el.textContent = `Tháng ${viewDate.getMonth() + 1} năm ${viewDate.getFullYear()}`;
    }
  }

  function setCalendarMode(mode) {
    calendarMode = mode;
    document.getElementById("mode-month-btn").classList.toggle("active", mode === "month");
    document.getElementById("mode-year-btn").classList.toggle("active", mode === "year");
    document.getElementById("month-view-body").style.display = mode === "month" ? "grid" : "none";
    document.getElementById("year-view-body").style.display = mode === "year" ? "block" : "none";
    if (mode === "year") renderYearCalendar();
    else renderCalendar();
  }

  function renderYearCalendar() {
    renderMonthTitle();
    const grid = document.getElementById("year-grid");
    grid.innerHTML = "";
    const year = viewDate.getFullYear();
    const today = new Date();

    for (let m = 0; m < 12; m++) {
      const card = document.createElement("div");
      card.className = "mini-month";
      const first = new Date(year, m, 1);
      const startWd = first.getDay();
      const startDate = new Date(year, m, 1 - startWd);

      let daysHtml = "";
      for (let i = 0; i < 42; i++) {
        const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
        const isOther = d.getMonth() !== m;
        const lunar = getLunarInfo(d);
        const hasHoliday =
          HolidayUtil.getSolarHoliday(d.getDate(), d.getMonth() + 1).length > 0 ||
          HolidayUtil.getLunarHoliday(lunar.day, lunar.month, lunar.leap).length > 0;
        const cls = [
          "mini-day",
          isOther ? "other" : "",
          isWeekend(d) ? "weekend" : "",
          hasHoliday && !isOther ? "holiday" : "",
          sameDate(d, today) ? "today" : "",
        ]
          .filter(Boolean)
          .join(" ");
        daysHtml += `<div class="${cls}">${d.getDate()}</div>`;
      }

      card.innerHTML = `
        <div class="mini-month-title">Tháng ${m + 1}</div>
        <div class="mini-weekdays"><div>C</div><div>2</div><div>3</div><div>4</div><div>5</div><div>6</div><div>7</div></div>
        <div class="mini-days">${daysHtml}</div>
      `;
      card.addEventListener("click", () => {
        viewDate = new Date(year, m, 1);
        setCalendarMode("month");
      });
      grid.appendChild(card);
    }
  }

  function renderCalendar() {
    renderMonthTitle();
    const grid = document.getElementById("calendar-grid");
    grid.innerHTML = "";

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startWeekday = firstOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startWeekday);

    const today = new Date();

    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const cell = document.createElement("div");
      cell.className = "day-cell";
      if (cellDate.getMonth() !== month) cell.classList.add("other-month");
      if (isWeekend(cellDate)) cell.classList.add("weekend");
      if (sameDate(cellDate, today)) cell.classList.add("today");
      if (sameDate(cellDate, selectedDate)) cell.classList.add("selected");

      const lunar = getLunarInfo(cellDate);
      const solarHolidays = HolidayUtil.getSolarHoliday(cellDate.getDate(), cellDate.getMonth() + 1);
      const lunarHolidays = HolidayUtil.getLunarHoliday(lunar.day, lunar.month, lunar.leap);
      const allHolidays = solarHolidays.concat(lunarHolidays);
      const note = state.notes[ymd(cellDate)];
      const tasks = tasksOnDate(cellDate);

      const lunarLabel = lunar.day === 1 ? `${lunar.day}/${lunar.month}${lunar.leap ? "N" : ""}` : String(lunar.day);

      cell.innerHTML = `
        <span class="solar-num">${cellDate.getDate()}</span>
        <span class="lunar-num${lunar.day === 1 ? " first-day" : ""}">${lunarLabel}</span>
        <div class="badges">
          ${note ? '<span class="dot dot-note" title="Có ghi chú"></span>' : ""}
          ${tasks.length ? '<span class="dot dot-task" title="Có nhắc việc"></span>' : ""}
          ${allHolidays.length ? '<span class="dot dot-holiday" title="Ngày lễ"></span>' : ""}
        </div>
        ${allHolidays.length ? `<span class="holiday-icon">${allHolidays[0].icon}</span>` : ""}
      `;
      cell.addEventListener("click", () => selectDay(cellDate));
      grid.appendChild(cell);
    }
  }

  function renderDetailInto(panel) {
    if (!panel) return;
    const d = selectedDate;
    const lunar = getLunarInfo(d);
    const yearCC = LunarUtil.canChiYear(lunar.year);
    const monthCC = LunarUtil.canChiMonth(lunar.month, lunar.year);
    const dayCC = LunarUtil.canChiDay(lunar.jd);
    const tietKhi = LunarUtil.getTietKhi(lunar.jd, TZ);
    const monthChiIdx = CHI_INDEX(monthCC.chi);
    const truc = LunarUtil.getTruc(monthChiIdx, dayCC.chiIdx);
    const isGoodDay = LunarUtil.isGoodDay(monthChiIdx, dayCC.chiIdx);
    const hours = LunarUtil.goodHours(dayCC.chiIdx);
    const napAm = LunarUtil.getNapAm(lunar.jd);
    const star28 = LunarUtil.getNhiThapBatTu(lunar.jd);
    const advice = LunarUtil.getActivityAdvice(monthChiIdx, dayCC.chiIdx, lunar.jd);

    const solarHolidays = HolidayUtil.getSolarHoliday(d.getDate(), d.getMonth() + 1);
    const lunarHolidays = HolidayUtil.getLunarHoliday(lunar.day, lunar.month, lunar.leap);
    const allHolidays = solarHolidays.concat(lunarHolidays);

    const noteKey = ymd(d);
    const noteVal = state.notes[noteKey] || "";
    const dayTasks = tasksOnDate(d);

    panel.innerHTML = `
      <div class="dd-header">
        <div class="dd-weekday">${WEEKDAY_NAMES[d.getDay()]}</div>
        <div class="dd-date">${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}</div>
        <div class="dd-lunar">Âm lịch: ${lunar.day}/${lunar.month}${lunar.leap ? " (nhuận)" : ""}/${lunar.year} — ${yearCC.can} ${yearCC.chi} (${yearCC.conGiap})</div>
      </div>

      ${allHolidays.length ? `<div class="dd-section">${allHolidays.map((h) => `<div class="holiday-chip">${h.icon} ${h.name}</div>`).join("")}</div>` : ""}

      <div class="dd-section">
        <h4>Can Chi, Ngũ hành &amp; Tiết khí</h4>
        <div class="pill-row">
          <span class="pill">Năm: ${yearCC.can} ${yearCC.chi}</span>
          <span class="pill">Tháng: ${monthCC.can} ${monthCC.chi}</span>
          <span class="pill">Ngày: ${dayCC.can} ${dayCC.chi}</span>
          <span class="pill">Nạp âm: ${napAm.name} (${napAm.element})</span>
          <span class="pill">Tiết khí: ${tietKhi}</span>
        </div>
      </div>

      <div class="dd-section">
        <h4>Trực, Nhị thập bát tú &amp; Hoàng đạo</h4>
        <div class="pill-row">
          <span class="pill ${["Kiến","Trừ","Mãn","Bình","Định","Thành","Khai"].includes(truc) ? "good" : "warn"}">Trực ${truc}</span>
          <span class="pill ${isGoodDay ? "good" : "warn"}">${isGoodDay ? "Ngày Hoàng Đạo" : "Ngày Hắc Đạo"}</span>
          <span class="pill ${star28.good ? "good" : "warn"}" title="${escapeHtml(star28.note)}">Sao ${star28.full} (${star28.good ? "Cát" : "Hung"})</span>
        </div>
      </div>

      <div class="dd-section">
        <h4>Gợi ý theo việc (tham khảo)</h4>
        <div class="advice-list">
          ${advice
            .map(
              (a) => `
            <div class="advice-row">
              <div>
                <div class="advice-title">${a.label}</div>
                <div class="advice-reason">${escapeHtml(a.reason)}</div>
              </div>
              <span class="advice-badge ${a.status}">${a.statusLabel}</span>
            </div>`
            )
            .join("")}
        </div>
      </div>

      <div class="dd-section">
        <h4>Giờ hoàng đạo (tham khảo)</h4>
        <div class="hour-grid">
          ${hours.map((h) => `<div class="hour-chip ${h.good ? "good" : "bad"}">${h.chi}<br>${h.range}</div>`).join("")}
        </div>
        <div class="disclaimer">* Thông tin Trực (12 Kiến Trừ), Nhị Thập Bát Tú, Ngũ hành Nạp Âm và ngày/giờ hoàng đạo tham khảo theo Ngọc Hạp Thông Thư dân gian, chỉ mang tính tham khảo.</div>
      </div>

      <div class="dd-section">
        <h4>Ghi chú</h4>
        <textarea class="dd-note-area" placeholder="Ghi chú cho ngày này...">${escapeHtml(noteVal)}</textarea>
      </div>

      <div class="dd-section">
        <h4>Nhắc việc trong ngày</h4>
        <div class="dd-tasks-mini">
          ${dayTasks.length ? dayTasks.map((t) => `<div class="dd-task-mini"><span>${escapeHtml(t.title)}</span><span>${formatTime(new Date(t.dueAt))}</span></div>`).join("") : '<div class="muted">Chưa có nhắc việc nào.</div>'}
        </div>
        <button class="btn-secondary dd-add-task-btn" style="margin-top:8px;width:100%">+ Thêm nhắc việc cho ngày này</button>
      </div>
    `;

    const noteArea = panel.querySelector(".dd-note-area");
    let noteTimer = null;
    noteArea.addEventListener("input", () => {
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        const val = noteArea.value;
        if (val.trim()) state.notes[noteKey] = val;
        else delete state.notes[noteKey];
        window.api.saveNotes(state.notes);
        renderCalendar();
      }, 400);
    });

    panel.querySelector(".dd-add-task-btn").addEventListener("click", () => openTaskModal(null, d));
  }

  function renderDayDetail() {
    renderDetailInto(document.getElementById("day-detail"));
    renderDetailInto(document.getElementById("daily-side-panel"));
  }

  function updateDailyClock() {
    const now = new Date();
    const clockEl = document.getElementById("daily-clock");
    const chiEl = document.getElementById("daily-chi-hour");
    if (clockEl) clockEl.textContent = formatTime(now);
    if (chiEl) chiEl.textContent = `Giờ ${getChiHour(now)}`;
  }

  function renderDailyView() {
    const d = selectedDate;
    const now = new Date();
    const lunar = getLunarInfo(d);
    const yearCC = LunarUtil.canChiYear(lunar.year);
    const monthCC = LunarUtil.canChiMonth(lunar.month, lunar.year);
    const dayCC = LunarUtil.canChiDay(lunar.jd);
    const tietKhi = LunarUtil.getTietKhi(lunar.jd, TZ);
    const isGoodDay = LunarUtil.isGoodDay(CHI_INDEX(monthCC.chi), dayCC.chiIdx);
    const hours = LunarUtil.goodHours(dayCC.chiIdx);

    const bgIdx = (Number(state.settings.dailyBgIndex) || 0) % DAILY_BACKGROUNDS.length;
    document.getElementById("daily-bg").src = DAILY_BACKGROUNDS[bgIdx];
    document.getElementById("daily-today-num").textContent = now.getDate();
    document.getElementById("daily-month-label").textContent = `Tháng ${d.getMonth() + 1}-${d.getFullYear()} ▾`;

    const solarNumEl = document.getElementById("daily-solar-num");
    solarNumEl.textContent = d.getDate();

    const solarHolidays = HolidayUtil.getSolarHoliday(d.getDate(), d.getMonth() + 1);
    const lunarHolidays = HolidayUtil.getLunarHoliday(lunar.day, lunar.month, lunar.leap);
    const allHolidays = solarHolidays.concat(lunarHolidays);
    solarNumEl.classList.toggle("sunday", d.getDay() === 0 || allHolidays.length > 0);

    document.getElementById("daily-weekday").textContent = WEEKDAY_NAMES[d.getDay()];

    const holidayPill = document.getElementById("daily-holiday-pill");
    if (allHolidays.length) {
      holidayPill.style.display = "inline-block";
      holidayPill.textContent = allHolidays.map((h) => h.name).join(" · ");
    } else {
      holidayPill.style.display = "none";
    }

    const quote = QuoteUtil.getQuoteForDate(d);
    document.getElementById("daily-quote-text").textContent = quote.text;
    document.getElementById("daily-quote-author").textContent = quote.author;

    updateDailyClock();
    document.getElementById("daily-good-hours-short").textContent = hours
      .filter((h) => h.good)
      .map((h) => h.chi)
      .join(", ");

    document.getElementById("daily-lunar-day").textContent = lunar.day;
    document.getElementById("daily-lunar-month").textContent = `THÁNG ${lunar.month}${lunar.leap ? " (NHUẬN)" : ""}`;
    const statusEl = document.getElementById("daily-day-status");
    statusEl.classList.toggle("bad", !isGoodDay);
    document.getElementById("daily-day-status-text").textContent = isGoodDay ? "Ngày Hoàng Đạo" : "Ngày Hắc Đạo";

    document.getElementById("daily-cc-year").textContent = `Năm ${yearCC.can} ${yearCC.chi}`;
    document.getElementById("daily-cc-month").textContent = `Tháng ${monthCC.can} ${monthCC.chi}`;
    document.getElementById("daily-cc-day").textContent = `Ngày ${dayCC.can} ${dayCC.chi}`;
    document.getElementById("daily-tiet-khi").textContent = `Tiết: ${tietKhi}`;
  }

  function selectDay(d) {
    selectedDate = d;
    if (d.getMonth() !== viewDate.getMonth() || d.getFullYear() !== viewDate.getFullYear()) {
      viewDate = new Date(d.getFullYear(), d.getMonth(), 1);
    }
    renderCalendar();
    renderDayDetail();
    renderDailyView();
    const lunar = getLunarInfo(d);
    const holidays = HolidayUtil.getSolarHoliday(d.getDate(), d.getMonth() + 1).concat(
      HolidayUtil.getLunarHoliday(lunar.day, lunar.month, lunar.leap)
    );
    maybeCelebrate(d, lunar, holidays);
  }

  function CHI_INDEX(name) { return LunarUtil.CHI.indexOf(name); }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function formatTime(d) { return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }

  // ---------- Tasks view ----------
  function renderTasksList() {
    const container = document.getElementById("tasks-list");
    const filter = document.getElementById("task-filter").value;
    const priorityFilter = document.getElementById("task-priority-filter").value;
    const query = document.getElementById("task-search").value.trim().toLowerCase();
    const now = new Date();
    let list = state.tasks.slice();

    if (filter === "upcoming") list = list.filter((t) => !t.done);
    else if (filter === "done") list = list.filter((t) => t.done);

    if (priorityFilter !== "all") {
      list = list.filter((t) => (t.priority || "normal") === priorityFilter);
    }
    if (query) {
      list = list.filter(
        (t) =>
          (t.title && t.title.toLowerCase().includes(query)) ||
          (t.note && t.note.toLowerCase().includes(query))
      );
    }

    list.sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));

    if (!list.length) {
      container.innerHTML = '<div class="empty-state">Không có nhắc việc nào phù hợp.</div>';
      return;
    }

    const repeatLabel = { daily: "Hằng ngày", weekly: "Hằng tuần", monthly: "Hằng tháng", yearly: "Hằng năm", "yearly-lunar": "Hằng năm (âm)" };

    container.innerHTML = list
      .map((t) => {
        const due = new Date(t.dueAt);
        const overdue = !t.done && due.getTime() < now.getTime() && t.repeat === "none";
        return `
        <div class="task-card priority-${t.priority || "normal"} ${t.done ? "done" : ""}" data-id="${t.id}">
          <div class="task-check ${t.done ? "checked" : ""}" data-action="toggle">${t.done ? "✓" : ""}</div>
          <div class="task-main" data-action="edit">
            <div class="task-title ${t.done ? "done" : ""}">${escapeHtml(t.title)}</div>
            <div class="task-meta">${overdue ? "⚠️ Quá hạn — " : ""}${due.toLocaleDateString("vi-VN")} ${formatTime(due)}${t.note ? " · " + escapeHtml(t.note) : ""}</div>
          </div>
          ${t.repeat !== "none" ? `<span class="task-repeat-badge">${repeatLabel[t.repeat] || ""}</span>` : ""}
        </div>`;
      })
      .join("");

    container.querySelectorAll(".task-card").forEach((card) => {
      const id = card.getAttribute("data-id");
      card.querySelector('[data-action="toggle"]').addEventListener("click", (ev) => {
        ev.stopPropagation();
        toggleTaskDone(id);
      });
      card.querySelector('[data-action="edit"]').addEventListener("click", () => {
        const task = state.tasks.find((t) => t.id === id);
        if (task) openTaskModal(task);
      });
    });
  }

  function toggleTaskDone(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    if (task.repeat && task.repeat !== "none" && !task.done) {
      const next = computeNextOccurrenceClient(task, new Date());
      if (next) task.dueAt = next;
      else task.done = true;
    } else {
      task.done = !task.done;
    }
    persistTasks();
  }

  function persistTasks() {
    window.api.saveTasks(state.tasks);
    renderTasksList();
    renderCalendar();
    if (currentView === "calendar") renderDayDetail();
  }

  // ---------- Task modal ----------
  function openTaskModal(task, presetDate) {
    const overlay = document.getElementById("task-modal-overlay");
    document.getElementById("task-modal-title").textContent = task ? "Sửa nhắc việc" : "Thêm nhắc việc";
    document.getElementById("task-id").value = task ? task.id : "";
    document.getElementById("task-title").value = task ? task.title : "";
    document.getElementById("task-note").value = task ? task.note || "" : "";
    const d = task ? new Date(task.dueAt) : presetDate ? new Date(presetDate) : new Date();
    if (!task) d.setMinutes(0);
    document.getElementById("task-date").value = ymd(d);
    document.getElementById("task-time").value = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    document.getElementById("task-repeat").value = task ? task.repeat : "none";
    document.getElementById("task-priority").value = task ? task.priority || "normal" : "normal";
    document.getElementById("task-delete-btn").style.visibility = task ? "visible" : "hidden";
    overlay.classList.add("open");
  }

  function closeTaskModal() {
    document.getElementById("task-modal-overlay").classList.remove("open");
  }

  function saveTaskFromModal() {
    const id = document.getElementById("task-id").value;
    const title = document.getElementById("task-title").value.trim();
    if (!title) {
      document.getElementById("task-title").focus();
      return;
    }
    const note = document.getElementById("task-note").value.trim();
    const [yy, mm, dd] = document.getElementById("task-date").value.split("-").map(Number);
    const [hh, min] = document.getElementById("task-time").value.split(":").map(Number);
    const repeat = document.getElementById("task-repeat").value;
    const priority = document.getElementById("task-priority").value;
    const dueDate = new Date(yy, mm - 1, dd, hh || 0, min || 0, 0);

    let lunarAnchor = null;
    if (repeat === "yearly-lunar") {
      const l = LunarUtil.convertSolar2Lunar(dd, mm, yy, TZ);
      lunarAnchor = { day: l.day, month: l.month };
    }

    if (id) {
      const task = state.tasks.find((t) => t.id === id);
      if (task) {
        Object.assign(task, { title, note, dueAt: dueDate.toISOString(), repeat, priority, lunar: lunarAnchor, done: false });
      }
    } else {
      state.tasks.push({
        id: "t" + Date.now() + Math.random().toString(36).slice(2, 7),
        title, note, dueAt: dueDate.toISOString(), repeat, priority, lunar: lunarAnchor, done: false, createdAt: new Date().toISOString(),
      });
    }
    persistTasks();
    closeTaskModal();
  }

  function deleteTaskFromModal() {
    const id = document.getElementById("task-id").value;
    state.tasks = state.tasks.filter((t) => t.id !== id);
    persistTasks();
    closeTaskModal();
  }

  // ---------- Convert view ----------
  function bindConvertView() {
    document.getElementById("s2l-btn").addEventListener("click", () => {
      const dd = Number(document.getElementById("s2l-d").value);
      const mm = Number(document.getElementById("s2l-m").value);
      const yy = Number(document.getElementById("s2l-y").value);
      const out = document.getElementById("s2l-result");
      if (!dd || !mm || !yy) { out.textContent = "Vui lòng nhập đủ ngày/tháng/năm."; return; }
      const l = LunarUtil.convertSolar2Lunar(dd, mm, yy, TZ);
      const cc = LunarUtil.canChiDay(l.jd);
      const ccY = LunarUtil.canChiYear(l.year);
      out.textContent = `${dd}/${mm}/${yy} (dương) → ${l.day}/${l.month}${l.leap ? " (nhuận)" : ""}/${l.year} (âm) — Ngày ${cc.can} ${cc.chi}, Năm ${ccY.can} ${ccY.chi} (${ccY.conGiap})`;
    });
    document.getElementById("l2s-btn").addEventListener("click", () => {
      const dd = Number(document.getElementById("l2s-d").value);
      const mm = Number(document.getElementById("l2s-m").value);
      const yy = Number(document.getElementById("l2s-y").value);
      const leap = document.getElementById("l2s-leap").checked ? 1 : 0;
      const out = document.getElementById("l2s-result");
      if (!dd || !mm || !yy) { out.textContent = "Vui lòng nhập đủ ngày/tháng/năm."; return; }
      const s = LunarUtil.convertLunar2Solar(dd, mm, yy, leap, TZ);
      if (!s) { out.textContent = "Ngày âm lịch không hợp lệ (có thể tháng nhuận không tồn tại trong năm này)."; return; }
      out.textContent = `${dd}/${mm}${leap ? " (nhuận)" : ""}/${yy} (âm) → ${s.day}/${s.month}/${s.year} (dương)`;
    });
  }

  // ---------- Settings view ----------
  function renderSettings() {
    document.getElementById("setting-theme").value = state.settings.theme || "auto";
    document.getElementById("setting-widget").checked = !!state.settings.showWidget;
    document.getElementById("setting-startup").checked = !!state.settings.launchAtStartup;
    document.getElementById("setting-minimize-tray").checked = state.settings.minimizeToTray !== false;
    document.getElementById("setting-auto-update").checked = state.settings.autoCheckUpdate !== false;
    document.getElementById("setting-update-repo").value = state.settings.updateRepo || "baolevan-cyber/lich-van-nien";
    window.api.getVersion().then((v) => {
      document.getElementById("app-version").textContent = v;
      const inline = document.getElementById("app-version-inline");
      if (inline) inline.textContent = v;
    });
  }

  let pendingUpdateInfo = null;

  function openUpdateModal(info) {
    pendingUpdateInfo = info;
    document.getElementById("update-modal-title").textContent = `Có phiên bản mới v${info.latestVersion}!`;
    const sizeText = info.patchUrl && info.patchSize
      ? ` · Gói cập nhật nhanh ${(info.patchSize / 1024).toFixed(1)} KB`
      : info.downloadUrl && info.assetSize
      ? ` · Bộ cài ${(info.assetSize / 1048576).toFixed(1)} MB`
      : "";
    document.getElementById("update-version-info").textContent =
      `Phiên bản hiện tại: v${info.currentVersion} → Phiên bản mới: v${info.latestVersion}${sizeText}`;
    document.getElementById("update-notes").textContent = info.notes ? info.notes.trim() : "Cập nhật cải tiến và sửa lỗi.";
    document.getElementById("update-progress-wrap").style.display = "none";
    document.getElementById("update-progress-fill").style.width = "0%";
    const installBtn = document.getElementById("update-install-btn");
    installBtn.disabled = false;
    installBtn.textContent = info.patchUrl
      ? "Cập nhật nhanh ngay"
      : info.downloadUrl
      ? "Tải & Cập nhật ngay"
      : "Mở trang tải về";
    document.getElementById("update-modal-overlay").classList.add("open");
  }

  function handleUpdateResult(res, silentIfLatest) {
    const statusEl = document.getElementById("update-status-text");
    if (!res) return;
    if (res.error) {
      if (statusEl) statusEl.textContent = "Lỗi kiểm tra cập nhật: " + res.error;
      if (!silentIfLatest) showToast("Kiểm tra cập nhật", res.error);
      return;
    }
    if (res.hasUpdate) {
      if (statusEl) statusEl.textContent = `Có bản cập nhật mới: v${res.latestVersion}`;
      openUpdateModal(res);
    } else {
      if (statusEl) statusEl.textContent = `Bạn đang dùng phiên bản mới nhất (v${res.currentVersion}).`;
      if (!silentIfLatest) showToast("Đã là bản mới nhất", `Phiên bản hiện tại: v${res.currentVersion}`);
    }
  }

  function bindSettingsView() {
    document.getElementById("setting-theme").addEventListener("change", (e) => {
      state.settings.theme = e.target.value;
      window.api.saveSettings({ theme: e.target.value });
      applyTheme();
    });
    document.getElementById("setting-widget").addEventListener("change", (e) => {
      state.settings.showWidget = e.target.checked;
      window.api.saveSettings({ showWidget: e.target.checked });
    });
    document.getElementById("setting-startup").addEventListener("change", (e) => {
      state.settings.launchAtStartup = e.target.checked;
      window.api.saveSettings({ launchAtStartup: e.target.checked });
    });
    document.getElementById("setting-minimize-tray").addEventListener("change", (e) => {
      state.settings.minimizeToTray = e.target.checked;
      window.api.saveSettings({ minimizeToTray: e.target.checked });
    });
    document.getElementById("setting-auto-update").addEventListener("change", (e) => {
      state.settings.autoCheckUpdate = e.target.checked;
      window.api.saveSettings({ autoCheckUpdate: e.target.checked });
    });
    document.getElementById("setting-update-repo").addEventListener("change", (e) => {
      const repo = e.target.value.trim();
      state.settings.updateRepo = repo;
      window.api.saveSettings({ updateRepo: repo });
    });
    document.getElementById("check-update-btn").addEventListener("click", async () => {
      const btn = document.getElementById("check-update-btn");
      const statusEl = document.getElementById("update-status-text");
      btn.disabled = true;
      btn.textContent = "Đang kiểm tra...";
      if (statusEl) statusEl.textContent = "Đang kết nối GitHub Releases...";
      const res = await window.api.checkForUpdates();
      btn.disabled = false;
      btn.textContent = "Kiểm tra cập nhật";
      handleUpdateResult(res, false);
    });
    document.getElementById("export-data-btn").addEventListener("click", async () => {
      const res = await window.api.exportData();
      if (res && !res.canceled) {
        showToast("Đã xuất sao lưu", "Lưu thành công tại " + res.filePath);
      }
    });
    document.getElementById("import-data-btn").addEventListener("click", async () => {
      const res = await window.api.importData();
      if (!res || res.canceled) return;
      if (res.error) {
        showToast("Lỗi nhập sao lưu", res.error);
      } else {
        showToast("Đã phục hồi dữ liệu", `Đã nạp ${res.tasksCount} nhắc việc và ${res.notesCount} ghi chú.`);
      }
    });
  }

  // ---------- View switching ----------
  function switchView(view) {
    currentView = view;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById("view-" + view).classList.add("active");
    document.querySelectorAll(".rail-btn[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    if (view === "tasks") renderTasksList();
    if (view === "settings") renderSettings();
  }

  // ---------- Export PNG ----------
  async function exportMonthToPng() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const w = 1400;
    const h = 980;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    ctx.fillStyle = isDark ? "#131225" : "#eef0fb";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = isDark ? "#ecebf7" : "#1c1c2e";
    ctx.font = "bold 36px Segoe UI, Arial, sans-serif";
    ctx.fillText(`Lịch Vạn Niên — Tháng ${month + 1} năm ${year}`, 48, 64);

    const weekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
    const startX = 48;
    const startY = 120;
    const cellW = (w - 96 - 6 * 12) / 7;
    const cellH = (h - 160 - 5 * 12) / 6;

    ctx.font = "bold 18px Segoe UI, Arial, sans-serif";
    weekdays.forEach((wd, i) => {
      ctx.fillStyle = i === 0 || i === 6 ? "#e5484d" : isDark ? "#9795b8" : "#6b6b84";
      ctx.fillText(wd, startX + i * (cellW + 12) + cellW / 2 - 12, startY - 14);
    });

    const firstOfMonth = new Date(year, month, 1);
    const gridStart = new Date(year, month, 1 - firstOfMonth.getDay());
    const today = new Date();

    for (let i = 0; i < 42; i++) {
      const col = i % 7;
      const row = Math.floor(i / 7);
      const x = startX + col * (cellW + 12);
      const y = startY + row * (cellH + 12);
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const inMonth = d.getMonth() === month;
      const lunar = getLunarInfo(d);
      const isToday = sameDate(d, today);

      ctx.globalAlpha = inMonth ? 1 : 0.35;
      ctx.fillStyle = isDark ? "#1b1a33" : "#ffffff";
      ctx.strokeStyle = isToday ? "#ff8a3d" : isDark ? "#2d2b52" : "#e1e3f3";
      ctx.lineWidth = isToday ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, cellW, cellH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isWeekend(d) ? "#e5484d" : isDark ? "#ecebf7" : "#1c1c2e";
      ctx.font = "bold 26px Segoe UI, Arial, sans-serif";
      ctx.fillText(String(d.getDate()), x + 14, y + 36);

      ctx.fillStyle = lunar.day === 1 ? (isDark ? "#9c8bff" : "#6d5bd0") : isDark ? "#9795b8" : "#6b6b84";
      ctx.font = (lunar.day === 1 ? "bold " : "") + "15px Segoe UI, Arial, sans-serif";
      const lText = lunar.day === 1 ? `${lunar.day}/${lunar.month}${lunar.leap ? "N" : ""}` : String(lunar.day);
      ctx.fillText(lText, x + 14, y + 60);

      const holidays = HolidayUtil.getSolarHoliday(d.getDate(), d.getMonth() + 1).concat(
        HolidayUtil.getLunarHoliday(lunar.day, lunar.month, lunar.leap)
      );
      if (holidays.length) {
        ctx.fillStyle = "#e5484d";
        ctx.font = "13px Segoe UI, Arial, sans-serif";
        const label = holidays[0].name.slice(0, 22);
        ctx.fillText(label, x + 14, y + cellH - 14);
      }
    }
    ctx.globalAlpha = 1;

    const dataUrl = canvas.toDataURL("image/png");
    const res = await window.api.saveCalendarPng(dataUrl, `lich-thang-${month + 1}-${year}.png`);
    if (res && !res.canceled) {
      showToast("Đã xuất ảnh lịch", "Lưu thành công tại " + res.filePath);
    }
  }

  // ---------- Toasts ----------
  function showToast(title, body, taskId) {
    const stack = document.getElementById("toast-stack");
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<strong>${escapeHtml(title)}</strong><small>${escapeHtml(body || "")}</small>`;
    if (taskId) {
      const actions = document.createElement("div");
      actions.className = "toast-actions";
      [5, 15, 30].forEach((mins) => {
        const btn = document.createElement("button");
        btn.className = "toast-btn";
        btn.textContent = `Báo lại ${mins}p`;
        btn.addEventListener("click", async () => {
          await window.api.snoozeTask(taskId, mins);
          el.remove();
        });
        actions.appendChild(btn);
      });
      el.appendChild(actions);
    }
    stack.appendChild(el);
    setTimeout(() => {
      if (!el.isConnected) return;
      el.style.transition = "opacity .3s ease";
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 320);
    }, taskId ? 12000 : 6000);
  }

  // ---------- Celebration effect (Tết / ngày lễ lớn) ----------
  const fxCanvas = document.getElementById("fx-canvas");
  const fxCtx = fxCanvas.getContext("2d");
  function resizeCanvas() { fxCanvas.width = window.innerWidth; fxCanvas.height = window.innerHeight; }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function maybeCelebrate(date, lunar, holidays) {
    const isTet = lunar.month === 1 && lunar.day <= 3 && !lunar.leap;
    const isBigHoliday = holidays.some((h) => /Tết|Giao thừa/i.test(h.name));
    if (isTet || isBigHoliday) burstConfetti();
  }

  function burstConfetti() {
    const colors = ["#e5484d", "#ffd166", "#6d5bd0", "#2fb6a3", "#ff8a3d"];
    const particles = Array.from({ length: 90 }, () => ({
      x: fxCanvas.width / 2 + (Math.random() - 0.5) * 200,
      y: -10 - Math.random() * 100,
      vx: (Math.random() - 0.5) * 4,
      vy: 2 + Math.random() * 3,
      size: 4 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
    }));
    let frame = 0;
    function tick() {
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      frame++;
      let alive = false;
      particles.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.rot += p.vr;
        if (p.y < fxCanvas.height + 20) alive = true;
        fxCtx.save();
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rot);
        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        fxCtx.restore();
      });
      if (alive && frame < 220) requestAnimationFrame(tick);
      else fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    }
    tick();
  }

  // ---------- Event bindings ----------
  function bindGlobalEvents() {
    document.querySelectorAll(".rail-btn[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.getElementById("theme-toggle").addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      state.settings.theme = next;
      window.api.saveSettings({ theme: next });
      applyTheme();
    });

    document.getElementById("prev-month").addEventListener("click", () => {
      if (calendarMode === "year") {
        viewDate = new Date(viewDate.getFullYear() - 1, viewDate.getMonth(), 1);
        renderYearCalendar();
      } else {
        viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
        renderCalendar();
      }
    });
    document.getElementById("next-month").addEventListener("click", () => {
      if (calendarMode === "year") {
        viewDate = new Date(viewDate.getFullYear() + 1, viewDate.getMonth(), 1);
        renderYearCalendar();
      } else {
        viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
        renderCalendar();
      }
    });
    document.getElementById("mode-month-btn").addEventListener("click", () => setCalendarMode("month"));
    document.getElementById("mode-year-btn").addEventListener("click", () => setCalendarMode("year"));
    document.getElementById("export-png-btn").addEventListener("click", exportMonthToPng);
    document.getElementById("print-cal-btn").addEventListener("click", () => {
      if (calendarMode !== "month") setCalendarMode("month");
      window.print();
    });

    document.getElementById("today-btn").addEventListener("click", () => {
      if (calendarMode === "year") setCalendarMode("month");
      selectDay(new Date());
    });
    document.getElementById("jump-date").addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const m = e.target.value.trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (!m) { e.target.style.borderColor = "var(--red)"; return; }
      const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
      e.target.style.borderColor = "";
      e.target.value = "";
      if (calendarMode === "year") setCalendarMode("month");
      selectDay(d);
    });

    document.getElementById("add-task-btn").addEventListener("click", () => openTaskModal(null, selectedDate));
    document.getElementById("task-filter").addEventListener("change", renderTasksList);
    document.getElementById("task-priority-filter").addEventListener("change", renderTasksList);
    document.getElementById("task-search").addEventListener("input", renderTasksList);

    document.getElementById("task-save-btn").addEventListener("click", saveTaskFromModal);
    document.getElementById("task-cancel-btn").addEventListener("click", closeTaskModal);
    document.getElementById("task-delete-btn").addEventListener("click", deleteTaskFromModal);
    document.getElementById("task-modal-overlay").addEventListener("click", (e) => {
      if (e.target.id === "task-modal-overlay") closeTaskModal();
    });

    // Daily view bindings
    document.getElementById("daily-prev-day").addEventListener("click", () => {
      selectDay(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() - 1));
    });
    document.getElementById("daily-next-day").addEventListener("click", () => {
      selectDay(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() + 1));
    });
    document.getElementById("daily-today-btn").addEventListener("click", () => selectDay(new Date()));
    document.getElementById("daily-open-month-btn").addEventListener("click", () => switchView("calendar"));
    document.getElementById("daily-month-label").addEventListener("click", () => switchView("calendar"));
    document.getElementById("daily-add-task-btn").addEventListener("click", () => openTaskModal(null, selectedDate));
    document.getElementById("daily-bg-btn").addEventListener("click", () => {
      const nextIdx = ((Number(state.settings.dailyBgIndex) || 0) + 1) % DAILY_BACKGROUNDS.length;
      state.settings.dailyBgIndex = nextIdx;
      window.api.saveSettings({ dailyBgIndex: nextIdx });
      document.getElementById("daily-bg").src = DAILY_BACKGROUNDS[nextIdx];
    });

    bindConvertView();
    bindSettingsView();

    // Update modal bindings
    document.getElementById("update-later-btn").addEventListener("click", () => {
      document.getElementById("update-modal-overlay").classList.remove("open");
    });
    document.getElementById("update-modal-overlay").addEventListener("click", (e) => {
      if (e.target.id === "update-modal-overlay") {
        document.getElementById("update-modal-overlay").classList.remove("open");
      }
    });
    document.getElementById("update-open-release-btn").addEventListener("click", () => {
      if (pendingUpdateInfo && pendingUpdateInfo.releaseUrl) {
        window.api.openExternal(pendingUpdateInfo.releaseUrl);
      }
    });
    document.getElementById("update-install-btn").addEventListener("click", async () => {
      if (!pendingUpdateInfo) return;
      const btn = document.getElementById("update-install-btn");
      btn.disabled = true;
      btn.textContent = "Đang tải...";
      document.getElementById("update-progress-wrap").style.display = "block";
      const res = await window.api.downloadAndInstallUpdate(pendingUpdateInfo);
      if (res && res.error) {
        btn.disabled = false;
        btn.textContent = "Thử lại";
        document.getElementById("update-progress-text").textContent = "Lỗi: " + res.error;
      } else if (res && res.openedBrowser) {
        document.getElementById("update-modal-overlay").classList.remove("open");
      }
    });

    window.api.onUpdateAvailable((info) => handleUpdateResult(info, true));
    window.api.onUpdateProgress((percent) => {
      document.getElementById("update-progress-fill").style.width = `${percent}%`;
      document.getElementById("update-progress-text").textContent = `Đang tải: ${percent}%`;
    });

    window.api.onReminderDue((task) => {
      showToast("⏰ " + task.title, task.note || "Đến giờ thực hiện công việc này.", task.id);
      if (currentView === "tasks") renderTasksList();
    });
    window.api.onDataChanged((data) => {
      state = data;
      applyTheme();
      if (calendarMode === "year") renderYearCalendar();
      else renderCalendar();
      renderDayDetail();
      renderDailyView();
      if (currentView === "tasks") renderTasksList();
      if (currentView === "settings") renderSettings();
    });
    window.api.onReminderClicked((id) => {
      const task = state.tasks.find((t) => t.id === id);
      if (task) openTaskModal(task);
    });

    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
        if ((state.settings.theme || "auto") === "auto") applyTheme();
      });
    }
  }

  // ---------- Init ----------
  async function init() {
    state = await window.api.getData();
    applyTheme();
    bindGlobalEvents();
    renderCalendar();
    renderDayDetail();
    renderDailyView();
    setInterval(updateDailyClock, 15000);
    switchView("daily");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
