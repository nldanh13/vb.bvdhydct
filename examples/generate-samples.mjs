import fs from 'node:fs/promises';
import path from 'node:path';
import { documentToBuffer } from '../src/docx-builder.js';

const common = {
  parent_agency: 'BỘ Y TẾ',
  agency: 'TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ',
  number: '152', date: '2026-07-15', place: 'Cần Thơ',
  unit_code: 'VP', sign_authority: '', sign_title: 'CHÁNH VĂN PHÒNG', sign_name: 'Nguyễn Văn A',
  copy_recipients: 'Ban Giám hiệu\nCác đơn vị liên quan', save_line: 'VT, VP',
};

const samples = {
  cong_van: { ...common, subject: 'Nhắc lưu ý một số nội dung liên quan công tác văn thư', recipients: 'Các đơn vị thuộc và trực thuộc Trường', body: 'Để bảo đảm thể thức văn bản đúng quy định, đề nghị các đơn vị thực hiện các nội dung sau:\n1. Nghiên cứu kỹ quy định về thể thức văn bản.\n2. Sử dụng đúng mẫu văn bản hành chính.\n- Không dùng lệnh Underline để tạo đường kẻ.\nĐề nghị các đơn vị triển khai thực hiện.' },
  quyet_dinh_ca_biet: { ...common, subject: 'Nâng bậc lương cho viên chức', decision_authority: 'HIỆU TRƯỞNG TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ', legal_bases: 'Luật Viên chức ngày 15 tháng 11 năm 2010\nNghị định số 115/2020/NĐ-CP ngày 25 tháng 9 năm 2020 của Chính phủ', proposal: 'Trưởng phòng Tổ chức cán bộ', articles: 'Nâng bậc lương cho ông Nguyễn Văn B kể từ ngày 01 tháng 7 năm 2026.\nGiao Phòng Tổ chức cán bộ và các đơn vị liên quan tổ chức thực hiện.\nChánh Văn phòng, Trưởng phòng Tổ chức cán bộ và ông Nguyễn Văn B chịu trách nhiệm thi hành Quyết định này' },
  quyet_dinh_ban_hanh: { ...common, subject: 'Quy định quản lý văn bản điện tử', decision_authority: 'HIỆU TRƯỞNG TRƯỜNG ĐẠI HỌC Y DƯỢC CẦN THƠ', legal_bases: 'Nghị định số 30/2020/NĐ-CP ngày 05 tháng 3 năm 2020 của Chính phủ về công tác văn thư', proposal: 'Chánh Văn phòng Trường', articles: 'Ban hành kèm theo Quyết định này Quy định quản lý văn bản điện tử tại Trường Đại học Y Dược Cần Thơ.\nQuyết định này có hiệu lực kể từ ngày ký.\nChánh Văn phòng và các đơn vị liên quan chịu trách nhiệm thi hành Quyết định này' },
  van_ban_kem_qd: { ...common, document_type: 'QUY ĐỊNH', subject: 'Quản lý văn bản điện tử', decision_number: '123/QĐ-ĐHYDCT', decision_date: '2026-07-15', body: 'Chương I\nQUY ĐỊNH CHUNG\nĐiều 1. Phạm vi điều chỉnh\nQuy định này hướng dẫn việc tiếp nhận, xử lý và phát hành văn bản điện tử.\nĐiều 2. Đối tượng áp dụng\nCác đơn vị thuộc và trực thuộc Trường.' },
  van_ban_co_ten_loai: { ...common, document_type: 'THÔNG BÁO', document_abbr: 'TB', subject: 'Về việc nghỉ lễ Quốc khánh năm 2026', body: 'Trường Đại học Y Dược Cần Thơ thông báo thời gian nghỉ lễ Quốc khánh năm 2026 như sau:\n1. Thời gian nghỉ: từ ngày 01 tháng 9 năm 2026 đến hết ngày 02 tháng 9 năm 2026.\n2. Các đơn vị bố trí trực theo quy định.\nĐề nghị các đơn vị triển khai thực hiện.' },
  bien_ban: { ...common, subject: 'Họp giao ban tháng 7 năm 2026', start_time: '08 giờ 00, ngày 15/07/2026', location: 'Phòng họp số 1', attendees: 'Ban Giám hiệu\nLãnh đạo các đơn vị', chair: 'PGS.TS. Nguyễn Văn A', secretary: 'ThS. Trần Thị B', body: '1. Đánh giá kết quả công tác tháng 6 năm 2026.\n2. Triển khai nhiệm vụ trọng tâm tháng 7 năm 2026.\nCác thành viên thống nhất với nội dung kết luận của Chủ tọa.', end_time: '10 giờ 30', end_date: '2026-07-15', secretary_name: 'Trần Thị B', chair_title: 'CHỦ TỌA', chair_name: 'Nguyễn Văn A' },
  giay_moi: { ...common, subject: 'Họp triển khai công tác văn thư', basis: 'Căn cứ Kế hoạch công tác năm 2026 của Trường', invitee: 'Lãnh đạo các đơn vị thuộc và trực thuộc Trường', event: 'Họp triển khai công tác văn thư năm 2026', chair: 'Hiệu trưởng Trường Đại học Y Dược Cần Thơ', event_time: '08 giờ 00, ngày 20 tháng 7 năm 2026', location: 'Hội trường lớn', note: 'Đề nghị đại biểu tham dự đúng thành phần và thời gian.' },
  giay_gioi_thieu: { ...common, recipient: 'Sở Y tế thành phố Cần Thơ', person: 'Nguyễn Văn C', person_title: 'Chuyên viên Văn phòng', destination: 'Sở Y tế thành phố Cần Thơ', purpose: 'Liên hệ công tác và nhận tài liệu', valid_to: '2026-07-31' },
  ban_sao: { ...common, copy_type: 'SAO Y', source_note: '(Trang hoặc phần cuối cùng của văn bản được sao)' },
  don_nghi_phep: {
    application_title: 'ĐƠN XIN NGHỈ PHÉP NĂM',
    recipients: 'Giám đốc Bệnh viện\nTrưởng phòng Tổ chức - Hành chính\nTrưởng Khoa Ngoại Chấn thương chỉnh hình - Thần kinh',
    applicant_name: 'NGUYỄN VĂN A', job_title: 'Điều dưỡng',
    work_unit: 'Khoa Ngoại Chấn thương chỉnh hình - Thần kinh', phone: '0900000000',
    leave_year: '2026', period_mode: 'Từ ngày đến ngày', leave_days: '2',
    leave_from: '2026-07-20', leave_to: '2026-07-21', leave_session: 'Cả ngày',
    reason: 'Nghỉ phép năm', handover_person: 'Trần Thị B', place: 'Cần Thơ', date: '2026-07-15',
    applicant_signature_note: '(Ký và ghi rõ họ tên)',
    commitment_text: 'Tôi xin hứa bàn giao lại công việc và tài liệu mà bản thân phụ trách cho người tiếp nhận. Sau khi kết thúc thời gian nghỉ, tôi sẽ tiếp tục trở lại công tác và chấp hành mọi sự phân công của Trưởng đơn vị/Giám đốc.',
    request_text: 'Rất mong Giám đốc Bệnh viện/Phòng Tổ chức - Hành chính/Trưởng đơn vị giải quyết cho tôi theo nguyện vọng trên.',
    thanks_text: 'Tôi xin chân thành cảm ơn./.',
  },
  phu_luc: { ...common, appendix_number: 'Phụ lục I', title: 'DANH MỤC BIỂU MẪU VĂN BẢN HÀNH CHÍNH', reference_type: 'Quyết định', reference_number: '123/QĐ-ĐHYDCT', reference_date: '2026-07-15', body: '1. Mẫu Công văn\n2. Mẫu Quyết định\n3. Mẫu Thông báo\nDanh mục này được áp dụng thống nhất trong toàn Trường.' },
};

const outDir = new URL('./output/', import.meta.url);
await fs.mkdir(outDir, { recursive: true });
for (const [type, data] of Object.entries(samples)) {
  const buffer = await documentToBuffer(type, data);
  const filePath = path.join(outDir.pathname, `${type}.docx`);
  await fs.writeFile(filePath, buffer);
  console.log(`${type}: ${buffer.length} bytes`);
}
