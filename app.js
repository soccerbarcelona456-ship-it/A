const STORAGE_KEY = 'oshi_calendar_events';

let events = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let editingId = null;
let deleteTargetId = null;
let currentFilter = 'all';

const form = document.getElementById('eventForm');
const eventList = document.getElementById('eventList');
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
  const now = new Date();
  const target = new Date(iso);
  const diff = target - now;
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

function getFilteredEvents() {
  const sorted = [...events].sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));
  if (currentFilter === 'upcoming') return sorted.filter(e => !isPast(e.eventDate));
  if (currentFilter === 'past') return sorted.filter(e => isPast(e.eventDate));
  return sorted;
}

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

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

form.addEventListener('submit', e => {
  e.preventDefault();
  const data = {
    id: editingId || generateId(),
    artistName: form.artistName.value.trim(),
    eventName: form.eventName.value.trim(),
    venue: form.venue.value.trim(),
    eventDate: form.eventDate.value,
    ticketSaleDate: form.ticketSaleDate.value,
    lotteryDate: form.lotteryDate.value,
    memo: form.memo.value.trim(),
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
  renderEvents();
  form.reset();
});

cancelEditBtn.addEventListener('click', () => {
  editingId = null;
  cancelEditBtn.style.display = 'none';
  form.reset();
});

function startEdit(id) {
  const ev = events.find(e => e.id === id);
  if (!ev) return;
  editingId = id;
  form.artistName.value = ev.artistName;
  form.eventName.value = ev.eventName;
  form.venue.value = ev.venue;
  form.eventDate.value = ev.eventDate;
  form.ticketSaleDate.value = ev.ticketSaleDate || '';
  form.lotteryDate.value = ev.lotteryDate || '';
  form.memo.value = ev.memo || '';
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
    renderEvents();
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

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderEvents();
  });
});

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

renderEvents();
