/**
 * themes.js - Chủ đề thưởng cho chế độ Solo 60 giây (6G.6).
 * Từ đúng chủ đề được +2 điểm. Danh sách tự biên soạn (từ điển không có tên tỉnh/thành, nên chủ đề Địa danh gồm vài tên có sẵn và từ địa lý), chỉ gồm từ có trong từ điển của game.
 */
const NOITU_THEMES = (() => {
    const make = (name, list) => ({ name, set: new Set(list) });
    return {
        none: make('Không chủ đề', []),
        animals: make('🐾 Động vật', ['mèo mướp','chó sói','chó mực','gà trống','gà mái','gà con','vịt trời','lợn rừng','bò sữa','trâu bò','ngựa vằn','sư tử','khỉ đột','thỏ rừng','chuột đồng','cá heo','cá voi','cá mập','cá chép','cá rô','tôm hùm','cua biển','ong mật','kiến lửa','chim sẻ','chim én','gấu trúc','cáo già','hươu cao cổ','cá sấu','bướm đêm','chuồn chuồn','châu chấu','dế mèn','sâu bọ','chim khách','diều hâu','đại bàng','cò trắng']),
        fruit: make('🍎 Trái cây & rau', ['cam sành','bưởi đào','chuối tiêu','chuối sứ','xoài cát','dưa hấu','dưa leo','dưa chuột','ổi xá lị','táo tàu','dâu tây','dâu tằm','khế chua','mít tố nữ','thanh long','chôm chôm','nhãn lồng','vải thiều','sầu riêng','măng cụt','đu đủ','bí đỏ','bí đao','cà chua','cà tím','rau muống','rau cải','cải bắp','su hào','cà rốt','khoai tây','khoai lang','hành tây','tỏi tây','rau dền','mướp đắng','đậu xanh','đậu đen','đậu phộng','ngô nếp']),
        food: make('🍜 Ăn uống', ['bánh mì','bánh chưng','bánh tét','bánh cuốn','bánh xèo','bánh bao','bánh đa','bún chả','bún bò','bún riêu','bún ốc','cơm tấm','cơm rang','cơm nếp','xôi gấc','nem rán','nem chua','chả giò','chả cá','thịt kho','thịt nướng','thịt luộc','cá kho','trứng gà','sữa chua','kem que','cà phê','nước cam','sinh tố','bia hơi','rượu cần','đậu phụ']),
        places: make('📍 Địa danh & địa lý', ['hải phòng','vũng tàu','thanh hóa','bình định','thái bình','hải dương','tây bắc','đông bắc','cửu long','bắc cực','nam cực','đông á','đông âu','đông nam','tây nam','trường giang','đồng bằng','cao nguyên','bán đảo','quần đảo','hải đảo','bờ biển','bãi biển','sa mạc','núi lửa','dãy núi','cửa sông','thung lũng','đầm lầy','đồng cỏ','thảo nguyên','xích đạo','bắc bán cầu','nam bán cầu','đại dương','lục địa','đại lục','eo biển','mũi đất','hải cảng','bến cảng','hải đăng','miền ngược','miền xuôi','miền trung','nam bộ','trung bộ','trung du','duyên hải','cố đô','thủ đô'])
    };
})();
