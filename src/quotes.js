/*
 * Kho danh ngôn & ca dao Việt Nam hiển thị theo ngày trên tờ Lịch Vạn Niên.
 */
(function (global) {
  const QUOTES = [
    { text: "Đừng phấn đấu để thành công mà hãy phấn đấu để mình có ích.", author: "Albert Einstein" },
    { text: "Có công mài sắt, có ngày nên kim.", author: "Tục ngữ Việt Nam" },
    { text: "Uống nước nhớ nguồn, ăn quả nhớ người trồng cây.", author: "Tục ngữ Việt Nam" },
    { text: "Một cây làm chẳng nên non, ba cây chụm lại nên hòn núi cao.", author: "Ca dao Việt Nam" },
    { text: "Đi một ngày đàng, học một sàng khôn.", author: "Tục ngữ Việt Nam" },
    { text: "Lá lành đùm lá rách.", author: "Tục ngữ Việt Nam" },
    { text: "Tiên học lễ, hậu học văn.", author: "Danh ngôn giáo dục" },
    { text: "Thời gian là thứ quý giá nhất mà con người có thể chi tiêu.", author: "Theophrastus" },
    { text: "Hạnh phúc không phải là đích đến, mà là hành trình ta đang đi.", author: "Ben Sweetland" },
    { text: "Sống chậm lại, nghĩ khác đi, yêu thương nhiều hơn.", author: "Khuyết danh" },
    { text: "Muốn đi nhanh thì đi một mình, muốn đi xa hãy đi cùng nhau.", author: "Ngạn ngữ" },
    { text: "Thất bại là mẹ thành công.", author: "Tục ngữ Việt Nam" },
    { text: "Đoàn kết, đoàn kết, đại đoàn kết. Thành công, thành công, đại thành công.", author: "Hồ Chí Minh" },
    { text: "Không có việc gì khó, chỉ sợ lòng không bền.", author: "Hồ Chí Minh" },
    { text: "Tâm bình thế giới bình.", author: "Thiền ngữ" },
    { text: "Gieo thói quen gặt tính cách, gieo tính cách gặt số phận.", author: "Samuel Smiles" },
    { text: "Mỗi ngày mới là một trang giấy trắng để viết nên điều tử tế.", author: "Khuyết danh" },
    { text: "Biết đủ là giàu, biết dừng là an.", author: "Lão Tử" },
    { text: "Lời nói chẳng mất tiền mua, lựa lời mà nói cho vừa lòng nhau.", author: "Ca dao Việt Nam" },
    { text: "Cần cù bù thông minh.", author: "Tục ngữ Việt Nam" },
    { text: "Học, học nữa, học mãi.", author: "V.I. Lenin" },
    { text: "Việc hôm nay chớ để ngày mai.", author: "Tục ngữ Việt Nam" },
    { text: "An cư mới lạc nghiệp.", author: "Tục ngữ Việt Nam" },
    { text: "Đời người chỉ sống một lần, hãy sống sao cho khỏi xót xa ân hận.", author: "N. Ostrovsky" },
    { text: "Sự tử tế là ngôn ngữ mà người điếc có thể nghe và người mù có thể thấy.", author: "Mark Twain" },
    { text: "Kiên nhẫn là chìa khoá của mọi thành tựu.", author: "Khuyết danh" },
    { text: "Trong cái khó ló cái khôn.", author: "Tục ngữ Việt Nam" },
    { text: "Tốt gỗ hơn tốt nước sơn.", author: "Tục ngữ Việt Nam" },
    { text: "Ở hiền gặp lành.", author: "Tục ngữ Việt Nam" },
    { text: "Mỗi buổi sáng thức dậy, ta có thêm một cơ hội để làm tốt hơn hôm qua.", author: "Khuyết danh" },
    { text: "Tri thức là sức mạnh.", author: "Francis Bacon" },
    { text: "Hãy trân trọng từng khoảnh khắc bên gia đình và người thân yêu.", author: "Khuyết danh" },
  ];

  function getQuoteForDate(date) {
    const start = new Date(date.getFullYear(), 0, 0);
    const diff = date - start;
    const dayOfYear = Math.floor(diff / 86400000);
    const idx = ((dayOfYear + date.getFullYear()) % QUOTES.length + QUOTES.length) % QUOTES.length;
    return QUOTES[idx];
  }

  global.QuoteUtil = { QUOTES, getQuoteForDate };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = global.QuoteUtil;
  }
})(typeof window !== "undefined" ? window : globalThis);
