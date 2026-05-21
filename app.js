const STORAGE_KEY = 'oshi_calendar_events';

let events = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let editingId = null;
let deleteTargetId = null;
let currentFilter = 'all';
let currentSort = 'eventDate';
let currentView = 'list';
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();

const form = document.getElementById('eventForm');
const eventList = document.getElementById('eventList');
const calendarView = document.getElementById('calendarView');
const listControls = document.getElementById('listControls');
const calNavBar = document.getElementById('calNavBar');
const cancelEditBtn = document.getElementById('cancelEdit');
const deleteModal = document.getElementById('deleteModal');
const confirmDeleteBtn = document.getElementById('confirmDelete');
const cancelDeleteBtn = document.getElementById('cancelDelete');

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function formatDateTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const days = ['日', '月', '火', '水', '木', '金', '土'];
  const dow = days[d.getDay()];
  return `${y}/${mo}/${da}（${dow}） ${h}:${mi}`;
}

function getCountdown(iso) {
  if (!iso) return null;
  const diff = new Date(iso) - new Date();
  if (diff < 0) return null;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return `あと ${days} 日`;
  if (hours > 0) return `あと ${hours} 時間`;
  return 'まもなく！';
}

function isPast(iso) {
  if (!iso) return false;
  return new Date(iso) < new Date();
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getFilteredEvents() {
  let sorted;
  if (currentSort === 'ticketSaleDate') {
    sorted = [...events].sort((a, b) => {
      const da = a.ticketSaleDate ? new Date(a.ticketSaleDate) : new Date('9999-12-31');
      const db = b.ticketSaleDate ? new Date(b.ticketSaleDate) : new Date('9999-12-31');
      return da - db;
    });
  } else {
    sorted = [...events].sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));
  }
  if (currentFilter === 'upcoming') return sorted.filter(e => !isPast(e.eventDate));
  if (currentFilter === 'past') return sorted.filter(e => isPast(e.eventDate));
  return sorted;
}

// ── View dispatcher ─────────────────────────────────────────────────────────

function renderView() {
  if (currentView === 'list') {
    eventList.style.display = '';
    calendarView.style.display = 'none';
    listControls.style.display = '';
    calNavBar.style.display = 'none';
    renderEvents();
  } else {
    eventList.style.display = 'none';
    calendarView.style.display = '';
    listControls.style.display = 'none';
    calNavBar.style.display = 'flex';
    renderCalendar();
  }
}

// ── List view ────────────────────────────────────────────────────────────────

function renderEvents() {
  const filtered = getFilteredEvents();
  if (filtered.length === 0) {
    eventList.innerHTML = `
      <div class="empty-state">
        <p>🌸 ${currentFilter === 'past' ? '過去のイベントはありません' : 'まだイベントが登録されていません'}</p>
        ${currentFilter === 'all' ? '<p class="empty-sub">上のフォームから登録してみよう！</p>' : ''}
      </div>`;
    return;
  }

  eventList.innerHTML = filtered.map(ev => {
    const past = isPast(ev.eventDate);
    const countdown = getCountdown(ev.eventDate);
    const ticketCountdown = getCountdown(ev.ticketSaleDate);
    const lotteryCountdown = getCountdown(ev.lotteryDate);

    return `
      <div class="event-card ${past ? 'past' : ''}">
        <div class="card-header">
          <div class="card-title-group">
            <div class="artist-name">🎤 ${esc(ev.artistName)}</div>
            <div class="event-name">${esc(ev.eventName)}</div>
          </div>
          <div class="card-actions">
            <button class="icon-btn" onclick="startEdit('${ev.id}')" title="編集">✏️</button>
            <button class="icon-btn" onclick="openDeleteModal('${ev.id}')" title="削除">🗑️</button>
          </div>
        </div>

        ${ev.venue ? `<div class="venue-badge">📍 ${esc(ev.venue)}</div>` : ''}

        <div class="card-dates">
          <div class="date-item">
            <span class="date-label">📅 開演日時</span>
            <span class="date-value highlight">${formatDateTime(ev.eventDate)}</span>
            ${countdown ? `<span class="date-countdown">🎉 ${countdown}</span>` : past ? '<span class="date-countdown" style="color:#aaa">終了</span>' : ''}
          </div>
          ${ev.ticketSaleDate ? `
          <div class="date-item">
            <span class="date-label">🎫 チケット販売開始</span>
            <span class="date-value">${formatDateTime(ev.ticketSaleDate)}</span>
            ${ticketCountdown ? `<span class="date-countdown">⏰ ${ticketCountdown}</span>` : ''}
          </div>` : ''}
          ${ev.lotteryDate ? `
          <div class="date-item">
            <span class="date-label">🎯 抽選結果</span>
            <span class="date-value">${formatDateTime(ev.lotteryDate)}</span>
            ${lotteryCountdown ? `<span class="date-countdown">⏰ ${lotteryCountdown}</span>` : ''}
          </div>` : ''}
        </div>

        ${ev.memo ? `<div class="card-memo">📝 ${esc(ev.memo)}</div>` : ''}
      </div>`;
  }).join('');
}

// ── Calendar view ────────────────────────────────────────────────────────────

function renderCalendar() {
  document.getElementById('calMonthLabel').textContent = `${calYear}年${calMonth + 1}月`;

  const firstDow = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const daysInPrev = new Date(calYear, calMonth, 0).getDate();
  const today = new Date();
  const isThisMonth = today.getFullYear() === calYear && today.getMonth() === calMonth;

  // Build date → [{type, label}] map
  const dateMap = {};
  events.forEach(ev => {
    [
      { date: ev.eventDate,     type: 'event',   emoji: '🎤' },
      { date: ev.ticketSaleDate, type: 'ticket',  emoji: '🎫' },
      { date: ev.lotteryDate,   type: 'lottery', emoji: '🎯' },
    ].forEach(({ date, type, emoji }) => {
      if (!date) return;
      const d = new Date(date);
      if (d.getFullYear() !== calYear || d.getMonth() !== calMonth) return;
      const day = d.getDate();
      if (!dateMap[day]) dateMap[day] = [];
      dateMap[day].push({ type, emoji, label: ev.artistName, id: ev.id });
    });
  });

  const DOW = ['日', '月', '火', '水', '木', '金', '土'];
  let html = '<div class="cal-grid">';

  // Day-of-week headers
  DOW.forEach((d, i) => {
    html += `<div class="cal-dow ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${d}</div>`;
  });

  // Prev month padding
  for (let i = 0; i < firstDow; i++) {
    html += `<div class="cal-cell other-month"><span class="cal-day-num">${daysInPrev - firstDow + 1 + i}</span></div>`;
  }

  // Current month
  for (let day = 1; day <= daysInMonth; day++) {
    const isToday = isThisMonth && today.getDate() === day;
    const dots = dateMap[day] || [];
    const shown = dots.slice(0, 3);
    const more = dots.length - shown.length;

    html += `<div class="cal-cell${isToday ? ' today' : ''}${dots.length ? ' has-events' : ''}">`;
    html += `<span class="cal-day-num">${day}</span>`;
    shown.forEach(dot => {
      html += `<div class="cal-chip ${dot.type}" title="${esc(dot.label)}">${dot.emoji} ${esc(dot.label)}</div>`;
    });
    if (more > 0) html += `<div class="cal-more">+${more}</div>`;
    html += '</div>';
  }

  // Next month padding
  const totalCells = firstDow + daysInMonth;
  const tail = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
  for (let i = 1; i <= tail; i++) {
    html += `<div class="cal-cell other-month"><span class="cal-day-num">${i}</span></div>`;
  }

  html += '</div>';

  html += `
    <div class="cal-legend">
      <span class="legend-item event">🎤 開演</span>
      <span class="legend-item ticket">🎫 チケット販売</span>
      <span class="legend-item lottery">🎯 抽選結果</span>
    </div>`;

  calendarView.innerHTML = html;
}

function changeMonth(delta) {
  calMonth += delta;
  if (calMonth < 0)  { calMonth = 11; calYear--; }
  if (calMonth > 11) { calMonth = 0;  calYear++; }
  renderCalendar();
}

// ── Form submit ──────────────────────────────────────────────────────────────

form.addEventListener('submit', e => {
  e.preventDefault();
  const data = {
    id: editingId || generateId(),
    artistName:    form.artistName.value.trim(),
    eventName:     form.eventName.value.trim(),
    venue:         form.venue.value.trim(),
    eventDate:     form.eventDate.value,
    ticketSaleDate: form.ticketSaleDate.value,
    lotteryDate:   form.lotteryDate.value,
    memo:          form.memo.value.trim(),
  };

  if (editingId) {
    const idx = events.findIndex(e => e.id === editingId);
    if (idx !== -1) events[idx] = data;
    editingId = null;
    cancelEditBtn.style.display = 'none';
    showToast('✨ イベントを更新しました！');
  } else {
    events.push(data);
    showToast('💖 イベントを登録しました！');
  }

  save();
  renderView();
  form.reset();
});

cancelEditBtn.addEventListener('click', () => {
  editingId = null;
  cancelEditBtn.style.display = 'none';
  form.reset();
});

// ── Edit / Delete ────────────────────────────────────────────────────────────

function startEdit(id) {
  const ev = events.find(e => e.id === id);
  if (!ev) return;
  editingId = id;
  form.artistName.value    = ev.artistName;
  form.eventName.value     = ev.eventName;
  form.venue.value         = ev.venue;
  form.eventDate.value     = ev.eventDate;
  form.ticketSaleDate.value = ev.ticketSaleDate || '';
  form.lotteryDate.value   = ev.lotteryDate || '';
  form.memo.value          = ev.memo || '';
  cancelEditBtn.style.display = 'inline-flex';
  document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
}

function openDeleteModal(id) {
  deleteTargetId = id;
  deleteModal.style.display = 'flex';
}

confirmDeleteBtn.addEventListener('click', () => {
  if (deleteTargetId) {
    events = events.filter(e => e.id !== deleteTargetId);
    save();
    renderView();
    showToast('🗑️ イベントを削除しました');
  }
  deleteModal.style.display = 'none';
  deleteTargetId = null;
});

cancelDeleteBtn.addEventListener('click', () => {
  deleteModal.style.display = 'none';
  deleteTargetId = null;
});

deleteModal.addEventListener('click', e => {
  if (e.target === deleteModal) {
    deleteModal.style.display = 'none';
    deleteTargetId = null;
  }
});

// ── Controls ─────────────────────────────────────────────────────────────────

document.querySelectorAll('.view-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentView = btn.dataset.view;
    renderView();
  });
});

document.querySelectorAll('.sort-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentSort = btn.dataset.sort;
    renderEvents();
  });
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderEvents();
  });
});

document.getElementById('prevMonth').addEventListener('click', () => changeMonth(-1));
document.getElementById('nextMonth').addEventListener('click', () => changeMonth(1));

// ── Toast ────────────────────────────────────────────────────────────────────

let toastTimer;
function showToast(msg) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  clearTimeout(toastTimer);
  requestAnimationFrame(() => {
    toast.classList.add('show');
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  });
}

// ── Init ─────────────────────────────────────────────────────────────────────

renderView();
