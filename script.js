// --- Elements ---
const keyInput = document.getElementById('key-input');
const btnValidate = document.getElementById('btn-validate');
const logBox = document.getElementById('log');

const keyArea = document.getElementById('key-area');
const menu = document.getElementById('menu');

const keyStatusSpan = document.getElementById('key-status');
const countdownSpan = document.getElementById('countdown');

const batteryStatus = document.getElementById('battery-status');
const deviceVersion = document.getElementById('device-version');
const deviceName = document.getElementById('device-name');

const funcCheckboxes = menu.querySelectorAll('input[type="checkbox"][data-func]');
const btnLogout = document.getElementById('btn-logout');
const btnOpenGame = document.getElementById('btn-open-game');
const fileInput = document.getElementById('file-input');

let countdownInterval = null;
let keyExpireTime = 0;
let currentKey = null;
let blacklist = JSON.parse(localStorage.getItem('blacklist') || '[]');

// --- Helpers ---

function log(msg) {
  const time = new Date().toLocaleTimeString();
  logBox.textContent = `[${time}] ${msg}\n` + logBox.textContent;
}

function showToast(msg) {
  alert(msg); // Bạn có thể custom toast ở đây
}

function saveKey(key, expireTimestamp) {
  localStorage.setItem('ff_key', key);
  localStorage.setItem('ff_expire', expireTimestamp);
  currentKey = key;
  keyExpireTime = expireTimestamp;
}

function clearKey() {
  localStorage.removeItem('ff_key');
  localStorage.removeItem('ff_expire');
  currentKey = null;
  keyExpireTime = 0;
}

function isKeyValid() {
  if (!currentKey || !keyExpireTime) return false;
  return Date.now() < keyExpireTime;
}

function updateCountdown() {
  if (!isKeyValid()) {
    clearInterval(countdownInterval);
    logoutKey('Key đã hết hạn, đăng xuất tự động');
    return;
  }
  const remaining = keyExpireTime - Date.now();
  countdownSpan.textContent = msToTime(remaining);
}

function msToTime(duration) {
  let seconds = Math.floor(duration / 1000);
  let hours = Math.floor(seconds / 3600);
  seconds %= 3600;
  let minutes = Math.floor(seconds / 60);
  seconds %= 60;
  return `${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
}

function parseKey(key) {
  // Định dạng key: 12c10-12345-1phút,1ngày,1tháng,1năm
  // Ví dụ: 12c10-55555-10phút,2ngày,0tháng,0năm
  // Lấy phần sau dấu thứ 2 làm thời gian
  try {
    if (!key.startsWith('12c10-')) return null;
    const parts = key.split('-');
    if (parts.length < 3) return null;

    const timeStr = parts[2].toLowerCase();

    let totalMs = 0;
    const timeParts = timeStr.split(',');
    timeParts.forEach(tp => {
      const val = parseInt(tp);
      if (tp.includes('phút')) totalMs += val * 60 * 1000;
      else if (tp.includes('ngày')) totalMs += val * 24 * 60 * 60 * 1000;
      else if (tp.includes('tháng')) totalMs += val * 30 * 24 * 60 * 60 * 1000;
      else if (tp.includes('năm')) totalMs += val * 365 * 24 * 60 * 60 * 1000;
    });

    if (totalMs <= 0) return null;

    return totalMs;
  } catch {
    return null;
  }
}

function loadDeviceInfo() {
  // Pin
  if (navigator.getBattery) {
    navigator.getBattery().then(battery => {
      batteryStatus.textContent = Math.round(battery.level * 100) + '%';
      battery.addEventListener('levelchange', () => {
        batteryStatus.textContent = Math.round(battery.level * 100) + '%';
      });
    });
  } else {
    batteryStatus.textContent = 'Không hỗ trợ';
  }

  // Phiên bản
  deviceVersion.textContent = navigator.appVersion || 'Không xác định';

  // Tên máy (userAgent)
  deviceName.textContent = navigator.userAgent || 'Không xác định';
}

function openFreeFire() {
  window.location.href = 'freefire://';
}

function logoutKey(msg) {
  blacklist.push(currentKey);
  localStorage.setItem('blacklist', JSON.stringify(blacklist));
  clearKey();
  keyStatusSpan.textContent = 'OFFLINE';
  countdownSpan.textContent = '00:00:00';
  menu.classList.add('hidden');
  keyArea.classList.remove('hidden');
  alert(msg || 'Đã đăng xuất key');
  funcCheckboxes.forEach(chk => chk.checked = false);
}

function saveFuncState(name, val) {
  localStorage.setItem('func_' + name, val ? '1' : '0');
}

function loadFuncState(name) {
  return localStorage.getItem('func_' + name) === '1';
}

function loadFuncs() {
  funcCheckboxes.forEach(chk => {
    chk.checked = loadFuncState(chk.dataset.func);
  });
}

function updateFuncsEnabled(enabled) {
  funcCheckboxes.forEach(chk => {
    chk.disabled = !enabled;
    if (!enabled) chk.checked = false;
  });
}

// --- Event Listeners ---

btnValidate.addEventListener('click', () => {
  const key = keyInput.value.trim();

  if (!key) {
    log('Vui lòng nhập key');
    showToast('Vui lòng nhập key');
    return;
  }

  if (blacklist.includes(key)) {
    log('Key đã bị khóa, không thể sử dụng');
    showToast('Key đã bị khóa, liên hệ admin để mua key mới');
    return;
  }

  const durationMs = parseKey(key);
  if (durationMs === null) {
    log('Key không đúng định dạng hoặc không hợp lệ');
    showToast('Key không đúng định dạng hoặc không hợp lệ');
    return;
  }

  const expireAt = Date.now() + durationMs;
  saveKey(key, expireAt);
  currentKey = key;
  keyExpireTime = expireAt;

  keyStatusSpan.textContent = 'ONLINE';
  menu.classList.remove('hidden');
  keyArea.classList.add('hidden');

  updateFuncsEnabled(true);
  loadFuncs();

  if (countdownInterval) clearInterval(countdownInterval);
  countdownInterval = setInterval(updateCountdown, 1000);

  log(`Key hợp lệ, thời gian sử dụng: ${msToTime(durationMs)}`);
  loadDeviceInfo();
});

btnLogout.addEventListener('click', () => {
  logoutKey('Bạn đã đăng xuất và khóa key này');
});

funcCheckboxes.forEach(chk => {
  chk.addEventListener('change', () => {
    saveFuncState(chk.dataset.func, chk.checked);
    alert(`${chk.checked ? 'Bật' : 'Tắt'} chức năng ${chk.dataset.func.toUpperCase()}`);
  });
});

btnOpenGame.addEventListener('click', () => {
  openFreeFire();
});

fileInput.addEventListener('change', e => {
  log(`Đã chọn ${e.target.files.length} tệp.`);
});

// --- On load ---
(function init() {
  currentKey = localStorage.getItem('ff_key');
  keyExpireTime = Number(localStorage.getItem('ff_expire') || 0);

  if (blacklist.includes(currentKey)) {
    clearKey();
    log('Key hiện tại bị khóa, vui lòng nhập lại');
  }

  if (isKeyValid()) {
    keyStatusSpan.textContent = 'ONLINE';
    menu.classList.remove('hidden');
    keyArea.classList.add('hidden');
    updateFuncsEnabled(true);
    loadFuncs();
    countdownInterval = setInterval(updateCountdown, 1000);
    loadDeviceInfo();
  } else {
    clearKey();
    keyStatusSpan.textContent = 'OFFLINE';
    menu.classList.add('hidden');
    keyArea.classList.remove('hidden');
  }
})();