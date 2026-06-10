/* ===== CONSTANTES ===== */
const CYCLE_MIN = 90;
const FALL_ASLEEP_MIN = 14;
const DIARY_KEY = 'lua-sleep-diary-v1';

/* ===== UTILS ===== */
function pad(n) { return n.toString().padStart(2, '0'); }
function fmtTime(d) { return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function addMin(d, m) { return new Date(d.getTime() + m * 60000); }
function parseTime(t) {
  const [h, m] = t.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}
function hoursBetween(sleep, wake) {
  const [sh, sm] = sleep.split(':').map(Number);
  const [wh, wm] = wake.split(':').map(Number);
  let mins = (wh * 60 + wm) - (sh * 60 + sm);
  if (mins <= 0) mins += 24 * 60;
  return mins / 60;
}
function formatDateBR(dateStr) {
  return `${dateStr.slice(8)}/${dateStr.slice(5, 7)}`;
}

/* ===== NAVEGAÇÃO ===== */
function showSection(id) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  document.querySelector(`.nav-links a[data-section="${id}"]`)?.classList.add('active');
  window.scrollTo(0, 0);
}
document.querySelectorAll('.nav-links a[data-section]').forEach(a => {
  a.addEventListener('click', e => { e.preventDefault(); showSection(a.dataset.section); });
});
document.querySelectorAll('.feature[data-section]').forEach(f => {
  f.addEventListener('click', () => showSection(f.dataset.section));
});

/* ===== CALCULADORA ===== */
const calcTabs = document.getElementById('calcTabs');
const wakeInputWrap = document.getElementById('wakeInputWrap');
const sleepNowWrap = document.getElementById('sleepNowWrap');
const resultsGrid = document.getElementById('resultsGrid');
const now = new Date();
let calcMode = 'wake';
let wakeTime = '06:30';
let sleepNow = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

function renderCalc() {
  const wakeBtn = calcTabs.children[0];
  const sleepBtn = calcTabs.children[1];
  wakeBtn.classList.toggle('active', calcMode === 'wake');
  sleepBtn.classList.toggle('active', calcMode === 'sleep');
  wakeInputWrap.style.display = calcMode === 'wake' ? 'block' : 'none';
  sleepNowWrap.style.display = calcMode === 'sleep' ? 'block' : 'none';

  let results;
  if (calcMode === 'wake') {
    const wake = parseTime(wakeTime);
    results = [6, 5, 4, 3].map(c => {
      const bed = addMin(wake, -(c * CYCLE_MIN + FALL_ASLEEP_MIN));
      return { cycles: c, hours: (c * CYCLE_MIN) / 60, time: fmtTime(bed) };
    });
  } else {
    const sleep = addMin(parseTime(sleepNow), FALL_ASLEEP_MIN);
    results = [3, 4, 5, 6].map(c => {
      const w = addMin(sleep, c * CYCLE_MIN);
      return { cycles: c, hours: (c * CYCLE_MIN) / 60, time: fmtTime(w) };
    });
  }

  resultsGrid.innerHTML = results.map(r => {
    const isReco = r.cycles === 5;
    return `
      <div class="result-card ${isReco ? 'recommended' : ''}">
        ${isReco ? '<span class="reco-badge">Recomendado</span>' : ''}
        <div class="result-time ${isReco ? 'gold' : ''}">${r.time}</div>
        <div style="font-size:0.75rem;color:var(--muted);margin-top:0.25rem">${r.hours}h • ${r.cycles} ciclos</div>
      </div>
    `;
  }).join('');
}

calcTabs.children[0].addEventListener('click', () => { calcMode = 'wake'; renderCalc(); });
calcTabs.children[1].addEventListener('click', () => { calcMode = 'sleep'; renderCalc(); });
document.getElementById('wakeTime').addEventListener('change', e => { wakeTime = e.target.value; renderCalc(); });
document.getElementById('sleepNow').textContent = `Se você for dormir agora (${sleepNow}), deve acordar em:`;
renderCalc();

/* ===== DIÁRIO ===== */
let entries = [];
function loadEntries() {
  try { entries = JSON.parse(localStorage.getItem(DIARY_KEY) || '[]'); } catch { entries = []; }
}
function saveEntries() { localStorage.setItem(DIARY_KEY, JSON.stringify(entries)); }
function renderDiary() {
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
  const last7 = sorted.slice(0, 7).reverse();
  const avg = last7.length ? last7.reduce((s, e) => s + hoursBetween(e.sleepTime, e.wakeTime), 0) / last7.length : 0;
  const maxH = 12;

  document.getElementById('avgSleep').textContent = avg.toFixed(1) + 'h';

  const chartEl = document.getElementById('chart');
  if (last7.length === 0) {
    chartEl.innerHTML = `
      <div style="text-align:center;padding:2rem;color:var(--muted);font-size:0.875rem">
        <svg width="32" height="32" style="opacity:0.5;margin:0 auto 0.75rem" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        Nenhum registro ainda. Comece pelo botão "Registrar".
      </div>
    `;
  } else {
    chartEl.innerHTML = `
      <div class="chart">
        ${last7.map(e => {
          const h = hoursBetween(e.sleepTime, e.wakeTime);
          const pct = Math.min(100, (h / maxH) * 100);
          const good = h >= 7.5;
          return `
            <div class="chart-bar-wrap">
              <div class="chart-label">${h.toFixed(1)}h</div>
              <div class="chart-bar-bg">
                <div class="chart-bar ${good ? 'good' : 'bad'}" style="height:${pct}%"></div>
              </div>
              <div class="chart-label">${formatDateBR(e.date)}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  const listEl = document.getElementById('entryList');
  if (sorted.length === 0) {
    listEl.innerHTML = '<p style="color:var(--muted);font-size:0.875rem">Seus registros aparecerão aqui.</p>';
  } else {
    listEl.innerHTML = sorted.map(e => {
      const h = hoursBetween(e.sleepTime, e.wakeTime);
      return `
        <div class="entry" style="margin-bottom:0.5rem">
          <div class="entry-date">
            <div class="day">${e.date.slice(8)}</div>
            <div class="month">${e.date.slice(5, 7)}</div>
          </div>
          <div class="entry-info">
            <span style="color:var(--muted)">Dormi às</span> <strong>${e.sleepTime}</strong>
            <span style="color:var(--muted)"> • Acordei às</span> <strong>${e.wakeTime}</strong>
            <div class="meta">${h.toFixed(1)}h de sono • Qualidade ${'★'.repeat(e.quality)}${'☆'.repeat(5 - e.quality)}</div>
            ${e.notes ? `<div class="meta" style="font-style:italic">"${e.notes}"</div>` : ''}
          </div>
          <button class="btn btn-ghost" onclick="deleteEntry('${e.id}')" style="padding:0.5rem">
            <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      `;
    }).join('');
  }
}
function deleteEntry(id) { entries = entries.filter(e => e.id !== id); saveEntries(); renderDiary(); }
function openModal() { document.getElementById('modal').style.display = 'flex'; }
function closeModal() { document.getElementById('modal').style.display = 'none'; }
function addEntry() {
  const id = Math.random().toString(36).slice(2);
  const date = document.getElementById('fDate').value;
  const sleepTime = document.getElementById('fSleep').value;
  const wakeTime = document.getElementById('fWake').value;
  const quality = +document.getElementById('fQuality').value;
  const notes = document.getElementById('fNotes').value;
  entries = entries.filter(e => e.date !== date);
  entries.push({ id, date, sleepTime, wakeTime, quality, notes });
  saveEntries(); renderDiary(); closeModal();
}
function updateQualityLabel() {
  const q = +document.getElementById('fQuality').value;
  document.getElementById('qualityLabel').textContent = `Qualidade: ${'★'.repeat(q)}${'☆'.repeat(5 - q)}`;
}
function exportCSV() {
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
  const rows = [
    ['Data', 'Dormiu', 'Acordou', 'Horas', 'Qualidade', 'Notas'],
    ...sorted.map(e => [
      e.date, e.sleepTime, e.wakeTime,
      hoursBetween(e.sleepTime, e.wakeTime).toFixed(1).replace('.', ','),
      String(e.quality), e.notes ? `"${e.notes.replace(/"/g, '""')}"` : ''
    ])
  ];
  const csv = rows.map(r => r.join(';')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `diario-sono-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Init diary
loadEntries();
renderDiary();
document.getElementById('fQuality').addEventListener('input', updateQualityLabel);
updateQualityLabel();

/* ===== TIMER FOCO ===== */
let timerInterval = null;
let timerSeconds = 0;
let timerRunning = false;
let breathAnim = null;
const timerDisplay = document.getElementById('timerDisplay');
const breatheCircle = document.getElementById('breatheCircle');
const timerStatus = document.getElementById('timerStatus');

function formatTimer(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${pad(m)}:${pad(sec)}`;
}
function updateTimer() {
  timerDisplay.textContent = formatTimer(timerSeconds);
  if (!timerRunning) {
    breatheCircle.style.transform = 'scale(1)';
    return;
  }
  // Breathing animation: 4s in, 7s hold, 8s out = 19s cycle
  const cycle = 19;
  const pos = (timerSeconds % cycle) / cycle;
  let scale = 1;
  if (pos < 4 / 19) {
    scale = 1 + (pos / (4 / 19)) * 0.4; // inhale
    timerStatus.textContent = 'Inspire...';
  } else if (pos < 11 / 19) {
    scale = 1.4;
    timerStatus.textContent = 'Segure...';
  } else {
    scale = 1.4 - ((pos - 11 / 19) / (8 / 19)) * 0.4; // exhale
    timerStatus.textContent = 'Expire...';
  }
  breatheCircle.style.transform = `scale(${scale})`;
}
function startTimer(minutes) {
  if (timerInterval) clearInterval(timerInterval);
  timerSeconds = minutes * 60;
  timerRunning = true;
  updateTimer();
  timerInterval = setInterval(() => {
    timerSeconds--;
    if (timerSeconds <= 0) {
      timerSeconds = 0;
      timerRunning = false;
      clearInterval(timerInterval);
      timerStatus.textContent = 'Concluído!';
    }
    updateTimer();
  }, 1000);
}
function stopTimer() {
  timerRunning = false;
  if (timerInterval) clearInterval(timerInterval);
  timerStatus.textContent = 'Pausado';
}

/* ===== INICIAR ===== */
showSection('home');
