function datePartsInVietnam(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: values.year, month: values.month, day: values.day };
}

const vietnamToday = datePartsInVietnam();
export const todayISO = `${vietnamToday.year}-${vietnamToday.month}-${vietnamToday.day}`;
export const currentYear = Number(vietnamToday.year);


export function leaveApprovalInfo(value) {
  const days = Number(String(value ?? '').replace(',', '.'));
  if (Math.abs(days - 0.5) < 1e-9) {
    return {
      count: 2,
      labels: ['TRƯỞNG ĐƠN VỊ', 'NGƯỜI LÀM ĐƠN'],
      summary: '2 người ký: Trưởng đơn vị - Người làm đơn',
    };
  }
  if (Math.abs(days - 1) < 1e-9) {
    return {
      count: 3,
      labels: ['PHÒNG TCHC', 'TRƯỞNG ĐƠN VỊ', 'NGƯỜI LÀM ĐƠN'],
      summary: '3 người ký: Phòng TCHC - Trưởng đơn vị - Người làm đơn',
    };
  }
  if (Number.isFinite(days) && days >= 2) {
    return {
      count: 4,
      labels: ['GIÁM ĐỐC', 'PHÒNG TCHC', 'Ý KIẾN TRƯỞNG\nĐƠN VỊ', 'NGƯỜI LÀM ĐƠN'],
      summary: '4 người ký: Giám đốc - Phòng TCHC - Trưởng đơn vị - Người làm đơn',
    };
  }
  return {
    count: 0,
    labels: [],
    summary: 'Số ngày không hợp lệ: chỉ dùng 0,5 ngày; 1 ngày; hoặc từ 2 ngày trở lên',
  };
}

export const templateCategories = [
  { id: 'van_ban_hanh_chinh', label: 'Văn bản hành chính', description: 'Công văn, quyết định và văn bản có tên loại.' },
  { id: 'don_tu_nhan_su', label: 'Đơn từ - nhân sự', description: 'Các đơn cá nhân, nghỉ phép và chế độ.' },
  { id: 'bien_ban_giay_to', label: 'Biên bản - giấy tờ', description: 'Biên bản, giấy mời và giấy giới thiệu.' },
  { id: 'ban_sao_phu_luc', label: 'Bản sao - phụ lục', description: 'Chứng thực bản sao và phụ lục văn bản.' },
];

const commonAgencyFields = [
  { key: 'parent_agency', label: 'Cơ quan chủ quản', type: 'text', default: 'BỘ Y TẾ' },
  { key: 'agency', label: 'Cơ quan ban hành', type: 'text', default: 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ' },
  { key: 'number', label: 'Số văn bản', type: 'text', required: true, placeholder: 'Ví dụ: 152' },
  { key: 'date', label: 'Ngày ban hành', type: 'date', required: true, default: todayISO },
  { key: 'place', label: 'Địa danh', type: 'text', default: 'Cần Thơ' },
];

const signFields = [
  { key: 'sign_authority', label: 'Quyền hạn người ký', type: 'text', placeholder: 'Ví dụ: KT. HIỆU TRƯỞNG' },
  { key: 'sign_title', label: 'Chức vụ người ký', type: 'text', placeholder: 'Ví dụ: PHÓ HIỆU TRƯỞNG' },
  { key: 'sign_name', label: 'Họ tên người ký', type: 'text', placeholder: 'Nguyễn Văn A' },
  { key: 'copy_recipients', label: 'Nơi nhận', type: 'textarea', full: true, placeholder: 'Mỗi nơi nhận một dòng\nBan Giám hiệu\nCác đơn vị liên quan' },
  { key: 'save_line', label: 'Dòng lưu', type: 'text', full: true, placeholder: 'VT, tên viết tắt đơn vị, hồ sơ' },
];

export const schemas = {
  cong_van: {
    label: 'Công văn',
    category: 'van_ban_hanh_chinh',
    help: 'Văn bản không có tên loại. Web tự trình bày trích yếu “V/v”, Kính gửi, nội dung, nơi nhận và chữ ký.',
    groups: [
      { title: 'Thông tin đầu văn bản', fields: [...commonAgencyFields, { key: 'unit_code', label: 'Mã đơn vị soạn thảo', type: 'text', required: true, default: 'ABCD', help: 'Dùng trong ký hiệu ĐHYDCT-ABCD.' }] },
      { title: 'Kính gửi và nội dung', fields: [
        { key: 'subject', label: 'Trích yếu nội dung', type: 'text', required: true, full: true, placeholder: 'Nhắc lưu ý một số nội dung liên quan công tác văn thư' },
        { key: 'recipients', label: 'Kính gửi', type: 'textarea', required: true, full: true, placeholder: 'Mỗi cơ quan, đơn vị hoặc cá nhân một dòng', help: 'Một nơi được trình bày cùng dòng. Từ hai nơi trở lên tự xuống dòng và đặt dấu câu.' },
        { key: 'body', label: 'Nội dung văn bản', type: 'textarea', required: true, full: true, className: 'body-editor', placeholder: 'Mỗi đoạn nhập trên một dòng.\n1. Dòng bắt đầu bằng số sẽ thành mục.\n- Dòng bắt đầu bằng dấu gạch sẽ thành liệt kê.\nHỗ trợ **chữ đậm** và *chữ nghiêng*.' },
      ] },
      { title: 'Nơi nhận và người ký', fields: signFields },
    ],
  },
  quyet_dinh_ca_biet: {
    label: 'Quyết định cá biệt',
    category: 'van_ban_hanh_chinh',
    help: 'Quyết định quy định trực tiếp. Căn cứ và các Điều được định dạng, đánh số tự động.',
    groups: [
      { title: 'Thông tin đầu văn bản', fields: [...commonAgencyFields, { key: 'unit_code', label: 'Mã đơn vị soạn thảo', type: 'text', default: 'ABCD' }] },
      { title: 'Nội dung quyết định', fields: [
        { key: 'subject', label: 'Về việc', type: 'text', required: true, full: true },
        { key: 'decision_authority', label: 'Chủ thể ban hành', type: 'text', full: true, default: 'HIỆU TRƯỞNG TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ' },
        { key: 'legal_bases', label: 'Căn cứ pháp lý', type: 'textarea', full: true, placeholder: 'Mỗi căn cứ một dòng. Không bắt buộc nhập chữ “Căn cứ”.' },
        { key: 'proposal', label: 'Xét đề nghị của', type: 'text', full: true },
        { key: 'articles', label: 'Các Điều', type: 'textarea', required: true, full: true, className: 'body-editor', placeholder: 'Mỗi Điều một dòng, không cần nhập “Điều 1.”\nNội dung Điều thứ nhất\nNội dung Điều thứ hai\nTrách nhiệm thi hành' },
      ] },
      { title: 'Nơi nhận và người ký', fields: signFields },
    ],
  },
  quyet_dinh_ban_hanh: {
    label: 'Quyết định ban hành hoặc phê duyệt',
    category: 'van_ban_hanh_chinh',
    help: 'Quyết định dùng để ban hành hoặc phê duyệt một văn bản khác kèm theo.',
    groups: [
      { title: 'Thông tin đầu văn bản', fields: [...commonAgencyFields, { key: 'unit_code', label: 'Mã đơn vị soạn thảo', type: 'text', default: 'ABCD' }] },
      { title: 'Nội dung quyết định', fields: [
        { key: 'subject', label: 'Ban hành hoặc phê duyệt', type: 'text', required: true, full: true },
        { key: 'decision_authority', label: 'Chủ thể ban hành', type: 'text', full: true, default: 'HIỆU TRƯỞNG TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ' },
        { key: 'legal_bases', label: 'Căn cứ pháp lý', type: 'textarea', full: true },
        { key: 'proposal', label: 'Xét đề nghị của', type: 'text', full: true },
        { key: 'articles', label: 'Các Điều', type: 'textarea', required: true, full: true, className: 'body-editor', placeholder: 'Mỗi Điều một dòng.\nBan hành kèm theo Quyết định này...\n...\nTrách nhiệm thi hành' },
      ] },
      { title: 'Nơi nhận và người ký', fields: signFields },
    ],
  },
  van_ban_kem_qd: {
    label: 'Văn bản kèm theo quyết định',
    category: 'van_ban_hanh_chinh',
    help: 'Quy chế, quy định, kế hoạch hoặc văn bản độc lập được ban hành, phê duyệt kèm theo Quyết định.',
    groups: [
      { title: 'Thông tin văn bản kèm theo', fields: [
        { key: 'parent_agency', label: 'Cơ quan chủ quản', type: 'text', default: 'BỘ Y TẾ' },
        { key: 'agency', label: 'Cơ quan ban hành', type: 'text', default: 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ' },
        { key: 'date', label: 'Ngày lập', type: 'date', required: true, default: todayISO },
        { key: 'document_type', label: 'Tên loại văn bản', type: 'text', required: true, placeholder: 'QUY CHẾ, QUY ĐỊNH, KẾ HOẠCH...' },
        { key: 'subject', label: 'Trích yếu', type: 'text', required: true, full: true },
        { key: 'decision_number', label: 'Số Quyết định kèm theo', type: 'text', required: true },
        { key: 'decision_date', label: 'Ngày Quyết định', type: 'date', required: true, default: todayISO },
      ] },
      { title: 'Nội dung', fields: [
        { key: 'body', label: 'Nội dung văn bản', type: 'textarea', required: true, full: true, className: 'body-editor' },
      ] },
      { title: 'Người ký', fields: signFields.slice(0, 3) },
    ],
  },
  van_ban_co_ten_loai: {
    label: 'Văn bản có tên loại',
    category: 'van_ban_hanh_chinh',
    help: 'Dùng cho Thông báo, Kế hoạch, Chương trình, Báo cáo và các văn bản có tên loại.',
    groups: [
      { title: 'Thông tin đầu văn bản', fields: [...commonAgencyFields,
        { key: 'document_type', label: 'Tên loại văn bản', type: 'text', required: true, placeholder: 'THÔNG BÁO' },
        { key: 'document_abbr', label: 'Chữ viết tắt tên loại', type: 'text', required: true, placeholder: 'TB' },
        { key: 'unit_code', label: 'Mã đơn vị soạn thảo', type: 'text', default: 'ABCD' },
      ] },
      { title: 'Nội dung', fields: [
        { key: 'subject', label: 'Trích yếu nội dung', type: 'text', required: true, full: true },
        { key: 'body', label: 'Nội dung văn bản', type: 'textarea', required: true, full: true, className: 'body-editor' },
      ] },
      { title: 'Nơi nhận và người ký', fields: signFields },
    ],
  },
  bien_ban: {
    label: 'Biên bản họp',
    category: 'bien_ban_giay_to',
    help: 'Biên bản gồm thông tin cuộc họp, nội dung, thời điểm kết thúc và hai khối ký Thư ký, Chủ tọa.',
    groups: [
      { title: 'Thông tin đầu văn bản', fields: commonAgencyFields },
      { title: 'Thông tin cuộc họp', fields: [
        { key: 'subject', label: 'Tên hoặc nội dung cuộc họp', type: 'text', required: true, full: true },
        { key: 'start_time', label: 'Thời gian bắt đầu', type: 'text', required: true, placeholder: '08 giờ 00, ngày 15/07/2026' },
        { key: 'location', label: 'Địa điểm', type: 'text', required: true },
        { key: 'attendees', label: 'Thành phần tham dự', type: 'textarea', full: true },
        { key: 'chair', label: 'Chủ tọa', type: 'text' },
        { key: 'secretary', label: 'Thư ký buổi họp', type: 'text' },
        { key: 'body', label: 'Nội dung biên bản', type: 'textarea', required: true, full: true, className: 'body-editor' },
        { key: 'end_time', label: 'Giờ kết thúc', type: 'text', placeholder: '10 giờ 30' },
        { key: 'end_date', label: 'Ngày kết thúc', type: 'date', default: todayISO },
      ] },
      { title: 'Chữ ký và nơi nhận', fields: [
        { key: 'secretary_name', label: 'Họ tên thư ký', type: 'text' },
        { key: 'chair_title', label: 'Chức vụ chủ tọa', type: 'text' },
        { key: 'chair_name', label: 'Họ tên chủ tọa', type: 'text' },
        { key: 'copy_recipients', label: 'Nơi nhận', type: 'textarea', full: true },
        { key: 'save_line', label: 'Dòng lưu', type: 'text', full: true, default: 'VT, hồ sơ' },
      ] },
    ],
  },
  giay_moi: {
    label: 'Giấy mời',
    category: 'bien_ban_giay_to',
    help: 'Giấy mời với người được mời, nội dung, chủ trì, thời gian, địa điểm và lưu ý.',
    groups: [
      { title: 'Thông tin đầu văn bản', fields: [...commonAgencyFields, { key: 'unit_code', label: 'Mã đơn vị soạn thảo', type: 'text', default: 'ABCD' }] },
      { title: 'Nội dung giấy mời', fields: [
        { key: 'subject', label: 'Trích yếu cuộc họp', type: 'text', required: true, full: true },
        { key: 'basis', label: 'Căn cứ nếu có', type: 'textarea', full: true },
        { key: 'invitee', label: 'Cơ quan hoặc người được mời', type: 'textarea', required: true, full: true },
        { key: 'event', label: 'Đến dự', type: 'text', required: true, full: true },
        { key: 'chair', label: 'Chủ trì', type: 'text' },
        { key: 'event_time', label: 'Thời gian', type: 'text', required: true },
        { key: 'location', label: 'Địa điểm', type: 'text', required: true },
        { key: 'note', label: 'Lưu ý thêm', type: 'textarea', full: true },
      ] },
      { title: 'Nơi nhận và người ký', fields: signFields },
    ],
  },
  giay_gioi_thieu: {
    label: 'Giấy giới thiệu',
    category: 'bien_ban_giay_to',
    help: 'Giấy giới thiệu gồm nơi nhận, người được giới thiệu, nơi đến, nội dung làm việc và thời hạn hiệu lực.',
    groups: [
      { title: 'Thông tin đầu văn bản', fields: commonAgencyFields },
      { title: 'Nội dung giới thiệu', fields: [
        { key: 'recipient', label: 'Kính gửi', type: 'text', required: true, full: true },
        { key: 'person', label: 'Họ tên người được giới thiệu', type: 'text', required: true },
        { key: 'person_title', label: 'Chức vụ, đơn vị', type: 'text', required: true },
        { key: 'destination', label: 'Được cử đến', type: 'text', required: true, full: true },
        { key: 'purpose', label: 'Về việc', type: 'textarea', required: true, full: true },
        { key: 'valid_to', label: 'Có giá trị đến hết ngày', type: 'date', required: true, default: todayISO },
      ] },
      { title: 'Nơi nhận và người ký', fields: signFields },
    ],
  },
  ban_sao: {
    label: 'Bản sao văn bản',
    category: 'ban_sao_phu_luc',
    help: 'Tạo phần chứng thực bản sao. Vùng văn bản nguồn được để trống để chèn hoặc dán nội dung trong Word.',
    groups: [
      { title: 'Thông tin bản sao', fields: [
        { key: 'agency', label: 'Cơ quan chứng thực', type: 'text', default: 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ', full: true },
        { key: 'number', label: 'Số bản sao', type: 'text', required: true },
        { key: 'copy_type', label: 'Hình thức sao', type: 'select', required: true, default: 'SAO Y', options: ['SAO Y', 'SAO LỤC', 'TRÍCH SAO'] },
        { key: 'date', label: 'Ngày chứng thực', type: 'date', required: true, default: todayISO },
        { key: 'place', label: 'Địa danh', type: 'text', default: 'Cần Thơ' },
        { key: 'source_note', label: 'Ghi chú vùng văn bản nguồn', type: 'text', full: true, default: '(Trang hoặc phần cuối cùng của văn bản được sao)' },
      ] },
      { title: 'Nơi nhận và người ký', fields: signFields },
    ],
  },
  don_nghi_phep: {
    label: 'Đơn xin nghỉ phép hoặc hưởng chế độ',
    shortLabel: 'Đơn xin nghỉ',
    category: 'don_tu_nhan_su',
    builder: 'personal_leave_application',
    preview: 'personal_leave_application',
    help: 'Dùng cho đơn xin nghỉ phép năm hoặc nghỉ hưởng chế độ bảo hiểm xã hội. Khối ký được chọn tự động theo số ngày nghỉ: 0,5 ngày có 2 người ký; 1 ngày có 3 người ký; từ 2 ngày trở lên có 4 người ký.',
    groups: [
      { title: 'Loại đơn và nơi nhận', fields: [
        { key: 'application_title', label: 'Loại đơn', type: 'select', required: true, full: true, default: 'ĐƠN XIN NGHỈ PHÉP NĂM', options: [
          'ĐƠN XIN NGHỈ PHÉP NĂM',
          'ĐƠN XIN NGHỈ HƯỞNG CHẾ ĐỘ BẢO HIỂM XÃ HỘI',
        ] },
        { key: 'recipients', label: 'Kính gửi', type: 'textarea', required: true, full: true, default: 'Giám đốc Bệnh viện\nTrưởng phòng Tổ chức - Hành chính\nTrưởng Khoa Ngoại Chấn thương chỉnh hình - Thần kinh', help: 'Mỗi nơi nhận một dòng. Web tự thêm gạch đầu dòng và dấu câu.' },
      ] },
      { title: 'Thông tin người làm đơn', fields: [
        { key: 'applicant_name', label: 'Họ và tên', type: 'text', required: true, full: true, placeholder: 'Nguyễn Văn A' },
        { key: 'job_title', label: 'Chức vụ hoặc chức danh', type: 'text', required: true, default: 'Điều dưỡng' },
        { key: 'work_unit', label: 'Đơn vị công tác', type: 'text', required: true, default: 'Khoa Ngoại Chấn thương chỉnh hình - Thần kinh', full: true },
        { key: 'phone', label: 'Điện thoại liên hệ khi cần', type: 'tel', required: true, placeholder: '09xxxxxxxx' },
      ] },
      { title: 'Thời gian nghỉ', fields: [
        { key: 'leave_year', label: 'Năm phép', type: 'number', default: currentYear, min: 2020, max: 2100, showWhen: { key: 'application_title', equals: 'ĐƠN XIN NGHỈ PHÉP NĂM' } },
        { key: 'period_mode', label: 'Cách ghi thời gian', type: 'select', required: true, default: 'Một ngày hoặc nửa ngày', options: ['Một ngày hoặc nửa ngày', 'Từ ngày đến ngày'] },
        { key: 'leave_days', label: 'Số ngày nghỉ', type: 'number', required: true, default: '1', step: '0.5', min: '0.5' },
        { key: 'leave_from', label: 'Ngày bắt đầu', type: 'date', required: true, default: todayISO },
        { key: 'leave_to', label: 'Ngày kết thúc', type: 'date', required: true, default: todayISO, showWhen: { key: 'period_mode', equals: 'Từ ngày đến ngày' } },
        { key: 'leave_session', label: 'Buổi nghỉ', type: 'select', default: 'Cả ngày', options: ['Cả ngày', 'Buổi sáng', 'Buổi chiều', 'Nửa ngày'], showWhen: { key: 'period_mode', equals: 'Một ngày hoặc nửa ngày' } },
      ] },
      { title: 'Lý do và bàn giao', fields: [
        { key: 'reason', label: 'Lý do nghỉ', type: 'textarea', required: true, full: true, default: 'Nghỉ phép năm' },
        { key: 'handover_person', label: 'Người tiếp nhận bàn giao nếu có', type: 'text', full: true, placeholder: 'Họ tên người nhận bàn giao' },
      ] },
      { title: 'Ngày làm đơn và khối phê duyệt', fields: [
        { key: 'place', label: 'Địa danh', type: 'text', default: 'Cần Thơ' },
        { key: 'date', label: 'Ngày làm đơn', type: 'date', required: true, default: todayISO },
        { key: 'approval_summary', label: 'Thành phần ký duyệt (tự động)', type: 'text', full: true, readonly: true, default: leaveApprovalInfo(1).summary, help: 'Web tự xác định theo số ngày nghỉ; người dùng không cần chọn thủ công.' },
        { key: 'applicant_signature_note', label: 'Ghi chú dưới người làm đơn', type: 'text', default: '(Ký và ghi rõ họ tên)', full: true },
      ] },
      { title: 'Nội dung cố định - chỉ chỉnh khi cần', collapsible: true, fields: [
        { key: 'commitment_text', label: 'Cam kết bàn giao và trở lại công tác', type: 'textarea', full: true, default: 'Tôi xin hứa bàn giao lại công việc và tài liệu mà bản thân phụ trách cho người tiếp nhận. Sau khi kết thúc thời gian nghỉ, tôi sẽ tiếp tục trở lại công tác và chấp hành mọi sự phân công của Trưởng đơn vị/Giám đốc.' },
        { key: 'request_text', label: 'Nội dung đề nghị giải quyết', type: 'textarea', full: true, default: 'Rất mong Giám đốc Bệnh viện/Phòng Tổ chức - Hành chính/Trưởng đơn vị giải quyết cho tôi theo nguyện vọng trên.' },
        { key: 'thanks_text', label: 'Lời cảm ơn', type: 'text', full: true, default: 'Tôi xin chân thành cảm ơn./.' },
      ] },
    ],
  },
  phu_luc: {
    label: 'Phụ lục văn bản',
    category: 'ban_sao_phu_luc',
    help: 'Tạo phụ lục độc lập với tiêu đề, thông tin văn bản kèm theo và nội dung phụ lục.',
    groups: [
      { title: 'Thông tin phụ lục', fields: [
        { key: 'date', label: 'Ngày lập', type: 'date', required: true, default: todayISO },
        { key: 'agency', label: 'Cơ quan ban hành', type: 'text', default: 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ', full: true },
        { key: 'appendix_number', label: 'Số hoặc thứ tự phụ lục', type: 'text', required: true, default: 'Phụ lục I' },
        { key: 'title', label: 'Tiêu đề phụ lục', type: 'text', required: true, full: true },
        { key: 'reference_type', label: 'Loại văn bản kèm theo', type: 'text', default: 'Văn bản' },
        { key: 'reference_number', label: 'Số văn bản kèm theo', type: 'text', required: true },
        { key: 'reference_date', label: 'Ngày văn bản kèm theo', type: 'date', required: true, default: todayISO },
      ] },
      { title: 'Nội dung', fields: [
        { key: 'body', label: 'Nội dung phụ lục', type: 'textarea', required: true, full: true, className: 'body-editor' },
      ] },
    ],
  },
};

export function defaultData(type) {
  const data = {};
  for (const group of schemas[type].groups) {
    for (const field of group.fields) data[field.key] = field.default ?? '';
  }
  return data;
}

export function validateData(type, data) {
  const issues = [];
  const schema = schemas[type];
  for (const group of schema.groups) {
    for (const field of group.fields) {
      const visible = !field.showWhen || String(data[field.showWhen.key] ?? '') === String(field.showWhen.equals ?? '');
      if (visible && field.required && !String(data[field.key] ?? '').trim()) {
        issues.push({ level: 'error', field: field.key, message: `Chưa nhập ${field.label.toLowerCase()}.` });
      }
    }
  }
  if (String(data.subject ?? '').length > 160) {
    issues.push({ level: 'warning', field: 'subject', message: 'Trích yếu khá dài, có thể làm phần đầu văn bản xuống nhiều dòng.' });
  }
  if (String(data.body ?? '').includes('\t')) {
    issues.push({ level: 'warning', field: 'body', message: 'Nội dung có ký tự Tab; khi xuất sẽ được chuẩn hóa để tránh lệch định dạng.' });
  }
  if (!String(data.sign_name ?? '').trim() && !['phu_luc', 'bien_ban', 'van_ban_kem_qd', 'don_nghi_phep'].includes(type)) {
    issues.push({ level: 'warning', field: 'sign_name', message: 'Chưa nhập họ tên người ký; file vẫn được tạo với vùng ký trống.' });
  }
  if (type === 'don_nghi_phep') {
    const days = Number(String(data.leave_days ?? '').replace(',', '.'));
    if (!Number.isFinite(days) || days <= 0) {
      issues.push({ level: 'error', field: 'leave_days', message: 'Số ngày nghỉ phải lớn hơn 0.' });
    } else if (!(Math.abs(days - 0.5) < 1e-9 || Math.abs(days - 1) < 1e-9 || days >= 2)) {
      issues.push({ level: 'error', field: 'leave_days', message: 'Chỉ áp dụng 3 mốc: 0,5 ngày; 1 ngày; hoặc từ 2 ngày trở lên.' });
    }
    if (data.period_mode === 'Từ ngày đến ngày' && data.leave_from && data.leave_to && data.leave_to < data.leave_from) {
      issues.push({ level: 'error', field: 'leave_to', message: 'Ngày kết thúc không được trước ngày bắt đầu.' });
    }
    const phone = String(data.phone ?? '').replace(/\s/g, '');
    if (phone && !/^[+0-9().-]{8,20}$/.test(phone)) issues.push({ level: 'warning', field: 'phone', message: 'Số điện thoại có ký tự không thông dụng; vui lòng kiểm tra lại.' });
  }
  return issues;
}
