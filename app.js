const API_URL = 'ใส่_WEB_APP_URL_ที่ได้จากการ_DEPLOY_CODE_GS';

let globalData = {
  slots: [],
  departments: [],
  topics: [],
  bookings: []
};

let verifiedPin = '';

window.addEventListener('DOMContentLoaded', () => {
  loadData();
  document.getElementById('bookingForm').addEventListener('submit', handleBookingSubmit);
});

function showLoader(isShow) {
  document.getElementById('loader').classList.toggle('hidden', !isShow);
}

function switchTab(tabName) {
  ['book', 'list', 'admin'].forEach(t => {
    document.getElementById(`sec-${t}`).classList.add('hidden');
    document.getElementById(`tab-${t}`).className =
      'py-2.5 px-2 text-xs sm:text-sm font-medium rounded-xl text-slate-600 hover:bg-slate-100 transition cursor-pointer';
  });

  document.getElementById(`sec-${tabName}`).classList.remove('hidden');
  document.getElementById(`tab-${tabName}`).className =
    'py-2.5 px-2 text-xs sm:text-sm font-medium rounded-xl bg-[#0f172a] text-white transition cursor-pointer';
}

async function loadData() {
  showLoader(true);
  try {
    const res = await fetch(`${API_URL}?action=getInitData`, { cache: 'no-store' });
    const json = await res.json();

    if (json.status === 'success') {
      globalData = {
        slots: json.slots || [],
        departments: json.departments || [],
        topics: json.topics || [],
        bookings: json.bookings || []
      };

      populateSlots();
      populateDepartments();
      populateTopics();
      renderBookings();

      if (verifiedPin) {
        renderAdminBookings();
      }
    } else {
      alert(json.message || 'ไม่สามารถโหลดข้อมูลได้');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการเชื่อมต่อระบบ กรุณาตรวจสอบ API_URL หรือลองใหม่อีกครั้ง');
  } finally {
    showLoader(false);
  }
}

function formatDateDisplay(rawDate) {
  if (!rawDate) return '';
  const str = String(rawDate).trim();
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return d.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  return str;
}

function populateSlots() {
  const select = document.getElementById('slotSelect');
  select.innerHTML = '<option value="">-- เลือกวันและเวลาที่ต้องการ --</option>';

  let availableCount = 0;
  globalData.slots.forEach(slot => {
    const maxQuota = Number(slot.Max_Quota) || 0;
    const bookedCount = Number(slot.Booked_Count) || 0;
    const remain = maxQuota - bookedCount;

    if (remain > 0) {
      availableCount++;
      const dateLabel = formatDateDisplay(slot.Date);
      const opt = document.createElement('option');
      opt.value = slot.Slot_ID;
      opt.textContent = `${dateLabel} | เวลา ${slot.Time_Range} (ว่าง ${remain} คิว)`;
      select.appendChild(opt);
    }
  });

  if (availableCount === 0) {
    select.innerHTML = '<option value="">-- ขณะนี้ยังไม่มีรอบเวลาว่าง --</option>';
  }
}

function populateDepartments() {
  const select = document.getElementById('deptSelect');
  select.innerHTML = '<option value="">-- เลือกชื่อหน่วยงาน --</option>';

  globalData.departments.forEach(dept => {
    if (!dept.Dept_Name) return;
    const opt = document.createElement('option');
    opt.value = dept.Dept_Name;
    opt.textContent = dept.Dept_Name;
    select.appendChild(opt);
  });
}

function populateTopics() {
  const select = document.getElementById('mainTopicSelect');
  select.innerHTML = '<option value="">-- เลือกหัวข้อหลัก --</option>';

  globalData.topics.forEach(topic => {
    if (!topic.Main_Topic) return;
    const opt = document.createElement('option');
    opt.value = topic.Main_Topic;
    opt.textContent = topic.Main_Topic;
    select.appendChild(opt);
  });

  document.getElementById('subTopicContainer').classList.add('hidden');
  document.getElementById('subTopicList').innerHTML = '';
}

function renderSubTopics() {
  const selectedMain = document.getElementById('mainTopicSelect').value;
  const container = document.getElementById('subTopicContainer');
  const list = document.getElementById('subTopicList');
  list.innerHTML = '';

  const matched = globalData.topics.find(t => String(t.Main_Topic) === String(selectedMain));
  if (matched && matched.Sub_Topics) {
    const items = String(matched.Sub_Topics)
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (items.length > 0) {
      container.classList.remove('hidden');
      items.forEach((sub, idx) => {
        const id = `sub_cb_${idx}`;
        const label = document.createElement('label');
        label.htmlFor = id;
        label.className = 'flex items-start gap-2.5 cursor-pointer select-none';
        label.innerHTML = `
          <input type="checkbox" id="${id}" name="subTopicCheck" value="${escapeHtml(sub)}" class="mt-0.5 h-4 w-4 accent-orange-500 rounded cursor-pointer" />
          <span>${escapeHtml(sub)}</span>
        `;
        list.appendChild(label);
      });
      return;
    }
  }

  container.classList.add('hidden');
}

function toggleLocationInput() {
  const locType = document.querySelector('input[name="locationType"]:checked').value;
  const detailInput = document.getElementById('locationDetail');

  if (locType === 'ที่หน่วยงาน') {
    detailInput.classList.remove('hidden');
    detailInput.required = true;
  } else {
    detailInput.classList.add('hidden');
    detailInput.required = false;
    detailInput.value = '';
  }
}

async function handleBookingSubmit(e) {
  e.preventDefault();

  const checkedSubs = Array.from(document.querySelectorAll('input[name="subTopicCheck"]:checked'))
    .map(cb => cb.value);

  if (checkedSubs.length === 0) {
    alert('กรุณาเลือกหัวข้อย่อยที่ต้องการปรึกษาอย่างน้อย 1 ข้อ');
    return;
  }

  const locationType = document.querySelector('input[name="locationType"]:checked').value;
  const locationDetail = document.getElementById('locationDetail').value.trim();

  if (locationType === 'ที่หน่วยงาน' && !locationDetail) {
    alert('กรุณาระบุสถานที่ของหน่วยงาน');
    return;
  }

  const payload = {
    action: 'createBooking',
    slotId: document.getElementById('slotSelect').value,
    department: document.getElementById('deptSelect').value,
    mainTopic: document.getElementById('mainTopicSelect').value,
    subTopics: checkedSubs,
    requesterName: document.getElementById('requesterName').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    locationType,
    locationDetail
  };

  showLoader(true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const json = await res.json();

    if (json.status === 'success') {
      const locDisplay = locationType === 'ห้องประชุมชั้น 11'
        ? 'ห้องประชุมชั้น 11'
        : `ที่หน่วยงาน (${locationDetail})`;

      const summary = [
        `📌 แจ้งจองคิวปรึกษา (${json.bookingId})`,
        `• วันเวลา: ${json.dateTimeText}`,
        `• หน่วยงาน: ${payload.department}`,
        `• หัวข้อหลัก: ${payload.mainTopic}`,
        `• หัวข้อย่อย: ${checkedSubs.join(', ')}`,
        `• ผู้แจ้ง: ${payload.requesterName} (${payload.phone})`,
        `• สถานที่: ${locDisplay}`,
        `• สถานะ: ⏳ รอ Admin ยืนยัน`
      ].join('\n');

      document.getElementById('summaryTextBox').textContent = summary;
      document.getElementById('successModal').classList.remove('hidden');

      document.getElementById('bookingForm').reset();
      document.getElementById('subTopicContainer').classList.add('hidden');
      document.getElementById('subTopicList').innerHTML = '';
      toggleLocationInput();

      await loadData();
    } else {
      alert(json.message || 'ไม่สามารถบันทึกการจองได้');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการส่งข้อมูล กรุณาลองใหม่อีกครั้ง');
  } finally {
    showLoader(false);
  }
}

function copySummaryText() {
  const text = document.getElementById('summaryTextBox').textContent;
  navigator.clipboard.writeText(text).then(() => {
    alert('คัดลอกข้อความเรียบร้อย สามารถนำไปวางในกลุ่ม LINE ได้เลยครับ');
  });
}

function closeSuccessModal() {
  document.getElementById('successModal').classList.add('hidden');
  switchTab('list');
}

function renderBookings() {
  const container = document.getElementById('bookingListContainer');
  const filterVal = document.getElementById('statusFilter').value;
  container.innerHTML = '';

  const rows = [...globalData.bookings]
    .reverse()
    .filter(item => filterVal === 'ALL' || String(item.Status).trim() === filterVal);

  if (rows.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">
        ไม่พบรายการจองคิวในหมวดสถานะนี้
      </div>`;
    return;
  }

  rows.forEach(b => {
    const status = String(b.Status || 'รอดำเนินการ').trim();
    let badgeClass = 'bg-amber-100 text-amber-800 border-amber-200';
    if (status === 'ยืนยันแล้ว') badgeClass = 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (status === 'ยกเลิก') badgeClass = 'bg-red-100 text-red-800 border-red-200';

    const locText = b.Location_Type === 'ห้องประชุมชั้น 11'
      ? 'ห้องประชุมชั้น 11'
      : `ที่หน่วยงาน (${b.Location_Detail || '-'})`;

    container.innerHTML += `
      <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5 text-sm">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-xs font-mono text-slate-400">${escapeHtml(b.Booking_ID || '')}</span>
            <h3 class="font-semibold text-[#0f172a]">${escapeHtml(b.Department || '')}</h3>
          </div>
          <span class="text-xs font-medium px-2.5 py-1 rounded-full border shrink-0 ${badgeClass}">
            ${escapeHtml(status)}
          </span>
        </div>

        <div class="rounded-xl bg-orange-50 border border-orange-100 px-3 py-2 text-xs font-medium text-orange-800">
          วันเวลานัดหมาย: ${escapeHtml(b.Date_Time || '')}
        </div>

        <div class="space-y-1 text-xs text-slate-600">
          <p><strong class="text-slate-800">หัวข้อหลัก:</strong> ${escapeHtml(b.Main_Topic || '')}</p>
          <p><strong class="text-slate-800">หัวข้อย่อย:</strong> ${escapeHtml(b.Sub_Topics || '')}</p>
          <p><strong class="text-slate-800">ผู้แจ้ง:</strong> ${escapeHtml(b.Requester_Name || '')} | <strong class="text-slate-800">โทร:</strong> ${escapeHtml(String(b.Phone || ''))}</p>
          <p><strong class="text-slate-800">สถานที่:</strong> ${escapeHtml(locText)}</p>
        </div>

        ${b.Admin_Note ? `
          <div class="rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs text-slate-700">
            <strong>หมายเหตุจาก Admin:</strong> ${escapeHtml(b.Admin_Note)}
          </div>
        ` : ''}
      </div>`;
  });
}

// ================= ADMIN FUNCTIONS =================

async function verifyAdmin() {
  const pin = document.getElementById('adminPinInput').value.trim();
  if (!pin) {
    alert('กรุณากรอกรหัส PIN');
    return;
  }

  showLoader(true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({ action: 'verifyPin', pin })
    });
    const json = await res.json();

    if (json.status === 'success') {
      verifiedPin = pin;
      document.getElementById('adminPinInput').value = '';
      document.getElementById('adminLoginBox').classList.add('hidden');
      document.getElementById('adminDashboard').classList.remove('hidden');
      renderAdminBookings();
    } else {
      alert(json.message || 'รหัส PIN ไม่ถูกต้อง');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการตรวจสอบรหัส PIN');
  } finally {
    showLoader(false);
  }
}

function logoutAdmin() {
  verifiedPin = '';
  document.getElementById('adminDashboard').classList.add('hidden');
  document.getElementById('adminLoginBox').classList.remove('hidden');
}

function renderAdminBookings() {
  const container = document.getElementById('adminBookingList');
  container.innerHTML = '';

  const rows = [...globalData.bookings].reverse();
  if (rows.length === 0) {
    container.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">ยังไม่มีรายการจองคิว</p>';
    return;
  }

  rows.forEach(b => {
    const status = String(b.Status || 'รอดำเนินการ').trim();
    const locText = b.Location_Type === 'ห้องประชุมชั้น 11'
      ? 'ห้องประชุมชั้น 11'
      : `ที่หน่วยงาน (${b.Location_Detail || '-'})`;

    container.innerHTML += `
      <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="font-semibold text-sm text-[#0f172a]">${escapeHtml(b.Booking_ID)} · ${escapeHtml(b.Department)}</span>
          <span class="px-2.5 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700">
            ${escapeHtml(status)}
          </span>
        </div>
        <p class="font-medium text-orange-700">${escapeHtml(b.Date_Time)}</p>
        <p class="text-slate-600">เรื่อง: ${escapeHtml(b.Main_Topic)} (${escapeHtml(b.Sub_Topics)})</p>
        <p class="text-slate-600">ผู้แจ้ง: ${escapeHtml(b.Requester_Name)} (${escapeHtml(String(b.Phone))}) · สถานที่: ${escapeHtml(locText)}</p>
        ${b.Admin_Note ? `<p class="text-slate-500">หมายเหตุเดิม: ${escapeHtml(b.Admin_Note)}</p>` : ''}
        <div class="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onclick="updateBookingStatus('${escapeJs(b.Booking_ID)}', 'ยืนยันแล้ว')"
            class="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 font-medium cursor-pointer"
          >
            ✓ ยืนยันคิว
          </button>
          <button
            type="button"
            onclick="updateBookingStatus('${escapeJs(b.Booking_ID)}', 'ยกเลิก')"
            class="rounded-lg bg-red-500 hover:bg-red-600 text-white px-3 py-1.5 font-medium cursor-pointer"
          >
            ✕ ยกเลิก (คืนคิว)
          </button>
          <button
            type="button"
            onclick="copyAdminStatus('${escapeJs(b.Booking_ID)}')"
            class="rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3 py-1.5 cursor-pointer"
          >
            คัดลอกแจ้งในกลุ่ม
          </button>
        </div>
      </div>`;
  });
}

async function updateBookingStatus(bookingId, newStatus) {
  const existing = globalData.bookings.find(x => String(x.Booking_ID) === String(bookingId));
  const defaultNote = existing ? (existing.Admin_Note || '') : '';
  const note = prompt(`ระบุหมายเหตุถึงผู้จอง (ถ้ามี) สำหรับสถานะ "${newStatus}":`, defaultNote);
  if (note === null) return;

  showLoader(true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'updateStatus',
        pin: verifiedPin,
        bookingId,
        newStatus,
        adminNote: note.trim()
      })
    });
    const json = await res.json();

    if (json.status === 'success') {
      alert(`อัปเดตสถานะเป็น "${newStatus}" เรียบร้อยแล้วครับ`);
      await loadData();
    } else {
      alert(json.message || 'ไม่สามารถอัปเดตสถานะได้');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการอัปเดตสถานะ');
  } finally {
    showLoader(false);
  }
}

function copyAdminStatus(bookingId) {
  const b = globalData.bookings.find(item => String(item.Booking_ID) === String(bookingId));
  if (!b) return;

  const status = String(b.Status || '').trim();
  const icon = status === 'ยืนยันแล้ว' ? '✅' : status === 'ยกเลิก' ? '❌' : '⏳';
  const locText = b.Location_Type === 'ห้องประชุมชั้น 11'
    ? 'ห้องประชุมชั้น 11'
    : `ที่หน่วยงาน (${b.Location_Detail || '-'})`;

  const msg = [
    `${icon} อัปเดตสถานะคิวปรึกษา (${b.Booking_ID})`,
    `• หน่วยงาน: ${b.Department}`,
    `• วันเวลา: ${b.Date_Time}`,
    `• สถานที่: ${locText}`,
    `• สถานะล่าสุด: ${status}`,
    b.Admin_Note ? `• หมายเหตุ: ${b.Admin_Note}` : ''
  ].filter(Boolean).join('\n');

  navigator.clipboard.writeText(msg).then(() => {
    alert('คัดลอกข้อความแจ้งสถานะเรียบร้อยแล้วครับ');
  });
}

async function addNewSlot() {
  const date = document.getElementById('newSlotDate').value;
  const timeRange = document.getElementById('newSlotTime').value.trim();
  const maxQuota = document.getElementById('newSlotQuota').value;

  if (!date || !timeRange) {
    alert('กรุณาเลือกวันที่และกรอกช่วงเวลา');
    return;
  }

  showLoader(true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({
        action: 'addSlot',
        pin: verifiedPin,
        date,
        timeRange,
        maxQuota: Number(maxQuota) || 1
      })
    });
    const json = await res.json();

    if (json.status === 'success') {
      alert('เพิ่มรอบวันเวลาเรียบร้อยแล้วครับ');
      document.getElementById('newSlotDate').value = '';
      document.getElementById('newSlotTime').value = '';
      document.getElementById('newSlotQuota').value = '1';
      await loadData();
    } else {
      alert(json.message || 'ไม่สามารถเพิ่มรอบเวลาได้');
    }
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการเพิ่มรอบเวลา');
  } finally {
    showLoader(false);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJs(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}
