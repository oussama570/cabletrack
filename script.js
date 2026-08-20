const STORAGE_KEY = "cable_inspections_offline_v1";
let inspections = loadRecords();

const form = document.getElementById("inspection-form");
const cableInput = document.getElementById("cable-number");
const operatorInput = document.getElementById("operator-name");
const defectInput = document.getElementById("defect-reason");
const defectWrap = document.getElementById("defect-wrap");
const saveButton = document.getElementById("save-button");
const message = document.getElementById("form-message");
const list = document.getElementById("inspection-list");
const emptyState = document.getElementById("empty-state");

function loadRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(inspections));
}

function showMessage(text, type = "success") {
  message.textContent = text;
  message.className = type;
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => {
    message.textContent = "";
    message.className = "";
  }, 4500);
}

function selectedResult() {
  return document.querySelector('input[name="result"]:checked').value;
}

function refreshDefectField() {
  const isNok = selectedResult() === "NOK";
  defectWrap.classList.toggle("hidden", !isNok);
  defectInput.required = isNok;
  if (!isNok) defectInput.value = "";
}

function filteredRecords() {
  const query = document.getElementById("search-cable").value.trim().toLowerCase();
  const date = document.getElementById("date-filter").value;
  const result = document.getElementById("result-filter").value;

  return [...inspections]
    .filter(x => !query || String(x.cable_number).toLowerCase().includes(query))
    .filter(x => !date || x.inspection_date === date)
    .filter(x => result === "all" || x.result === result)
    .sort((a,b) => (b.inspection_date + b.inspection_time).localeCompare(a.inspection_date + a.inspection_time));
}

function updateStats(records) {
  const total = records.length;
  const ok = records.filter(x => x.result === "OK").length;
  const nok = total - ok;
  document.getElementById("total-count").textContent = total;
  document.getElementById("ok-count").textContent = ok;
  document.getElementById("nok-count").textContent = nok;
  document.getElementById("ok-rate").textContent = total ? Math.round(ok / total * 100) + "%" : "0%";
}

function populateRow(item) {
  const tr = document.createElement("tr");

  const cells = [
    item.cable_number,
    item.result,
    item.defect_reason || "—",
    item.operator_name || "—",
    item.inspection_date,
    item.inspection_time
  ];

  cells.forEach((value, i) => {
    const td = document.createElement("td");
    td.textContent = value;
    if (i === 0 || i >= 4) td.classList.add("mono");
    if (i === 1) {
      const badge = document.createElement("span");
      badge.textContent = value;
      badge.className = "badge " + (value === "OK" ? "badge-ok" : "badge-nok");
      td.textContent = "";
      td.appendChild(badge);
    }
    tr.appendChild(td);
  });
  return tr;
}

function renderRecords() {
  const records = filteredRecords();
  updateStats(records);
  list.innerHTML = "";
  emptyState.classList.toggle("hidden", records.length > 0);
  records.forEach(item => list.appendChild(populateRow(item)));
}

document.querySelectorAll('input[name="result"]').forEach(input => {
  input.addEventListener("change", refreshDefectField);
});

form.addEventListener("submit", event => {
  event.preventDefault();

  const cableNumber = cableInput.value.trim().toUpperCase();
  const operatorName = operatorInput.value.trim();
  const result = selectedResult();
  const defectReason = defectInput.value.trim();

  if (!cableNumber) {
    showMessage("دخل رقم الكابل أولاً.", "error");
    cableInput.focus();
    return;
  }

  if (result === "NOK" && !defectReason) {
    showMessage("سبب المشكل إجباري عند اختيار NOK.", "error");
    defectInput.focus();
    return;
  }

  if (inspections.some(x => String(x.cable_number).trim().toUpperCase() === cableNumber)) {
    showMessage("تنبيه: هاد رقم الكابل تسجل من قبل.", "warning");
    cableInput.focus();
    return;
  }

  const now = new Date();
  const date = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");

  const time = [
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0")
  ].join(":");

  const record = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    cable_number: cableNumber,
    result,
    defect_reason: result === "NOK" ? defectReason : "",
    operator_name: operatorName,
    inspection_date: date,
    inspection_time: time
  };

  saveButton.disabled = true;

  try {
    inspections.push(record);
    saveRecords();
    form.reset();
    document.getElementById("result-ok").checked = true;
    refreshDefectField();
    renderRecords();
    showMessage("تم تسجيل فحص الكابل بنجاح.", "success");
    cableInput.focus();
  } catch (error) {
    inspections = loadRecords();
    showMessage("وقع مشكل أثناء الحفظ. تأكد من مساحة التخزين.", "error");
  } finally {
    saveButton.disabled = false;
  }
});

["search-cable", "date-filter", "result-filter"].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener(id === "search-cable" ? "input" : "change", renderRecords);
});

document.getElementById("export-button").addEventListener("click", () => {
  const records = filteredRecords();
  if (!records.length) {
    showMessage("ما كاين حتى سجل باش يتصدر دابا.", "warning");
    return;
  }

  const headers = ["Cable Number","Result","Defect Reason","Operator Name","Inspection Date","Inspection Time"];
  const escapeCsv = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const rows = records.map(x => [
    x.cable_number, x.result, x.defect_reason, x.operator_name, x.inspection_date, x.inspection_time
  ].map(escapeCsv).join(","));

  const blob = new Blob(["\uFEFF" + [headers.join(","), ...rows].join("\n")], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cable-inspections-" + new Date().toISOString().slice(0,10) + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showMessage("تم تصدير السجل بصيغة CSV.", "success");
});

document.getElementById("clear-all-button").addEventListener("click", () => {
  if (!inspections.length) {
    showMessage("ما كاين حتى بيانات باش تتمسح.", "warning");
    return;
  }

  const answer = prompt('للتأكيد، كتب: DELETE');
  if (answer !== "DELETE") {
    showMessage("عملية المسح تلغات.", "warning");
    return;
  }

  inspections = [];
  saveRecords();
  renderRecords();
  showMessage("تم مسح جميع البيانات من هاد الجهاز.", "success");
});

refreshDefectField();
renderRecords();
