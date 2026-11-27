// ==================================================================================
// api.gs — ช่องทางให้หน้าเว็บบน GitHub Pages เรียกฟังก์ชันใน Apps Script (แทน google.script.run)
// 📌 วางเป็นไฟล์ .gs แยกในโปรเจกต์เดียวกับ code.gs — ไม่แก้ข้อมูล/ชีตใดๆ แค่ "เปิดประตู" ให้หน้าเว็บนอก Google เรียกได้
//
// การทำงาน
//   หน้าเว็บ (GitHub) → POST {"fn":"ชื่อฟังก์ชัน","args":[...]} → doPost() ใน line_notify.gs ส่งต่อมาที่ handleApi_()
//   → เรียกฟังก์ชันเดิมใน code.gs / my_work.gs / checkin_resume.gs → ตอบกลับเป็น JSON
//   เรียกได้เฉพาะฟังก์ชันในรายการ API_FUNCTIONS_ ด้านล่างเท่านั้น
//
// กันเดา PIN: ถ้ามีการกรอก PIN ผิดรวมกันเกิน API_PIN_MAX_FAIL_ ครั้งใน 15 นาที → ปิดการล็อกอินชั่วคราว 15 นาที
// ==================================================================================

const API_PIN_MAX_FAIL_ = 30;          // PIN ผิดรวมทุกคนได้กี่ครั้งใน 15 นาที
const API_PIN_LOCK_SEC_ = 15 * 60;

function apiFunctions_() {
  return {
    verifyUserFromPin: verifyUserFromPin,
    saveCheckin: saveCheckin,
    saveDataToSheet: saveDataToSheet,
    saveCannotWork: saveCannotWork,
    cancelPendingCheckin: cancelPendingCheckin,
    getMyWork: getMyWork,
    getMyWorkDetail: getMyWorkDetail,
    updateMyWork: updateMyWork
  };
}

function isApiRequest_(e) {
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    return !!(b && typeof b.fn === "string");
  } catch (err) {
    return false;
  }
}

function apiJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function handleApi_(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return apiJson_({ ok: false, error: "ข้อมูลที่ส่งมาไม่ถูกต้อง" }); }
  const fns = apiFunctions_();
  const fn = fns[b.fn];
  if (!fn) return apiJson_({ ok: false, error: "ไม่อนุญาตให้เรียก " + b.fn });
  const args = Array.isArray(b.args) ? b.args : [];

  const cache = CacheService.getScriptCache();
  if (b.fn === "verifyUserFromPin" && Number(cache.get("API_PIN_FAIL") || 0) >= API_PIN_MAX_FAIL_) {
    return apiJson_({ ok: true, result: { success: false, message: "กรอก PIN ผิดหลายครั้งเกินไป กรุณารอ 15 นาทีแล้วลองใหม่" } });
  }

  try {
    const result = fn.apply(null, args);
    if (b.fn === "verifyUserFromPin" && result && result.success === false) {
      cache.put("API_PIN_FAIL", String(Number(cache.get("API_PIN_FAIL") || 0) + 1), API_PIN_LOCK_SEC_);
    }
    return apiJson_({ ok: true, result: result === undefined ? null : result });
  } catch (err) {
    return apiJson_({ ok: false, error: String((err && err.message) || err) });
  }
}

// ทดสอบใน Apps Script: Run ฟังก์ชันนี้ ต้องขึ้นรายชื่อฟังก์ชันครบ 8 ตัว
function testApi() {
  Logger.log('ฟังก์ชันที่เปิดให้หน้าเว็บเรียก: ' + Object.keys(apiFunctions_()).join(', '));
}
