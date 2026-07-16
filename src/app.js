import { currentYear, defaultData, leaveApprovalInfo, schemas, templateCategories, validateData } from './schemas.js';
import { documentToBlob, formatDateVN, makeFilename } from './docx-builder.js';

const $ = (selector) => document.querySelector(selector);
const form = $('#documentForm');
const formTitle = $('#formTitle');
const typeHelp = $('#typeHelp');
const issuesBox = $('#issues');
const draftState = $('#draftState');
const paper = $('#paper');
const validateBtn = $('#validateBtn');
const exportBtn = $('#exportBtn');
const saveJsonBtn = $('#saveJsonBtn');
const loadJsonInput = $('#loadJsonInput');
const resetBtn = $('#resetBtn');
const toast = $('#toast');
const collapsePreviewBtn = $('#collapsePreviewBtn');
const templateNav = $('#templateNav');
const templateSearch = $('#templateSearch');
const templateCount = $('#templateCount');
let currentType = 'cong_van';
let saveTimer = null;

function storageKey(type) { return `vb_hanh_chinh_github_pages_${type}`; }

function loadData(type) {
  const base = defaultData(type);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(type)) || '{}');
    return { ...base, ...saved };
  } catch {
    return base;
  }
}

function optionValue(option) { return typeof option === 'object' ? option.value : option; }
function optionLabel(option) { return typeof option === 'object' ? option.label : option; }

function createField(field, value) {
  const wrap = document.createElement('div');
  wrap.className = `field ${field.full ? 'full' : ''}`;
  wrap.dataset.fieldKey = field.key;
  if (field.showWhen) {
    wrap.dataset.showKey = field.showWhen.key;
    wrap.dataset.showEquals = field.showWhen.equals;
  }

  const label = document.createElement('label');
  label.htmlFor = field.key;
  const labelText = document.createElement('span');
  labelText.textContent = field.label;
  if (field.required) labelText.classList.add('required');
  label.append(labelText);
  wrap.append(label);

  let input;
  if (field.type === 'textarea') {
    input = document.createElement('textarea');
  } else if (field.type === 'select') {
    input = document.createElement('select');
    for (const option of field.options || []) {
      const el = document.createElement('option');
      el.value = optionValue(option);
      el.textContent = optionLabel(option);
      input.append(el);
    }
  } else {
    input = document.createElement('input');
    input.type = field.type || 'text';
  }
  input.id = field.key;
  input.name = field.key;
  input.value = value ?? '';
  input.autocomplete = 'off';
  if (field.readonly) {
    input.readOnly = true;
    input.classList.add('readonly-field');
  }
  if (field.placeholder) input.placeholder = field.placeholder;
  if (field.required) input.required = true;
  if (field.className) input.classList.add(field.className);
  for (const attr of ['min', 'max', 'step']) if (field[attr] !== undefined) input.setAttribute(attr, field[attr]);
  input.addEventListener('input', onFormChange);
  input.addEventListener('change', onFormChange);
  wrap.append(input);

  if (field.help) {
    const help = document.createElement('p');
    help.className = 'field-help';
    help.textContent = field.help;
    wrap.append(help);
  }
  return wrap;
}

function createGroup(group, data) {
  const grid = document.createElement('div');
  grid.className = 'form-grid';
  for (const field of group.fields) grid.append(createField(field, data[field.key]));

  if (group.collapsible) {
    const details = document.createElement('details');
    details.className = 'form-section collapsible-section';
    const summary = document.createElement('summary');
    summary.textContent = group.title;
    details.append(summary, grid);
    return details;
  }

  const section = document.createElement('section');
  section.className = 'form-section';
  const heading = document.createElement('h3');
  heading.textContent = group.title;
  section.append(heading, grid);
  return section;
}

function renderForm(type) {
  const schema = schemas[type];
  const data = loadData(type);
  form.replaceChildren();
  formTitle.textContent = schema.label;
  typeHelp.textContent = schema.help;
  issuesBox.className = 'issues hidden';
  for (const group of schema.groups) form.append(createGroup(group, data));
  updateConditionalFields();
  syncLeaveApprovalSummary();
  renderPreview();
  draftState.textContent = localStorage.getItem(storageKey(type)) ? 'Đã khôi phục bản nháp tự động.' : 'Tự động lưu bản nháp trên trình duyệt này.';
}

function getData() {
  const data = {};
  for (const el of form.elements) if (el.name) data[el.name] = el.value;
  return data;
}

function updateConditionalFields() {
  const data = getData();
  for (const wrap of form.querySelectorAll('[data-show-key]')) {
    const visible = String(data[wrap.dataset.showKey] ?? '') === String(wrap.dataset.showEquals ?? '');
    wrap.classList.toggle('conditional-hidden', !visible);
    for (const input of wrap.querySelectorAll('input, textarea, select')) input.disabled = !visible;
  }
}

function syncLeaveApprovalSummary() {
  if (currentType !== 'don_nghi_phep') return;
  const field = form.elements.namedItem('approval_summary');
  const daysField = form.elements.namedItem('leave_days');
  if (field) field.value = leaveApprovalInfo(daysField?.value).summary;
}

function onFormChange() {
  updateConditionalFields();
  syncLeaveApprovalSummary();
  renderPreview();
  issuesBox.classList.add('hidden');
  clearTimeout(saveTimer);
  draftState.textContent = 'Đang lưu bản nháp...';
  saveTimer = setTimeout(() => {
    localStorage.setItem(storageKey(currentType), JSON.stringify(getData()));
    draftState.textContent = `Đã lưu lúc ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.`;
  }, 300);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
}

function formatShortDate(value) {
  const raw = String(value || '');
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '...';
}

function symbolFor(type, data) {
  const copyCode = data.copy_type === 'SAO LỤC' ? 'SL' : data.copy_type === 'TRÍCH SAO' ? 'TS' : 'SY';
  const map = {
    cong_van: `ĐHYDCT-${data.unit_code || 'ABCD'}`,
    quyet_dinh_ca_biet: 'QĐ-ĐHYDCT',
    quyet_dinh_ban_hanh: 'QĐ-ĐHYDCT',
    van_ban_co_ten_loai: `${data.document_abbr || 'XX'}-ĐHYDCT`,
    bien_ban: 'BB-ĐHYDCT',
    giay_moi: 'GM-ĐHYDCT',
    giay_gioi_thieu: 'GGT-ĐHYDCT',
    ban_sao: `${copyCode}-ĐHYDCT`,
  };
  return map[type] || '';
}

function previewLines(type, data) {
  if (['quyet_dinh_ca_biet', 'quyet_dinh_ban_hanh'].includes(type)) {
    const out = [data.decision_authority || 'HIỆU TRƯỞNG TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ'];
    out.push(...String(data.legal_bases || '').split('\n').filter(Boolean).map((x) => /^Căn cứ/i.test(x) ? x : `Căn cứ ${x}`));
    if (data.proposal) out.push(`Xét đề nghị của ${data.proposal}.`);
    out.push('QUYẾT ĐỊNH:');
    out.push(...String(data.articles || '').split('\n').filter(Boolean).map((x, i) => `Điều ${i + 1}. ${x.replace(/^Điều\s+\d+\.\s*/i, '')}`));
    return out;
  }
  if (type === 'bien_ban') return [`Thời gian bắt đầu: ${data.start_time || '...'}`, `Địa điểm: ${data.location || '...'}`, `Thành phần tham dự: ${data.attendees || '...'}`, `Chủ tọa: ${data.chair || '...'}`, `Thư ký: ${data.secretary || '...'}`, 'Nội dung:', ...String(data.body || '').split('\n')];
  if (type === 'giay_moi') return [data.basis, 'Trường Đại học Y Dược Cần Thơ trân trọng kính mời:', data.invitee, `Đến dự: ${data.event || '...'}`, `Chủ trì: ${data.chair || '...'}`, `Thời gian: ${data.event_time || '...'}`, `Địa điểm: ${data.location || '...'}`, data.note].filter(Boolean);
  if (type === 'giay_gioi_thieu') return [`Kính gửi: ${data.recipient || '...'}.`, 'Trường Đại học Y Dược Cần Thơ trân trọng giới thiệu:', `Ông/Bà: ${data.person || '...'}`, `Chức vụ, đơn vị: ${data.person_title || '...'}`, `Được cử đến: ${data.destination || '...'}`, `Về việc: ${data.purpose || '...'}`];
  if (type === 'ban_sao') return [data.source_note || '(Trang hoặc phần cuối cùng của văn bản được sao)'];
  return String(data.body || '').split('\n');
}

function previewBody(type, data) {
  return previewLines(type, data).map((line) => {
    const value = String(line ?? '').trim() || ' ';
    const noIndent = /^(-|\d+[.)]|Điều\s+\d+|QUYẾT ĐỊNH:|Căn cứ|Xét đề nghị|Kính gửi:|Thời gian|Địa điểm|Thành phần|Chủ tọa|Thư ký|Nội dung:)/i.test(value);
    return `<p class="${noIndent ? 'no-indent' : ''}">${escapeHtml(value)}</p>`;
  }).join('');
}

function leaveDurationPreview(data) {
  const rawDays = String(data.leave_days || '...').replace('.', ',');
  const prefix = String(data.application_title || '').includes('PHÉP NĂM')
    ? `Đề nghị được nghỉ phép năm ${escapeHtml(data.leave_year || currentYear)}`
    : 'Đề nghị được nghỉ hưởng chế độ bảo hiểm xã hội';
  if (data.period_mode === 'Từ ngày đến ngày') {
    return `${prefix}, trong thời gian ${escapeHtml(rawDays)} ngày (từ ngày ${formatShortDate(data.leave_from)} đến ngày ${formatShortDate(data.leave_to)}).`;
  }
  const detail = data.leave_session === 'Cả ngày' ? `ngày ${formatShortDate(data.leave_from)}` : `${String(data.leave_session || 'nửa ngày').toLowerCase()} ngày ${formatShortDate(data.leave_from)}`;
  return `${prefix}, trong thời gian ${escapeHtml(rawDays)} ngày (${detail}).`;
}

function leaveApprovalLabels(days) {
  return leaveApprovalInfo(days).labels.map((label) => label.replace('\n', ' '));
}

function renderPersonalLeavePreview(data) {
  const recipients = String(data.recipients || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const recipientHtml = recipients.length <= 1
    ? `<div class="leave-recipient">Kính gửi: ${escapeHtml(recipients[0] || '...')}.</div>`
    : `<div class="leave-recipient"><div>Kính gửi:</div><div class="leave-recipient-list">${recipients.map((x, i) => `- ${escapeHtml(x)}${i === recipients.length - 1 ? '.' : ';'}`).join('<br>')}</div></div>`;
  const labels = leaveApprovalLabels(data.leave_days);
  const approvalHtml = labels.map((label, i) => `<div class="leave-approval-cell"><strong>${escapeHtml(label)}</strong>${i === labels.length - 1 ? `<em>${escapeHtml(data.applicant_signature_note || '')}</em>` : ''}<span></span>${i === labels.length - 1 ? `<b>${escapeHtml(String(data.applicant_name || '').toUpperCase())}</b>` : ''}</div>`).join('');
  let commitment = String(data.commitment_text || '');
  const handover = String(data.handover_person || '').trim();
  if (handover) commitment = commitment.replace(/cho người tiếp nhận/i, `cho ông/bà ${handover} tiếp nhận`);
  const approvals = labels.length
    ? `<div class="leave-approvals" style="grid-template-columns: repeat(${labels.length}, 1fr)">${approvalHtml}</div>`
    : '<div class="leave-approval-warning">Chưa tạo khối ký vì số ngày nghỉ không hợp lệ.</div>';
  paper.innerHTML = `
    <div class="personal-national"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><div>Độc lập - Tự do - Hạnh phúc</div><i></i></div>
    <div class="doc-title personal-title">${escapeHtml(data.application_title || 'ĐƠN XIN NGHỈ PHÉP NĂM')}</div>
    ${recipientHtml}
    <div class="body personal-body">
      <p class="no-indent">Tên tôi là: ${escapeHtml(String(data.applicant_name || '...').toUpperCase())}</p>
      <p class="no-indent">Chức vụ (chức danh): ${escapeHtml(data.job_title || '...')}</p>
      <p class="no-indent">Đơn vị công tác: ${escapeHtml(data.work_unit || '...')}</p>
      <p>${leaveDurationPreview(data)}</p>
      <p>Lý do nghỉ: ${escapeHtml(data.reason || '...')}</p>
      <p>Điện thoại liên hệ khi cần: ${escapeHtml(data.phone || '...')}</p>
      <p>${escapeHtml(commitment)}</p>
      <p>${escapeHtml(data.request_text || '')}</p>
      <p>${escapeHtml(data.thanks_text || '')}</p>
    </div>
    <div class="leave-date">${escapeHtml(formatDateVN(data.date, data.place || 'Cần Thơ'))}</div>
    ${approvals}`;
}

function renderCopyPreview(data) {
  const copyType = String(data.copy_type || 'SAO Y').toUpperCase();
  const copyCode = copyType === 'SAO LỤC' ? 'SL' : copyType === 'TRÍCH SAO' ? 'TS' : 'SY';
  const recipients = String(data.copy_recipients || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const recipientLines = recipients.length ? recipients.map((x) => `- ${escapeHtml(x)};`).join('<br>') : '- Như trên;';
  paper.innerHTML = `
    <div class="copy-source-box">${escapeHtml(data.source_note || '(Trang hoặc phần cuối cùng của văn bản được sao)')}</div>
    <div class="copy-certification">
      <div class="copy-cert-head">
        <div><strong>${escapeHtml(String(data.agency || 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ').toUpperCase())}</strong><i></i><span>Số: ${escapeHtml(data.number || '...')}/${copyCode}-ĐHYDCT</span></div>
        <div><strong>${escapeHtml(copyType)}</strong><i></i><span>${escapeHtml(formatDateVN(data.date, data.place || 'Cần Thơ'))}</span></div>
      </div>
      <div class="copy-cert-foot">
        <div><strong><em>Nơi nhận:</em></strong><br>${recipientLines}${data.save_line ? `<br>- Lưu: ${escapeHtml(data.save_line)}.` : ''}</div>
        <div class="copy-signature"><strong>${escapeHtml(data.sign_authority || '')}</strong><strong>${escapeHtml(data.sign_title || '')}</strong><span></span><b>${escapeHtml(data.sign_name || '')}</b></div>
      </div>
    </div>`;
}

function renderPreview() {
  const type = currentType;
  const data = getData();
  if (schemas[type]?.preview === 'personal_leave_application') {
    renderPersonalLeavePreview(data);
    return;
  }
  if (type === 'ban_sao') {
    renderCopyPreview(data);
    return;
  }

  const hasHeader = !['phu_luc'].includes(type);
  const titleMap = {
    cong_van: '',
    quyet_dinh_ca_biet: 'QUYẾT ĐỊNH',
    quyet_dinh_ban_hanh: 'QUYẾT ĐỊNH',
    van_ban_kem_qd: data.document_type || 'TÊN LOẠI VĂN BẢN',
    van_ban_co_ten_loai: data.document_type || 'TÊN LOẠI VĂN BẢN',
    bien_ban: 'BIÊN BẢN',
    giay_moi: 'GIẤY MỜI',
    giay_gioi_thieu: 'GIẤY GIỚI THIỆU',
    ban_sao: data.copy_type || 'SAO Y',
    phu_luc: data.appendix_number || 'PHỤ LỤC I',
  };
  let subject = data.subject || data.title || '';
  if (type === 'cong_van') subject = subject ? `V/v ${subject.replace(/^(V\/v|Về việc)\s*/i, '')}` : 'V/v ...';
  if (type === 'quyet_dinh_ca_biet') subject = subject ? `Về việc ${subject.replace(/^Về việc\s*/i, '')}` : 'Về việc ...';
  if (type === 'quyet_dinh_ban_hanh') subject = subject ? `Ban hành ${subject.replace(/^(Ban hành|Phê duyệt)\s*/i, '')}` : 'Ban hành ...';

  const headerHtml = hasHeader ? `
    <div class="doc-head">
      <div class="head-col"><span>${escapeHtml(data.parent_agency || 'BỘ Y TẾ')}</span><strong>${escapeHtml(data.agency || 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ')}</strong><div class="line"></div></div>
      <div class="head-col national"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><div class="motto">Độc lập - Tự do - Hạnh phúc</div><div class="line"></div></div>
    </div>
    ${type !== 'van_ban_kem_qd' ? `<div class="meta"><div>Số: ${escapeHtml(data.number || '...')}/${escapeHtml(symbolFor(type, data))}${type === 'cong_van' ? `<br>${escapeHtml(subject)}` : ''}</div><div class="date-line">${escapeHtml(formatDateVN(data.date, data.place || 'Cần Thơ'))}</div></div>` : ''}` : '';

  const recipient = type === 'cong_van' ? `<div class="recipient">Kính gửi: ${escapeHtml(String(data.recipients || '').split('\n').filter(Boolean).join('; ') || '...')}</div>` : '';
  const signName = data.sign_name || data.chair_name || '';
  const copyRecipients = String(data.copy_recipients || '').split('\n').filter(Boolean).map((x) => `- ${x};`).join('\n');
  paper.innerHTML = `${headerHtml}
    <div class="doc-title">${escapeHtml(titleMap[type] || '')}</div>
    ${subject && type !== 'cong_van' && type !== 'phu_luc' ? `<div class="doc-subject">${escapeHtml(subject)}</div>` : ''}
    ${type === 'phu_luc' ? `<div class="doc-subject">${escapeHtml(data.title || 'TIÊU ĐỀ PHỤ LỤC')}</div>` : ''}
    ${recipient}
    <div class="body">${previewBody(type, data)}</div>
    ${!['phu_luc', 'ban_sao'].includes(type) ? `<div class="signature"><div><strong><em>Nơi nhận:</em></strong><br>${escapeHtml(copyRecipients)}</div><div class="sign-right">${escapeHtml(data.sign_authority || '')}<br>${escapeHtml(data.sign_title || data.chair_title || '')}<div class="sign-space"></div>${escapeHtml(signName)}</div></div>` : ''}`;
}

function showIssues(issues) {
  issuesBox.replaceChildren();
  if (!issues.length) {
    issuesBox.className = 'issues success';
    issuesBox.textContent = 'Biểu mẫu đã đủ các trường bắt buộc. DOCX sẽ được tạo trực tiếp trên thiết bị.';
    return;
  }
  const hasError = issues.some((x) => x.level === 'error');
  issuesBox.className = `issues ${hasError ? 'error' : 'warning'}`;
  for (const issue of issues) {
    const row = document.createElement('div');
    row.className = 'issue-row';
    const tag = document.createElement('strong');
    tag.textContent = issue.level === 'error' ? 'Lỗi' : 'Lưu ý';
    row.append(tag, document.createTextNode(issue.message));
    row.addEventListener('click', () => document.getElementById(issue.field)?.focus());
    issuesBox.append(row);
  }
}

function validateCurrent() {
  const issues = validateData(currentType, getData());
  showIssues(issues);
  return issues;
}

async function exportDocx() {
  const issues = validateCurrent();
  const errors = issues.filter((x) => x.level === 'error');
  const blockingError = errors.find((issue) => currentType === 'don_nghi_phep' && issue.field === 'leave_days');
  if (blockingError) {
    document.getElementById(blockingError.field)?.focus();
    showToast('Không thể xuất DOCX: số ngày nghỉ không hợp lệ.');
    return;
  }
  if (errors.length && !window.confirm('Biểu mẫu còn thiếu thông tin bắt buộc. Vẫn xuất bản nháp DOCX?')) return;
  exportBtn.disabled = true;
  exportBtn.textContent = 'Đang tạo DOCX...';
  try {
    const data = getData();
    const blob = await documentToBlob(currentType, data);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = makeFilename(currentType, data);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Đã tạo DOCX trên trình duyệt. Không có dữ liệu nào được gửi lên máy chủ.');
  } catch (error) {
    console.error(error);
    showToast(`Không thể tạo DOCX: ${error.message}`);
  } finally {
    exportBtn.disabled = false;
    exportBtn.textContent = 'Xuất file DOCX';
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.add('hidden'), 3600);
}

function downloadJson() {
  const payload = { version: 4, type: currentType, saved_at: new Date().toISOString(), data: getData() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Ban_nhap_${currentType}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function loadJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(reader.result);
      const type = payload.type && schemas[payload.type] ? payload.type : currentType;
      const data = payload.data && typeof payload.data === 'object' ? payload.data : payload;
      localStorage.setItem(storageKey(type), JSON.stringify(data));
      setCurrentType(type);
      showToast('Đã mở bản nháp JSON.');
    } catch {
      showToast('File JSON không hợp lệ.');
    }
  };
  reader.readAsText(file, 'utf-8');
}

function renderTemplateNav(query = '') {
  const keyword = query.trim().toLocaleLowerCase('vi-VN');
  templateNav.replaceChildren();
  let visibleCount = 0;
  for (const category of templateCategories) {
    const items = Object.entries(schemas).filter(([, schema]) => {
      if (schema.category !== category.id) return false;
      const searchable = `${schema.label} ${schema.shortLabel || ''} ${schema.help || ''}`.toLocaleLowerCase('vi-VN');
      return !keyword || searchable.includes(keyword);
    });
    if (!items.length) continue;
    visibleCount += items.length;
    const group = document.createElement('section');
    group.className = 'template-group';
    const heading = document.createElement('div');
    heading.className = 'template-group-heading';
    heading.innerHTML = `<strong>${escapeHtml(category.label)}</strong><span>${items.length}</span>`;
    const list = document.createElement('div');
    list.className = 'template-list';
    for (const [id, schema] of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `template-item ${id === currentType ? 'active' : ''}`;
      button.dataset.type = id;
      const subtitle = schema.shortLabel && schema.shortLabel !== schema.label ? schema.label : (schema.help || '').slice(0, 78);
      button.innerHTML = `<span>${escapeHtml(schema.shortLabel || schema.label)}</span><small>${escapeHtml(subtitle)}</small>`;
      button.addEventListener('click', () => setCurrentType(id));
      list.append(button);
    }
    group.append(heading, list);
    templateNav.append(group);
  }
  if (!visibleCount) {
    const empty = document.createElement('p');
    empty.className = 'template-empty';
    empty.textContent = 'Không tìm thấy biểu mẫu phù hợp.';
    templateNav.append(empty);
  }
  templateCount.textContent = keyword ? `${visibleCount}/${Object.keys(schemas).length} mẫu` : `${Object.keys(schemas).length} mẫu`;
}

function setCurrentType(type) {
  if (!schemas[type]) return;
  currentType = type;
  localStorage.setItem('vb_last_type', type);
  renderTemplateNav(templateSearch.value);
  renderForm(type);
  document.querySelector('.form-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function init() {
  const last = localStorage.getItem('vb_last_type') || 'cong_van';
  currentType = schemas[last] ? last : 'cong_van';
  renderTemplateNav();
  renderForm(currentType);
}

templateSearch.addEventListener('input', () => renderTemplateNav(templateSearch.value));
validateBtn.addEventListener('click', validateCurrent);
exportBtn.addEventListener('click', exportDocx);
saveJsonBtn.addEventListener('click', downloadJson);
loadJsonInput.addEventListener('change', () => {
  if (loadJsonInput.files?.[0]) loadJson(loadJsonInput.files[0]);
  loadJsonInput.value = '';
});
resetBtn.addEventListener('click', () => {
  if (!window.confirm('Xóa toàn bộ bản nháp của biểu mẫu này?')) return;
  localStorage.removeItem(storageKey(currentType));
  renderForm(currentType);
  showToast('Đã xóa bản nháp.');
});
collapsePreviewBtn.addEventListener('click', () => document.body.classList.toggle('preview-hidden'));

init();
