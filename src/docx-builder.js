import {
  AlignmentType,
  BorderStyle,
  Document,
  Header,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';
import { currentYear, leaveApprovalInfo, schemas, todayISO } from './schemas.js';

const FONT = 'Times New Roman';
const BLACK = '000000';
const A4_WIDTH = 11906;
const A4_HEIGHT = 16838;
const NONE_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const TABLE_NONE = { top: NONE_BORDER, bottom: NONE_BORDER, left: NONE_BORDER, right: NONE_BORDER, insideHorizontal: NONE_BORDER, insideVertical: NONE_BORDER };
const LINE_BORDER = { style: BorderStyle.SINGLE, size: 6, color: BLACK, space: 1 };

const mm = (value) => convertMillimetersToTwip(value);
const cm = (value) => mm(value * 10);
const clean = (value, fallback = '') => String(value ?? fallback).replace(/\r/g, '').trim();
const lines = (value) => String(value ?? '').replace(/\r/g, '').split('\n').map((x) => x.trim()).filter(Boolean);

function dateParts(value) {
  const raw = clean(value);
  const [fallbackYear, fallbackMonth, fallbackDay] = todayISO.split('-');
  if (!raw) return [fallbackDay, fallbackMonth, fallbackYear];
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return [iso[3].padStart(2, '0'), iso[2].padStart(2, '0'), iso[1]];
  const vn = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (vn) return [vn[1].padStart(2, '0'), vn[2].padStart(2, '0'), vn[3]];
  return [fallbackDay, fallbackMonth, fallbackYear];
}

export function formatDateVN(value, place = 'Cần Thơ') {
  const [d, m, y] = dateParts(value);
  return `${clean(place, 'Cần Thơ')}, ngày ${d} tháng ${m} năm ${y}`;
}

function shortDate(value) {
  return dateParts(value).join('/');
}

function displayAgency(value) {
  const agency = clean(value, 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ');
  if (agency.toUpperCase() === 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ') return 'Trường Đại học Y Dược Cần Thơ';
  return agency;
}

function run(text, { size = 13, bold = false, italics = false, allCaps = false, characterSpacing = undefined, scale = undefined } = {}) {
  return new TextRun({
    text: String(text ?? ''),
    font: FONT,
    size: Math.round(size * 2),
    bold,
    italics,
    color: BLACK,
    allCaps,
    characterSpacing,
    scale,
    language: { value: 'vi-VN', eastAsia: 'vi-VN', bidirectional: 'vi-VN' },
  });
}

function paragraph(children = [], {
  align = AlignmentType.JUSTIFIED,
  firstLine = null,
  left = null,
  right = null,
  hanging = null,
  before = 0,
  after = 120,
  line = 276,
  keepNext = false,
  keepLines = true,
  borderBottom = null,
  pageBreakBefore = false,
} = {}) {
  const indent = {};
  if (firstLine !== null) indent.firstLine = cm(firstLine);
  if (left !== null) indent.left = cm(left);
  if (right !== null) indent.right = cm(right);
  if (hanging !== null) indent.hanging = cm(hanging);
  return new Paragraph({
    children: Array.isArray(children) ? children : [run(children)],
    alignment: align,
    indent: Object.keys(indent).length ? indent : undefined,
    spacing: { before, after, line, lineRule: 'auto' },
    keepNext,
    keepLines,
    pageBreakBefore,
    border: borderBottom ? { bottom: borderBottom } : undefined,
  });
}

function centerLine(text, options = {}) {
  return paragraph([run(text, options)], { align: AlignmentType.CENTER, firstLine: 0, after: options.after ?? 0, line: options.line ?? 240, keepNext: options.keepNext ?? false, borderBottom: options.borderBottom ?? null, left: options.left ?? null, right: options.right ?? null });
}

function emptyParagraph(heightLines = 1) {
  return paragraph([run('')], { align: AlignmentType.LEFT, firstLine: 0, after: Math.max(0, (heightLines - 1) * 120), line: 240, keepLines: false });
}

function inlineRuns(text) {
  const raw = String(text ?? '');
  const out = [];
  const regex = /(\*\*[^*]+\*\*|(?<!\*)\*[^*]+\*(?!\*))/g;
  let last = 0;
  for (const match of raw.matchAll(regex)) {
    if (match.index > last) out.push(run(raw.slice(last, match.index)));
    const token = match[0];
    if (token.startsWith('**')) out.push(run(token.slice(2, -2), { bold: true }));
    else out.push(run(token.slice(1, -1), { italics: true }));
    last = match.index + token.length;
  }
  if (last < raw.length) out.push(run(raw.slice(last)));
  return out.length ? out : [run('')];
}

function ensureClosing(text) {
  const value = clean(text);
  if (!value) return '';
  return value.endsWith('./.') ? value : `${value.replace(/[.\s]+$/, '')}./.`;
}

function bodyParagraphs(value, { closing = false } = {}) {
  const rawLines = String(value ?? '').replace(/\r/g, '').split('\n');
  while (rawLines.length && !rawLines[0].trim()) rawLines.shift();
  while (rawLines.length && !rawLines.at(-1).trim()) rawLines.pop();
  if (closing) {
    for (let i = rawLines.length - 1; i >= 0; i -= 1) {
      if (rawLines[i].trim()) {
        rawLines[i] = ensureClosing(rawLines[i]);
        break;
      }
    }
  }
  if (!rawLines.length) rawLines.push('');
  return rawLines.map((raw) => {
    const text = raw.replace(/\t/g, ' ').trim();
    if (!text) return emptyParagraph();
    const article = text.match(/^(Điều\s+\d+[a-zA-ZđĐ]?\.)\s*(.*)$/i);
    const numbered = text.match(/^(\d+(?:\.\d+)*[.)]?)\s+(.*)$/);
    const bullet = text.match(/^[-–•]\s*(.*)$/);
    if (article) return paragraph([run(`${article[1]} `, { bold: true }), ...inlineRuns(article[2])], { firstLine: 0, after: 120 });
    if (numbered) return paragraph([run(`${numbered[1]} `, { bold: true }), ...inlineRuns(numbered[2])], { firstLine: 0, left: 0.5, after: 120 });
    if (bullet) return paragraph([run('- '), ...inlineRuns(bullet[1])], { firstLine: 0, left: 0.75, hanging: 0.5, after: 80 });
    return paragraph(inlineRuns(text), { firstLine: 1.27, after: 120 });
  });
}

function cell(children, { width, verticalAlign = VerticalAlign.TOP, margins = { top: 0, bottom: 0, left: 80, right: 80 }, borders = TABLE_NONE } = {}) {
  return new TableCell({ children, width: width ? { size: width, type: WidthType.DXA } : undefined, verticalAlign, margins, borders });
}

function officialHeader(data, symbol, { subject = '', omitMeta = false } = {}) {
  const leftWidth = 3600;
  const rightWidth = 5750;
  const parent = clean(data.parent_agency, 'BỘ Y TẾ').toUpperCase();
  const agency = clean(data.agency, 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ').toUpperCase();
  const leftTop = [
    centerLine(parent, { size: 12, keepNext: true }),
    centerLine(agency, { size: 12, bold: true, borderBottom: LINE_BORDER, left: 1.0, right: 1.0, keepNext: false }),
  ];
  const rightTop = [
    paragraph([run('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { size: 12, bold: true, characterSpacing: -10, scale: 86 })], { align: AlignmentType.CENTER, firstLine: 0, after: 0, line: 240, keepNext: true }),
    paragraph([run('Độc lập - Tự do - Hạnh phúc', { size: 13, bold: true, characterSpacing: -8, scale: 86 })], { align: AlignmentType.CENTER, firstLine: 0, after: 0, line: 240, borderBottom: LINE_BORDER, left: 1.45, right: 1.45 }),
  ];
  const rows = [new TableRow({ children: [cell(leftTop, { width: leftWidth }), cell(rightTop, { width: rightWidth })] })];
  if (!omitMeta) {
    const number = clean(data.number);
    const leftMeta = [centerLine(`Số: ${number || '     '}/${symbol}`, { size: 13 })];
    if (subject) leftMeta.push(centerLine(subject, { size: 12, after: 0 }));
    const rightMeta = [centerLine(formatDateVN(data.date, data.place), { size: 13, italics: true })];
    rows.push(new TableRow({ children: [cell(leftMeta, { width: leftWidth, margins: { top: 80, bottom: 0, left: 80, right: 80 } }), cell(rightMeta, { width: rightWidth, margins: { top: 80, bottom: 0, left: 80, right: 80 } })] }));
  }
  return new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE }, layout: TableLayoutType.FIXED, borders: TABLE_NONE });
}

function recipientParagraphs(value) {
  const recipients = lines(value).map((x) => x.replace(/^[-–•]\s*/, ''));
  if (!recipients.length) return [paragraph([run('Kính gửi: '), run('...')], { align: AlignmentType.LEFT, firstLine: 1.27, after: 120 })];
  if (recipients.length === 1) return [paragraph([run('Kính gửi: '), run(`${recipients[0]}.`)], { align: AlignmentType.LEFT, firstLine: 1.27, after: 120 })];
  return [
    centerLine('Kính gửi:', { size: 13, after: 60 }),
    ...recipients.map((item, index) => paragraph([run(`- ${item}${index === recipients.length - 1 ? '.' : ';'}`)], { align: AlignmentType.LEFT, firstLine: 0, left: 4.0, hanging: 0.5, after: 40 })),
  ];
}

function copyRecipientCell(data, fallback = 'Như trên') {
  const recipients = lines(data.copy_recipients).map((x) => x.replace(/^[-–•]\s*/, ''));
  const save = clean(data.save_line, 'VT');
  const children = [paragraph([run('Nơi nhận:', { size: 12, bold: true, italics: true })], { align: AlignmentType.LEFT, firstLine: 0, after: 20, line: 220 })];
  const effective = recipients.length ? recipients : [fallback];
  effective.forEach((item) => children.push(paragraph([run(`- ${item.replace(/[;.]$/, '')};`, { size: 11 })], { align: AlignmentType.LEFT, firstLine: 0, left: 0.2, hanging: 0.2, after: 0, line: 210, keepLines: false })));
  children.push(paragraph([run(`- Lưu: ${save.replace(/^Lưu:\s*/i, '').replace(/[;.]$/, '')}.`, { size: 11 })], { align: AlignmentType.LEFT, firstLine: 0, left: 0.2, hanging: 0.2, after: 0, line: 210, keepLines: false }));
  return children;
}

function signatureCell(data) {
  const authority = clean(data.sign_authority).toUpperCase();
  const title = clean(data.sign_title).toUpperCase();
  const name = clean(data.sign_name);
  const children = [];
  if (authority) children.push(centerLine(authority, { size: 13, bold: true }));
  if (title) children.push(centerLine(title, { size: 13, bold: true }));
  if (!authority && !title) children.push(centerLine('THẨM QUYỀN KÝ', { size: 13, bold: true }));
  children.push(emptyParagraph(4));
  children.push(centerLine(name || ' ', { size: 13, bold: true }));
  return children;
}

function signatureTable(data, fallbackRecipient = 'Như trên') {
  return new Table({
    rows: [new TableRow({ children: [cell(copyRecipientCell(data, fallbackRecipient), { width: 4300 }), cell(signatureCell(data), { width: 5900 })] })],
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_NONE,
  });
}

function decisionChildren(data, indirect) {
  const subject = clean(data.subject).replace(indirect ? /^(Ban hành|Phê duyệt)\s*[:\-]?\s*/i : /^Về việc\s*[:\-]?\s*/i, '');
  const issuer = clean(data.decision_authority, 'HIỆU TRƯỞNG TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ').toUpperCase();
  const bases = lines(data.legal_bases);
  const articles = lines(data.articles);
  const children = [
    officialHeader(data, 'QĐ-ĐHYDCT'),
    emptyParagraph(),
    centerLine('QUYẾT ĐỊNH', { size: 14, bold: true, keepNext: true }),
    centerLine(`${indirect ? 'Ban hành' : 'Về việc'} ${subject || '...'}`, { size: 14, bold: true, borderBottom: LINE_BORDER, left: 3.0, right: 3.0 }),
    emptyParagraph(),
    centerLine(issuer, { size: 13, bold: true }),
    emptyParagraph(),
  ];
  const effectiveBases = bases.length ? bases : ['...............................................................'];
  effectiveBases.forEach((basis) => {
    const text = /^Căn cứ\b/i.test(basis) ? basis : `Căn cứ ${basis}`;
    children.push(paragraph([run(`${text.replace(/[;,.\s]+$/, '')};`, { italics: true })], { firstLine: 1.27, after: 120 }));
  });
  children.push(paragraph([run(`Xét đề nghị của ${clean(data.proposal, '...............................................................').replace(/[.\s]+$/, '')}.`, { italics: true })], { firstLine: 1.27, after: 120 }));
  children.push(centerLine('QUYẾT ĐỊNH:', { size: 13, bold: true, after: 120 }));
  const effectiveArticles = articles.length ? articles : ['...............................................................', '...............................................................', '...............................................................'];
  effectiveArticles.forEach((article, idx) => {
    const text = article.replace(/^Điều\s+\d+[a-zA-ZđĐ]?\.\s*/i, '');
    children.push(paragraph([run(`Điều ${idx + 1}. `, { bold: true }), ...inlineRuns(idx === effectiveArticles.length - 1 ? ensureClosing(text) : text)], { firstLine: 0, after: 120 }));
  });
  children.push(signatureTable(data, 'Như Điều cuối'));
  return children;
}

function namedDocumentChildren(data) {
  const typeName = clean(data.document_type, 'TÊN LOẠI VĂN BẢN').toUpperCase();
  const abbr = clean(data.document_abbr, 'XX').toUpperCase();
  return [
    officialHeader(data, `${abbr}-ĐHYDCT`),
    emptyParagraph(),
    centerLine(typeName, { size: 14, bold: true, keepNext: true }),
    centerLine(clean(data.subject, 'Trích yếu nội dung văn bản'), { size: 14, bold: true, borderBottom: LINE_BORDER, left: 3.0, right: 3.0 }),
    emptyParagraph(),
    ...bodyParagraphs(data.body, { closing: true }),
    signatureTable(data, 'Như trên'),
  ];
}

function meetingDetail(label, value, { multiline = false } = {}) {
  if (!multiline) return paragraph([run(`${label}: `, { bold: true }), run(clean(value, '...'))], { firstLine: 0, after: 80 });
  const values = lines(value);
  const children = [paragraph([run(`${label}:`, { bold: true })], { firstLine: 0, after: 40 })];
  if (!values.length) values.push('...');
  values.forEach((item) => children.push(paragraph([run(`- ${item}`)], { firstLine: 0, left: 0.75, hanging: 0.5, after: 40 })));
  return children;
}

function bienBanChildren(data) {
  const details = [
    meetingDetail('Thời gian bắt đầu', data.start_time),
    meetingDetail('Địa điểm', data.location),
    ...meetingDetail('Thành phần tham dự', data.attendees, { multiline: true }),
    meetingDetail('Chủ tọa', data.chair),
    meetingDetail('Thư ký buổi họp', data.secretary),
    paragraph([run('Nội dung:', { bold: true })], { firstLine: 0, after: 80 }),
    ...bodyParagraphs(data.body),
    paragraph([run(`Biên bản kết thúc lúc ${clean(data.end_time, '...')} ngày ${shortDate(data.end_date)} và được các thành viên thống nhất./.`)], { firstLine: 1.27, after: 120 }),
  ];
  const signatures = new Table({
    rows: [new TableRow({ children: [
      cell([centerLine('THƯ KÝ', { size: 13, bold: true }), emptyParagraph(4), centerLine(clean(data.secretary_name, ' '), { size: 13, bold: true })], { width: 5100 }),
      cell([centerLine(clean(data.chair_title, 'CHỦ TỌA').toUpperCase(), { size: 13, bold: true }), emptyParagraph(4), centerLine(clean(data.chair_name, ' '), { size: 13, bold: true })], { width: 5100 }),
    ] })], width: { size: 100, type: WidthType.PERCENTAGE }, layout: TableLayoutType.FIXED, borders: TABLE_NONE,
  });
  return [
    officialHeader(data, 'BB-ĐHYDCT'),
    emptyParagraph(),
    centerLine('BIÊN BẢN', { size: 14, bold: true, keepNext: true }),
    centerLine(clean(data.subject, 'Nội dung cuộc họp'), { size: 14, bold: true, borderBottom: LINE_BORDER, left: 3.0, right: 3.0 }),
    emptyParagraph(),
    ...details,
    signatures,
    new Table({ rows: [new TableRow({ children: [cell(copyRecipientCell(data, 'Các thành viên dự họp'), { width: 4300 }), cell([emptyParagraph()], { width: 5900 })] })], width: { size: 100, type: WidthType.PERCENTAGE }, layout: TableLayoutType.FIXED, borders: TABLE_NONE }),
  ];
}

function giayMoiChildren(data) {
  const children = [
    officialHeader(data, 'GM-ĐHYDCT'),
    emptyParagraph(),
    centerLine('GIẤY MỜI', { size: 14, bold: true, keepNext: true }),
    centerLine(clean(data.subject, 'Nội dung cuộc họp'), { size: 14, bold: true, borderBottom: LINE_BORDER, left: 3.0, right: 3.0 }),
    emptyParagraph(),
  ];
  lines(data.basis).forEach((basis) => children.push(paragraph([run(ensureClosing(basis), { italics: true })], { firstLine: 1.27, after: 120 })));
  children.push(paragraph([run(`${displayAgency(data.agency)} trân trọng kính mời:`)], { firstLine: 1.27, after: 120 }));
  lines(data.invitee).forEach((item) => children.push(centerLine(item, { size: 13, bold: true, after: 60 })));
  children.push(paragraph([run('Đến dự: ', { bold: true }), run(clean(data.event, '...'))], { firstLine: 1.27, after: 100 }));
  children.push(paragraph([run('Chủ trì: ', { bold: true }), run(clean(data.chair, '...'))], { firstLine: 1.27, after: 100 }));
  children.push(paragraph([run('Thời gian: ', { bold: true }), run(clean(data.event_time, '...'))], { firstLine: 1.27, after: 100 }));
  children.push(paragraph([run('Địa điểm: ', { bold: true }), run(clean(data.location, '...'))], { firstLine: 1.27, after: 100 }));
  if (clean(data.note)) children.push(paragraph(inlineRuns(ensureClosing(data.note)), { firstLine: 1.27, after: 120 }));
  children.push(signatureTable(data, 'Như trên'));
  return children;
}

function giayGioiThieuChildren(data) {
  const person = clean(data.person, '...');
  return [
    officialHeader(data, 'GGT-ĐHYDCT'),
    emptyParagraph(),
    centerLine('GIẤY GIỚI THIỆU', { size: 14, bold: true, borderBottom: LINE_BORDER, left: 3.0, right: 3.0 }),
    emptyParagraph(),
    paragraph([run('Kính gửi: '), run(`${clean(data.recipient, '...')}.`)], { align: AlignmentType.LEFT, firstLine: 1.27, after: 120 }),
    paragraph([run(`${displayAgency(data.agency)} trân trọng giới thiệu:`)], { firstLine: 1.27, after: 120 }),
    paragraph([run('Ông/Bà: ', { bold: true }), run(person)], { firstLine: 1.27, after: 100 }),
    paragraph([run('Chức vụ, đơn vị: ', { bold: true }), run(clean(data.person_title, '...'))], { firstLine: 1.27, after: 100 }),
    paragraph([run('Được cử đến: ', { bold: true }), run(clean(data.destination, '...'))], { firstLine: 1.27, after: 100 }),
    paragraph([run('Về việc: ', { bold: true }), ...inlineRuns(clean(data.purpose, '...'))], { firstLine: 1.27, after: 120 }),
    paragraph([run(`Đề nghị Quý cơ quan tạo điều kiện để ông/bà ${person} hoàn thành nhiệm vụ.`)], { firstLine: 1.27, after: 120 }),
    paragraph([run(`Giấy này có giá trị đến hết ngày ${shortDate(data.valid_to)}./.`)], { firstLine: 1.27, after: 120 }),
    signatureTable(data, 'Như trên'),
  ];
}

function vanBanKemQDChildren(data) {
  const reference = `(Ban hành kèm theo Quyết định số ${clean(data.decision_number, '...')} ngày ${shortDate(data.decision_date)})`;
  const children = [
    officialHeader(data, '', { omitMeta: true }),
    emptyParagraph(),
    centerLine(clean(data.document_type, 'TÊN LOẠI VĂN BẢN').toUpperCase(), { size: 14, bold: true, keepNext: true }),
    centerLine(clean(data.subject, 'Trích yếu nội dung văn bản'), { size: 14, bold: true, borderBottom: LINE_BORDER, left: 3.0, right: 3.0 }),
    centerLine(reference, { size: 13, italics: true, after: 120 }),
    ...bodyParagraphs(data.body, { closing: true }),
  ];
  if (clean(data.sign_authority) || clean(data.sign_title) || clean(data.sign_name)) {
    children.push(new Table({ rows: [new TableRow({ children: [cell([emptyParagraph()], { width: 4300 }), cell(signatureCell(data), { width: 5900 })] })], width: { size: 100, type: WidthType.PERCENTAGE }, layout: TableLayoutType.FIXED, borders: TABLE_NONE }));
  }
  return children;
}

function phuLucChildren(data) {
  return [
    centerLine(clean(data.appendix_number, 'Phụ lục I'), { size: 13, bold: true, keepNext: true }),
    centerLine(clean(data.title, 'TIÊU ĐỀ CỦA PHỤ LỤC').toUpperCase(), { size: 14, bold: true, keepNext: true }),
    centerLine(`(Kèm theo ${clean(data.reference_type, 'Văn bản')} số ${clean(data.reference_number, '...')} ngày ${shortDate(data.reference_date)}`, { size: 13, italics: true, keepNext: true }),
    centerLine(`của ${displayAgency(data.agency)})`, { size: 13, italics: true, after: 160 }),
    ...bodyParagraphs(data.body, { closing: true }),
  ];
}

function banSaoChildren(data) {
  const copyType = clean(data.copy_type, 'SAO Y').toUpperCase();
  const code = { 'SAO Y': 'SY', 'SAO LỤC': 'SL', 'TRÍCH SAO': 'TS' }[copyType] || 'SY';
  const sourceBox = new Table({
    rows: [new TableRow({ height: { value: cm(8), rule: 'atLeast' }, children: [cell([
      emptyParagraph(4),
      centerLine(clean(data.source_note, '(Trang hoặc phần cuối cùng của văn bản được sao)'), { size: 13, italics: true }),
      emptyParagraph(4),
    ], { width: 10200, verticalAlign: VerticalAlign.CENTER, borders: { top: LINE_BORDER, bottom: LINE_BORDER, left: LINE_BORDER, right: LINE_BORDER, insideHorizontal: NONE_BORDER, insideVertical: NONE_BORDER } })] })],
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_NONE,
  });
  const certification = new Table({
    rows: [
      new TableRow({ children: [
        cell([centerLine(clean(data.agency, 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ').toUpperCase(), { size: 12, bold: true, borderBottom: LINE_BORDER, left: 1.0, right: 1.0 }), centerLine(`Số: ${clean(data.number, '     ')}/${code}-ĐHYDCT`, { size: 13 })], { width: 5100 }),
        cell([centerLine(copyType, { size: 13, bold: true, borderBottom: LINE_BORDER, left: 1.5, right: 1.5 }), centerLine(formatDateVN(data.date, data.place), { size: 13, italics: true })], { width: 5100 }),
      ] }),
      new TableRow({ children: [cell(copyRecipientCell(data, 'Như trên'), { width: 4300 }), cell(signatureCell(data), { width: 5900 })] }),
    ],
    width: { size: 100, type: WidthType.PERCENTAGE }, layout: TableLayoutType.FIXED, borders: TABLE_NONE,
  });
  return [sourceBox, emptyParagraph(), certification];
}

function congVanChildren(data) {
  const subject = clean(data.subject).replace(/^(V\/v|Về việc)\s*[:\-]?\s*/i, '');
  const unit = clean(data.unit_code, 'ABCD').toUpperCase();
  return [
    officialHeader(data, `ĐHYDCT-${unit}`, { subject: `V/v ${subject || '...'}` }),
    emptyParagraph(),
    ...recipientParagraphs(data.recipients),
    ...bodyParagraphs(data.body, { closing: true }),
    signatureTable(data, 'Như trên'),
  ];
}


function leaveDaysText(value) {
  const parsed = Number(String(value ?? '').replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed <= 0) return '...';
  if (Number.isInteger(parsed)) return parsed === 1 ? '01' : String(parsed).padStart(2, '0');
  return String(parsed).replace('.', ',');
}

function personalNationalHeader() {
  return [
    centerLine('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { size: 13, bold: true, keepNext: true }),
    centerLine('Độc lập - Tự do - Hạnh phúc', { size: 13, bold: true, borderBottom: LINE_BORDER, left: 4.25, right: 4.25 }),
  ];
}

function personalRecipients(value) {
  const recipients = lines(value).map((item) => item.replace(/^[-–•]\s*/, '').replace(/[;.]$/, ''));
  if (!recipients.length) return [paragraph([run('Kính gửi: ...')], { align: AlignmentType.LEFT, firstLine: 1.27, after: 100 })];
  if (recipients.length === 1) return [paragraph([run(`Kính gửi: ${recipients[0]}.`)], { align: AlignmentType.LEFT, firstLine: 1.27, after: 100 })];
  return [
    paragraph([run('Kính gửi:')], { align: AlignmentType.LEFT, firstLine: 1.27, after: 20 }),
    ...recipients.map((item, index) => paragraph([run(`- ${item}${index === recipients.length - 1 ? '.' : ';'}`)], {
      align: AlignmentType.LEFT, firstLine: 0, left: 3.8, hanging: 0.5, after: 10, line: 240,
    })),
  ];
}

function leaveRequestSentence(data) {
  const annual = clean(data.application_title).includes('PHÉP NĂM');
  const prefix = annual
    ? `Đề nghị được nghỉ phép năm ${clean(data.leave_year, String(currentYear))}`
    : 'Đề nghị được nghỉ hưởng chế độ bảo hiểm xã hội';
  const days = leaveDaysText(data.leave_days);
  if (clean(data.period_mode) === 'Từ ngày đến ngày') {
    return `${prefix}, trong thời gian ${days} ngày (từ ngày ${shortDate(data.leave_from)} đến ngày ${shortDate(data.leave_to)}).`;
  }
  const session = clean(data.leave_session, 'Cả ngày');
  const detail = session === 'Cả ngày' ? `ngày ${shortDate(data.leave_from)}` : `${session.toLowerCase()} ngày ${shortDate(data.leave_from)}`;
  return `${prefix}, trong thời gian ${days} ngày (${detail}).`;
}

function approvalLabels(days) {
  return leaveApprovalInfo(days).labels;
}

function personalApprovalTable(data) {
  const labels = approvalLabels(data.leave_days);
  if (!labels.length) throw new Error('Số ngày nghỉ không hợp lệ. Chỉ dùng 0,5 ngày; 1 ngày; hoặc từ 2 ngày trở lên.');
  const width = Math.floor(10200 / labels.length);
  const cells = labels.map((label, index) => {
    const isApplicant = index === labels.length - 1;
    const children = [];
    for (const part of label.split('\n')) children.push(centerLine(part, { size: 13, bold: true, line: 230 }));
    if (isApplicant && clean(data.applicant_signature_note)) {
      children.push(centerLine(clean(data.applicant_signature_note), { size: 13, italics: true, line: 230 }));
    }
    children.push(emptyParagraph(isApplicant ? 4 : 5));
    if (isApplicant) children.push(centerLine(clean(data.applicant_name, ' '), { size: 13, bold: true }));
    return cell(children, { width, margins: { top: 0, bottom: 0, left: 20, right: 20 } });
  });
  return new Table({
    rows: [new TableRow({ children: cells })],
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_NONE,
  });
}

function personalLeaveApplicationChildren(data) {
  let commitment = clean(data.commitment_text, 'Tôi xin hứa bàn giao lại công việc và tài liệu mà bản thân phụ trách cho người tiếp nhận. Sau khi kết thúc thời gian nghỉ, tôi sẽ tiếp tục trở lại công tác và chấp hành mọi sự phân công của Trưởng đơn vị/Giám đốc.');
  const handover = clean(data.handover_person);
  if (handover) commitment = commitment.replace(/cho người tiếp nhận/i, `cho ông/bà ${handover} tiếp nhận`);
  const requestText = clean(data.request_text, 'Rất mong Giám đốc Bệnh viện/Phòng Tổ chức - Hành chính/Trưởng đơn vị giải quyết cho tôi theo nguyện vọng trên.');
  const thanks = clean(data.thanks_text, 'Tôi xin chân thành cảm ơn./.');
  return [
    ...personalNationalHeader(),
    emptyParagraph(),
    centerLine(clean(data.application_title, 'ĐƠN XIN NGHỈ PHÉP NĂM').toUpperCase(), { size: 14, bold: true, after: 160 }),
    ...personalRecipients(data.recipients),
    emptyParagraph(),
    paragraph([run('Tên tôi là: '), run(clean(data.applicant_name, '...').toUpperCase())], { align: AlignmentType.LEFT, firstLine: 1.27, after: 70, line: 250 }),
    paragraph([run('Chức vụ (chức danh): '), run(clean(data.job_title, '...'))], { align: AlignmentType.LEFT, firstLine: 1.27, after: 70, line: 250 }),
    paragraph([run('Đơn vị công tác: '), run(clean(data.work_unit, '...'))], { align: AlignmentType.LEFT, firstLine: 1.27, after: 70, line: 250 }),
    paragraph(inlineRuns(leaveRequestSentence(data)), { firstLine: 1.27, after: 70, line: 250 }),
    paragraph([run('Lý do nghỉ: '), ...inlineRuns(clean(data.reason, '...'))], { firstLine: 1.27, after: 70, line: 250 }),
    paragraph([run('Điện thoại liên hệ khi cần: '), run(clean(data.phone, '...'))], { firstLine: 1.27, after: 90, line: 250 }),
    paragraph(inlineRuns(commitment), { firstLine: 1.27, after: 90, line: 250 }),
    paragraph(inlineRuns(requestText), { firstLine: 1.27, after: 90, line: 250 }),
    paragraph(inlineRuns(thanks), { firstLine: 1.27, after: 150, line: 250 }),
    paragraph([run(formatDateVN(data.date, data.place), { italics: true })], { align: AlignmentType.RIGHT, firstLine: 0, after: 50, line: 240 }),
    personalApprovalTable(data),
  ];
}

function buildChildren(type, data) {
  const builder = schemas[type]?.builder || type;
  switch (builder) {
    case 'personal_leave_application': return personalLeaveApplicationChildren(data);
    case 'cong_van': return congVanChildren(data);
    case 'quyet_dinh_ca_biet': return decisionChildren(data, false);
    case 'quyet_dinh_ban_hanh': return decisionChildren(data, true);
    case 'van_ban_kem_qd': return vanBanKemQDChildren(data);
    case 'van_ban_co_ten_loai': return namedDocumentChildren(data);
    case 'bien_ban': return bienBanChildren(data);
    case 'giay_moi': return giayMoiChildren(data);
    case 'giay_gioi_thieu': return giayGioiThieuChildren(data);
    case 'ban_sao': return banSaoChildren(data);
    case 'phu_luc': return phuLucChildren(data);
    default: throw new Error('Loại văn bản không được hỗ trợ.');
  }
}

function pageHeader() {
  return new Header({ children: [paragraph([new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 26, color: BLACK })], { align: AlignmentType.CENTER, firstLine: 0, after: 0, line: 220 })] });
}

function emptyHeader() {
  return new Header({ children: [paragraph([run('')], { align: AlignmentType.CENTER, firstLine: 0, after: 0, line: 220 })] });
}

export function createDocument(type, data) {
  if (!schemas[type]) throw new Error('Loại văn bản không hợp lệ.');
  const children = buildChildren(type, data);
  return new Document({
    creator: 'Web Biểu mẫu Văn bản Hành chính',
    title: schemas[type].label,
    description: 'Tạo trực tiếp trên trình duyệt, không gửi dữ liệu lên máy chủ.',
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 26, color: BLACK },
          paragraph: { spacing: { after: 120, line: 276 }, alignment: AlignmentType.JUSTIFIED },
        },
      },
    },
    settings: { updateFields: true, compatibilityModeVersion: 15 },
    sections: [{
      properties: {
        titlePage: true,
        page: {
          size: { width: A4_WIDTH, height: A4_HEIGHT, orientation: PageOrientation.PORTRAIT },
          margin: { top: mm(20), bottom: mm(20), left: mm(30), right: mm(15), header: mm(8), footer: mm(8) },
        },
      },
      headers: { first: emptyHeader(), default: pageHeader() },
      children,
    }],
  });
}

export async function documentToBlob(type, data) {
  return Packer.toBlob(createDocument(type, data));
}

export async function documentToBuffer(type, data) {
  return Packer.toBuffer(createDocument(type, data));
}

export function makeFilename(type, data) {
  const label = schemas[type]?.label || 'Van_ban';
  const subject = clean(data.subject || data.title || data.applicant_name || label)
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^0-9A-Za-z _-]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60);
  return `${label.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, '_')}_${subject || 'van_ban'}.docx`;
}
