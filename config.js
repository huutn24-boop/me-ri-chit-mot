// =====================================================================
// CẤU HÌNH TRANG WEB GIÁNG SINH
// Bạn chỉ cần sửa nội dung trong file này để cá nhân hóa toàn bộ trang web.
// Để thay ảnh thật: chép ảnh vào thư mục `images/` rồi sửa đường dẫn bên dưới.
// =====================================================================

window.CHRISTMAS_CONFIG = {
  // Nhãn nhỏ & tiêu đề trang chủ
  heroBadge: "Giáng Sinh An Lành • 2026",
  heroTitle: "Merry Christmas",
  heroSubtitle: "Gửi người con gái anh thương nhất",
  heroMessage:
    "Giữa mùa đông se lạnh và hàng nghìn ánh đèn rực rỡ ngoài kia, có em bên cạnh vẫn luôn là món quà ấm áp nhất của anh.",

  // Tên gọi thân mật
  recipientName: "Em yêu",
  senderName: "Anh",

  // Bộ đếm ngược tới Noel (đã tắt)
  showCountdown: false,
  countdownTarget: "2026-12-25T00:00:00+07:00",

  // Đếm ngày yêu nhau (tùy chọn).
  // Điền theo định dạng "YYYY-MM-DD", ví dụ: "2024-02-14".
  // Để trống "" nếu không muốn hiển thị.
  anniversaryDate: "",

  // Nhạc nền (tùy chọn).
  // Nếu muốn dùng bài hát riêng: chép file MP3 vào thư mục `audio/` rồi điền "audio/ten-bai.mp3".
  // Nếu để trống "", trang web sẽ dùng giai điệu hộp nhạc Giáng sinh dịu nhẹ tạo sẵn.
  musicUrl: "",
  musicTitle: "Silent Night — Đêm Thánh Vô Cùng",

  // Nội dung lá thư Giáng sinh (có phong bì đóng dấu sáp vàng)
  letter: {
    sealText: "Noel",
    heading: "Gửi em,",
    dateLabel: "Mùa đông 2026",
    paragraphs: [
      "Cảm ơn em đã đến và biến những ngày rất bình thường của anh trở nên dịu dàng, vui vẻ và đáng nhớ hơn rất nhiều.",
      "Mỗi tấm ảnh treo trên cây thông và cất trong album nhỏ này là một mẩu ký ức anh luôn trân trọng — từ những cái nắm tay thật chặt cho tới ánh mắt em cười dưới đèn vàng.",
      "Chúc em một mùa Giáng sinh thật bình yên, luôn rạng rỡ, mạnh khỏe và gặp thật nhiều điều ngọt ngào. Mong rằng không chỉ Giáng sinh năm nay, mà thật nhiều mùa đông nữa, tụi mình vẫn luôn bên nhau."
    ],
    closing: "Thương em thật nhiều,",
    signature: "Hữu"
  },

  // Danh sách ảnh kỷ niệm hiển thị trên cây thông và trong album Polaroid.
  // - src: đường dẫn ảnh trong thư mục `images/` (hoặc link ảnh trực tiếp)
  // - title: tiêu đề ngắn hiển thị dưới khung ảnh Polaroid
  // - caption: lời nhắn / kỷ niệm khi mở ảnh phóng to
  // - date: thời gian chụp (hiển thị góc ảnh)
  // - tag: phân loại ngắn để lọc trong album (ví dụ: "Kỷ niệm", "Khoảnh khắc", "Noel")
  // - pinnedOnTree: true nếu muốn treo thêm lên cây thông Giáng sinh (đẹp nhất 6–8 ảnh)
  photos: [
    {
      id: "mem-1",
      src: "images/memory-01.jpg",
      title: "Bên cây thông tuyết",
      caption: "Góc gương gỗ có cây thông phủ tuyết và ánh đèn vàng phía sau, chỉ cần tựa sát bên nhau thôi là thấy ấm áp cả mùa đông.",
      date: "Mùa đông • 2026",
      tag: "Noel",
      pinnedOnTree: true
    },
    {
      id: "mem-2",
      src: "images/memory-02.jpg",
      title: "Nụ cười ngại ngùng",
      caption: "Em cứ cười dịu dàng như thế này trước gương, bao nhiêu cái lạnh mùa đông cũng tự nhiên tan biến hết.",
      date: "Mùa đông • 2026",
      tag: "Noel",
      pinnedOnTree: true
    },
    {
      id: "mem-3",
      src: "images/memory-03.jpg",
      title: "Cái ôm thật gần",
      caption: "Giữa khung gương nhỏ và ánh đèn lấp lánh, anh chỉ muốn giữ mãi khoảnh khắc em nép vào tay anh như thế này.",
      date: "Mùa đông • 2026",
      tag: "Khoảnh khắc",
      pinnedOnTree: true
    },
    {
      id: "mem-4",
      src: "images/memory-04.jpg",
      title: "Giữa trời mờ sương",
      caption: "Trời phủ đầy sương mờ nhưng đứng cạnh em, mọi khoảnh khắc đều trở nên rạng rỡ và bình yên đến lạ.",
      date: "Ngày mờ sương",
      tag: "Kỷ niệm",
      pinnedOnTree: true
    },
    {
      id: "mem-5",
      src: "images/memory-05.jpg",
      title: "Cái nháy mắt đáng yêu",
      caption: "Tấm ảnh gần thật gần với cái nháy mắt tinh nghịch của em và cả bàn tay anh đang vụng về vuốt lại mái tóc em.",
      date: "Ngày mờ sương",
      tag: "Khoảnh khắc",
      pinnedOnTree: true
    },
    {
      id: "mem-6",
      src: "images/memory-06.jpg",
      title: "Hờn dỗi kiểu đáng yêu",
      caption: "Những biểu cảm ngộ nghĩnh khi tụi mình đứng cạnh nhau luôn là điều khiến anh mỉm cười mỗi lần xem lại.",
      date: "Ngày mờ sương",
      tag: "Kỷ niệm",
      pinnedOnTree: true
    },
    {
      id: "mem-7",
      src: "images/memory-07.jpg",
      title: "Giữ em trong lòng bàn tay",
      caption: "Một chút nhí nhố giữa màn sương — dù lớn hay bé, anh vẫn luôn muốn nâng niu và giữ em thật kỹ như thế này.",
      date: "Ngày mờ sương",
      tag: "Khoảnh khắc",
      pinnedOnTree: true
    }
  ]
};
