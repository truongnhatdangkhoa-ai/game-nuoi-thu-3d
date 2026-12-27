# Game nuôi thú 3D

Game nuôi thú cưng 3D chơi ngay trên trình duyệt, trên máy tính lẫn điện thoại.

## Chơi

Mở `dist/index.html` bằng trình duyệt. File này chứa sẵn mọi thứ (hình, chữ, âm thanh), không cần mạng.

Có gì trong game:

- **8 loài thú**: Tinh Linh Hồ, Hỏa Long Con, Lá Xanh, Rồng Thần, Gấu Trúc, Thiên Điểu, Thỏ Bông, Kim Long. Mỗi con có 3 cấp tiến hóa.
- **Chăm sóc**: cho ăn, chơi, tắm, huấn luyện, ngủ. Chạm vào bé để vuốt ve.
- **Chỉ số**: no, vui, sạch, năng lượng giảm dần theo thời gian thật, kể cả khi đóng game (không tụt dưới mức an toàn).
- **Bản đồ rộng**: chạm mặt đất (hoặc phím mũi tên, W A S D) để bé đi dạo; nút ngôi nhà gọi bé về.
- **Góc nhìn tự do**: kéo ngang để xoay 360 độ (hoặc phím Q / E, nút ⟲ ⟳), kéo lên xuống để nghiêng từ sát mặt đất tới nhìn thẳng từ trên xuống (hoặc phím R / F). Lăn chuột, chụm hai ngón tay, phím + / - hoặc nút + − để lại gần hay ra xa bé. Nút ngọn núi (phím M) bay lên xem toàn cảnh cả bản đồ, bấm lại để về như cũ. Phím mũi tên luôn đi theo hướng đang nhìn.
- **Bản đồ nhỏ** (góc dưới trái, trên điện thoại ở góc phải): mũi tên đỏ là bé và chỉ hướng bé đang quay mặt, vệt trắng là hướng đang nhìn. Chạm vào bản đồ để bé đi tới đó (chạm ô ruộng hay mặt ao thì bé đi thu hoạch hoặc câu cá). Kiểm tra offline: `xvfb-run -a node tools/map-check.mjs`.
- **Trang trại** (phía đông): 6 ô đất ngay trên bản đồ, trồng cà rốt, dâu, bí ngô. Chạm ô đất, bé chạy tới thu hoạch khi cây chín hoặc mở chỗ gieo hạt.
- **Trang trại trên bản đồ**: nút Trang trại đưa bé ra ruộng, tới ô cần làm nhất. Chạm ô đất ngay trên bản đồ: ô chín thì hái, ô trống thì hiện bảng chọn hạt để gieo, ô khóa thì hiện giá để mở. Trên mỗi ô có nhãn nổi ghi cây gì, còn bao lâu nữa chín. Danh sách đầy đủ vẫn mở được bằng nút "Xem cả trang trại". Kiểm tra offline: `xvfb-run -a node tools/farm-check.mjs`.
- **Khu vui chơi** (phía nam, bản đồ đã mở rộng gần gấp đôi): đi theo đường đất qua cổng bong bóng. Có ngựa gỗ xoay, đu quay và bạt nhún. Chạm vào trò chơi (trên màn hình hay trên bản đồ nhỏ), bé chạy tới, nhảy lên chơi rồi nhảy xuống: tốn năng lượng, bé vui hơn và có kinh nghiệm. Nhiệm vụ mới: chơi 2 trò ở khu vui chơi. Nút "Đưa bé tới khu vui chơi" ở mục Hoạt động. Kiểm tra offline: `xvfb-run -a node tools/park-check.mjs`.
- **Tàu lượn siêu tốc, cầu trượt nước và hồ bơi** (xa hơn về phía nam, theo đường đất ra khỏi khu vui chơi): tàu lượn dài với dốc lên cao, 2 vòng nhào lộn, 1 vòng xoắn ốc, 2 đoạn lộn người và 2 đường xoáy; cầu trượt nước từ tháp cao, xoáy nhiều vòng rồi lao xuống hồ; tháp trượt có cầu thang xoắn với lan can và cổng vào, bé leo từng bậc; ở hồ bơi bé bơi tự do (chạm vào mặt nước hoặc dùng phím mũi tên, chạm ra ngoài hồ để bé lên bờ). Bé cũng xuống bơi được ở hồ câu cá (trừ trên bến gỗ) và ngoài biển quanh bãi cát mọi đảo, ra xa khoảng 8–10 m thì dừng (`SEA_U` trong `src/island.js`; `swimAt()` cho biết chỗ nào là bơi). Trượt nước và bơi làm bé sạch hơn. Đường ray và đường trượt vẽ bằng `src/track.js` (rùa vẽ đường) và `src/layouts.js`. Kiểm tra offline: `xvfb-run -a node tools/south-ride-check.mjs`, `tools/south-check.mjs`, `tools/layout-check.mjs`.
- **Tàu hỏa chạy quanh các đảo**: đường ray khổ rộng 1,9 m, dài khoảng 1,1 km, nằm trên mặt đất, nối Đảo Nhà, Đảo Nông Trại, Đảo Tuyết, Đảo Vui Chơi và Đảo Câu Cá (5 ga); mỗi đảo có một ga dưới đất (sân ga phía biển, cầu thang có bậc và tay vịn ở cuối sân ga, mái che, ghế, biển "Ga tàu"). Bé tự đi lên cầu thang được, chân bước từng bậc, đi lại trên sân ga, không đi xuyên qua thành sân ga hay cầu thang; thú cưng đi theo lên bằng cầu thang. Sàn sân ga và cầu thang là sàn đứng được (`STANDS` trong `src/island.js`), thành xung quanh là vật cản. Qua biển, đường ray đi trên cầu cao hơn 5 m trên mặt nước, có trụ cách nhau 10 m, để ca nô chạy được bên dưới; chỗ đường ray cắt đường xe có tấm nhựa đường và biển báo. Có hai chuyến tàu (tàu đỏ và tàu xanh, cùng mô hình Meshy, tàu xanh được đổi màu bằng code) chạy lần lượt trên cùng đường ray, cách nhau khoảng nửa vòng; tàu sau luôn giữ cách tàu trước ít nhất 12 m và chờ ở ga nếu tàu trước còn ở gần phía trước. Mỗi tàu chia thành đầu máy và hai toa, mỗi phần đi theo đường cong riêng, nhả khói từ ống khói, bánh quay theo quãng đường, dừng mỗi ga vài giây và dừng chờ khi có người hay xe trên đường ray phía trước. Bấm "Đi tàu" ở biển ga (hoặc "Chờ tàu" khi đã đứng trên sân ga): bé đi lên sân ga, chờ rồi lên chuyến tàu tới trước, chạm vào toa để chọn chỗ ngồi (4 chỗ trong 2 toa, quay mặt về trước hoặc sau). Trên tàu bấm "Đổi chỗ ngồi", tới ga thì bấm "Xuống …". Mã trong `src/train.js`. Kiểm tra offline: `node --test tests/train.test.mjs`, `xvfb-run -a node tools/train-view.mjs`.
- **Ném tuyết với các bạn ở Đảo Tuyết**: 30 bạn nhỏ mặc áo ấm sống trên Đảo Tuyết. Phần lớn đi dạo, đứng nói chuyện và chia cặp ném tuyết với nhau; 7 bạn đi cáp treo lên đỉnh rồi trượt ván xuống đường trượt, nhảy qua dốc, lặp đi lặp lại. Khi bé ở trên đảo, nút "Ném tuyết" (hoặc phím cách) ném một quả tuyết vào bạn gần nhất phía trước; chạm vào một bạn để ném đúng bạn đó. Bạn bị ném trúng sẽ ném lại bé vài quả, và thỉnh thoảng có bạn ném tuyết đùa khi bé đi ngang qua. Các bạn không ngồi vào ghế cáp treo của bé. Mã trong `src/snowkids.js`. Kiểm tra offline: `node --test tests/snowkids.test.mjs`, `xvfb-run -a node tools/snowkids-view.mjs`.
- **Màn trượt tuyết riêng** (cổng xanh "MÀN TRƯỢT TUYẾT" cạnh quảng trường Đảo Tuyết): bấm "Màn trượt tuyết" để sang một cảnh riêng, không vẽ bản đồ các đảo nên không nặng thêm. Đường trượt dài 1,5 km (về đích ở 1,4 km), đổ dốc hơn 200 m, có khúc cua nghiêng, 23 cổng cờ, 125 ngôi sao, 5 dốc nhảy, một đoạn mô tuyết, đá và người tuyết để né; bé trượt ván, thú cưng ngồi xe trượt theo sau. Cần điều khiển hoặc phím mũi tên: trái/phải để rẽ, đẩy lên để cúi người lao nhanh, kéo xuống để phanh; nút "Nhảy" (phím cách) để bật lên, trên không rẽ trái/phải để xoay người. Điểm: qua cổng 100 (liên tiếp được thêm điểm), sao 10, bay lâu được điểm, xoay tròn một vòng tiếp đất thẳng 300 (tiếp đất lệch là ngã), về đích nhanh được thưởng thời gian; huy chương đồng 3.500, bạc 6.500, vàng 9.000. Về đích được vàng theo điểm (3–60) và lưu kỷ lục. Bấm "Trượt lại" hoặc "Về đảo tuyết" (phím Esc để thoát). Đường trượt và cách tính điểm trong `src/skicourse.js`, cảnh và bảng điểm trong `src/skimode.js`. Kiểm tra offline: `node --test tests/ski.test.mjs`, `xvfb-run -a node tools/ski-view.mjs`.
- **Ngựa bập bênh** (góc chơi phía tây nam quảng trường đảo nhà, gần chòi nghỉ): con lớn cho nhân vật, con nhỏ cho thú cưng. Tới gần, bấm "Cưỡi ngựa bập bênh": bé ngồi lên, hai tay nắm cổ ngựa và ngựa bập bênh tới lui; thú cưng ngồi con bên cạnh. Các bạn AI cũng tới cưỡi khi ngựa trống. Mã trong `src/horse.js`. Kiểm tra offline: `xvfb-run -a node tools/horse-view.mjs`.
- **Xe mui trần màu đỏ** (đỗ phía đông quảng trường đảo nhà, cạnh đường đi): tới cửa bên ghế lái, bấm "Lái xe": bé ngồi ghế lái, hai tay cầm vô lăng ở vị trí 10 giờ 10 và vô lăng quay theo bánh trước; thú cưng ngồi ghế bên cạnh. Lái bằng cần điều khiển hoặc phím mũi tên như khi đi bộ (hướng theo góc máy quay, kéo ngược để lùi). Bốn bánh là bốn khối riêng trong file mẫu Meshy, mỗi bánh được làm tròn đều, quay quanh trục theo quãng đường đi, hai bánh trước bẻ lái; khói bụi bay ra sau hai bánh sau khi chạy, nhiều hơn khi tăng tốc. Xe chạy trên đất khô của mọi đảo và qua các cầu rộng 7 m; đụng cây, nhà, đài phun nước thì dừng, còn cỏ và bụi nhỏ thì chạy qua. Bấm "Xuống" để xuống xe; xe đỗ lại chỗ vừa dừng. Mã trong `src/car.js`, file `assets/models/car.glb` (thân + 4 bánh, nén meshopt). Kiểm tra offline: `xvfb-run -a node tools/car-view.mjs`.
- **Đường xe và cầu rộng**: các đảo rộng hơn trước, mỗi đảo có một đường vòng hai làn (rộng 4,6 m, vạch giữa màu vàng) nối với đường qua ba cây cầu rộng 7 m có dốc lên xuống ở hai đầu. Mã trong `src/roads.js`. Kiểm tra offline: `node --test tests/roads.test.mjs`, `xvfb-run -a node tools/map-view.mjs`.
- **Xe của các bạn AI**: 6 chiếc xe mui trần nhiều màu (mỗi đảo có xe chạy trên đường vòng; máy yếu thì 3 chiếc), mỗi chiếc có một bạn nhỏ ngồi lái, tay trên vô lăng, chạy làn phải quanh đường vòng các đảo, bánh quay; gặp bé, thú cưng, xe khác, các bạn nhỏ hay tàu hỏa phía trước thì chậm lại và dừng chờ. Mã trong `src/aicars.js` (lái xe) và `src/crowd.js` (người lái).
- **Ca nô** (ở bến gỗ phía đông nam đảo nhà): bấm "Lái ca nô", bé ngồi ghế lái, tay trên vô lăng, thú cưng ngồi bên cạnh. Ca nô chạy trên biển, bọt nước bắn ở mũi và vệt sóng trắng loang ra phía sau, chạy được dưới cầu của tàu hỏa, đi vòng tránh trụ cầu. Gần bờ thì bấm "Xuống" để lên bãi cát, ở xa thì bấm "Về bến". Mã trong `src/boat.js`, file `assets/models/boat.glb`. Kiểm tra offline: `xvfb-run -a node tools/boat-view.mjs`.
- **Cá trong hồ câu và ngoài biển**: 6 mẫu cá Meshy (2 loại cá chép vàng, 2 loại cá vàng đuôi quạt, cá vàng mắt ngước, cá ngừ), mỗi mẫu được rút còn khoảng 2.500 tam giác và ảnh màu 256 px (cả 6 con khoảng 0,5 MB, file trong `assets/fish/`). Cá trong hồ câu ở Đảo Câu Cá là các mẫu này; ngoài biển có 20 đàn cá bơi vòng ở vùng nước nông quanh các đảo và một đàn dưới mỗi bến tàu, đuôi vẫy khi bơi, thỉnh thoảng một con nhảy lên khỏi mặt nước có bọt bắn. Chỉ vẽ cá ở gần. Mã trong `src/fish3d.js`.
- **Bến tàu và tàu**: thêm 7 bến gỗ (1 ở Đảo Nhà, Đảo Câu Cá, Đảo Nông Trại; 2 ở Đảo Vui Chơi và Đảo Tuyết), mỗi bến có đầu bến chữ T, cột buộc thuyền, đèn, thùng hàng, phao cứu sinh và 2 chiếc thuyền đậu (thuyền buồm, thuyền đánh cá, ca nô) nhấp nhô theo sóng. Bé đi ra tới đầu bến được; ca nô của bé không chạy xuyên qua bến hay thuyền đậu. Ngoài khơi có 8 con tàu (tàu khách có ống khói nhả khói, tàu hàng, tàu đánh cá, du thuyền) chạy vòng ở 4 vùng biển xa các đảo, đường ray và cầu, chậm lại và dừng khi ca nô của bé ở ngay phía trước. Mã trong `src/harbor.js`. Kiểm tra offline: `node --test tests/harbor.test.mjs`, `xvfb-run -a node tools/harbor-view.mjs`.
- **Sân bay và máy bay**: sân bay nằm trên biển phía tây nam Đảo Nhà, có cầu đi bộ từ bãi biển lên. Có đường băng, sân đỗ, nhà ga, tháp điều khiển, nhà chứa máy bay, bãi đáp trực thăng và ống gió. Ba chiếc để bé lái cùng thú cưng: máy bay phản lực đỏ (lửa và khói ở ống xả, càng bánh thu lên khi bay), máy bay cánh quạt xanh (cánh quạt và bánh xe quay) và trực thăng hồng (cánh quạt trên và cánh quạt đuôi quay, gió quạt nước hay bụi khi bay thấp). Đến gần bấm "Lái …", bấm ▲ để tự chạy ra đường băng và cất cánh; trên trời dùng cần điều khiển để rẽ và chỉnh tốc độ, ▲ ▼ để lên xuống (phím R / F trên máy tính), "Về sân bay" để tự hạ cánh. Trực thăng cất cánh tại chỗ và đáp được trên bãi đất trống bằng phẳng. Khi bay nhanh có các vệt gió quanh máy bay. Mô hình máy bay từ Meshy (người chơi cung cấp), đã tách cánh quạt và bánh xe; mã trong `src/airport.js` và `src/aircraft.js`, chuẩn bị mô hình bằng `tools/aircraft-prep.py` và `tools/aircraft-glb.mjs`. Kiểm tra offline: `node --test tests/aircraft.test.mjs`, `xvfb-run -a node tools/air-view.mjs`.
- **Sửa nút điều hướng bị kẹt**: cần điều khiển tự nhả khi ngón tay rời màn hình theo bất kỳ cách nào (ra ngoài màn hình, có cuộc gọi, chuyển ứng dụng), không cần xuống xe rồi lên lại. Khi ngồi xe, tàu, máy bay hai bàn tay bé úp lên đầu gối.
- **Chạy mượt hơn**: cây, bụi hoa và cỏ (mô hình Meshy nhiều chi tiết) được chia theo ô 40 m, chỉ vẽ ô trong khung nhìn; cây ở xa hơn 15 m và 45 m dùng bản rút gọn tự làm lúc tải (`simplify` trong `src/props.js`), ô quá xa trong sương không vẽ. Ghế, hàng rào, đài phun nước và quầy hàng luôn vẽ đầy đủ. Khi máy chậm (dưới khoảng 45 khung hình/giây) game tự vẽ ít điểm ảnh hơn, hình hơi mờ hơn nhưng không giật, máy nhanh lại thì nét trở lại (`src/autores.js`). Cài đặt chất lượng Thấp vẫn có cho máy yếu.
- **Các bạn AI trên đảo nhà, đảo vui chơi, đảo câu cá và đảo nông trại**: đảo nhà 8 bạn và 4 thú, đảo vui chơi 10 bạn và 4 thú, đảo câu cá 6 bạn và 2 thú, đảo nông trại 6 bạn và 2 thú (ít hơn khi chọn chất lượng thấp; chỉ vẽ các bạn ở gần). Các bạn đi dạo, đứng nói chuyện, ngồi ghế đá, cưỡi ngựa bập bênh và câu cá ở cầu gỗ; thú cưng chạy theo chủ. Các bạn không xuống nước. Khi câu cá, các bạn cầm cần bằng hai tay ở cán. Mã trong `src/crowd.js`. Kiểm tra offline: `xvfb-run -a node tools/crowd-view.mjs`.
- **Nút TEST (tạm thời)**: nút cam ở giữa trên cùng mở bảng thử nghiệm: thêm vàng, đá quý, đầy năng lượng, lên cấp, tiến hóa, mở đủ thú, mở hết ô đất, cây chín ngay, trứng nở ngay, xong nhiệm vụ. Để xóa: bỏ `src/devtools.js` và các dòng ghi `TEST:`.
- **Nhạc nền**: bản nhạc nhẹ sáng tác riêng cho game, phát bằng Web Audio (không cần tệp nhạc), bắt đầu sau lần chạm đầu tiên. Nút nốt nhạc trên thanh trên cùng để bật tắt, chỉnh âm lượng Nhỏ / Vừa / To trong Cài đặt. Khi bé ngủ nhạc nhỏ lại và bớt nhạc cụ.
- **Câu cá** (ao phía tây): chạm mặt ao, bé ra bến gỗ thả câu. Chờ phao giật thì kéo, rồi dừng kim trong vùng xanh. Câu được cá tươi, cá chép vàng (cho bé ăn) hoặc rương kho báu. Mỗi lần thả câu tốn 4 năng lượng.
- **Các đảo cách nhau khoảng 100 m**: Đảo Nhà ở giữa, nối bằng 4 cây cầu dài 100 m (rộng 7 m, có trụ mỗi 12,5 m) với Đảo Nông Trại (phía bắc), Đảo Vui Chơi (nam), Đảo Câu Cá (tây) và Đảo Tuyết (đông). `BRIDGE_LEN` trong `src/island.js`.
- **Đảo Nông Trại** (qua cầu phía bắc): cổng vào, ruộng 12 ô (2 ô mở sẵn, các ô sau mở bằng vàng hoặc đá quý), sạp "Hạt giống", vườn cây ăn quả 24 cây (táo, cam, đào, xoài, lê, chuối), chuồng bò, gà đi lại trong sân, giếng nước, nhà kho đỏ, tháp chứa thóc, rơm, máy cày và bù nhìn. Đứng ở sạp bấm "Đổi hạt giống" để chọn 1 trong 8 loại: cà rốt, củ cải, cà chua, bắp cải, dâu tây, bắp ngô, dưa hấu, bí ngô (giá hạt, thời gian chín và số thu được ở `CROPS` trong `src/data.js`). Đứng trước ô đất: "Gieo …", "Tưới nước" (mỗi lần gieo tưới được một lần, cây lớn nhanh hơn 30%), "Thu hoạch" khi có ngôi sao vàng; cây lớn dần qua 5 giai đoạn (hạt nảy mầm, 2 lá, cây non, ra quả xanh, chín). Đứng trước cây ăn quả bấm "Hái …"; quả mọc lại sau một lúc. Chạm vào ô đất, cây hay sạp để bé đi tới đó. Rau củ dựng bằng code trong `src/crops.js`, đảo trong `src/farmisle.js`. Kiểm tra offline: `node --test tests/isles.test.mjs`, `xvfb-run -a node tools/farm-view.mjs`.
- **Tiến hóa, sinh sản, thi đấu** với 3 đối thủ.
- **Nhiệm vụ hằng ngày**, quà đăng nhập 7 ngày, cửa hàng, đổi vàng lấy đá quý.
- Tiến trình tự lưu trên trình duyệt, và vào tài khoản Claude khi chơi trong Claude.

Toàn bộ tiền trong game là tiền ảo, không có mua bằng tiền thật.

## Cài trên điện thoại Android (file APK)

- Tải file APK: https://github.com/truongnhatdangkhoa-ai/game-nuoi-thu-3d/releases/latest/download/game-nuoi-thu-3d.apk, mở file để cài (lần đầu Android hỏi cho phép cài app từ trình duyệt hay trình quản lý tệp: bật cho phép).
- **Tự cập nhật, không cần cài lại**: mỗi lần mở app, khoảng 8 giây sau app hỏi `update.json` trên GitHub Pages. Có bản game mới thì hiện thanh "Có bản game mới (… MB). Tải về?"; bấm Tải về, xong thì bấm "Mở lại ngay" (hoặc lần mở sau) là chơi bản mới. Bản tải về được kiểm tra dấu vân tay (SHA-256) trước khi dùng; nếu bản đó mở lỗi 2 lần liền, app tự quay về bản đi kèm APK. Dữ liệu chơi (thú, vàng, đồ) vẫn giữ nguyên khi cập nhật.
- **Khi nào cần cài APK mới**: chỉ khi phần app Android đổi (tăng `android-app/native/NATIVE_VERSION`); app sẽ báo "Có bản app mới, cần cài lại file APK một lần".
- Mã nguồn app ở `android-app/` (vỏ Capacitor: `native/shell.html` mở bản game mới nhất, `native/update.js` tự cập nhật, `native/build-web.mjs` gom `dist/index.html` vào app). `npm run build` ở thư mục gốc ghi thêm `dist/update.json`; khi đưa bản mới lên GitHub Pages phải đưa cả `index.html` và `update.json`.
- `.github/workflows/apk.yml` đóng gói APK trên GitHub mỗi khi `android-app/` đổi (hoặc bấm Run workflow) và đưa file lên mục Releases. Khoá ký: nếu kho có secret `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` thì dùng khoá đó (các bản APK sau cài đè được); chưa có thì ký bằng khoá tạm cho từng lần chạy. Không bao giờ để khoá ký trong kho.

## Thay nhân vật bằng mô hình 3D của bạn

Mỗi con thú hiện được dựng bằng khối hình trong `src/world.js`. Để thay một con bằng mô hình riêng (làm trong Blender, Meshy, Tripo...):

1. Xuất mô hình ra file `.glb`, mặt nhìn về trục +Z. Game tự chỉnh cỡ và đặt chân bé chạm đất.
2. Chép file vào `assets/models/`, ví dụ `assets/models/fire.glb`.
3. Mở `src/models.js`, thêm một mục cho con thú (xem mục `hamster` làm mẫu), rồi gán đường dẫn file trong `src/assets.js`:

   ```js
   import mdl_fire from '../assets/models/fire.glb';
   PET_MODELS.fire.url = mdl_fire;
   ```

4. Chạy `npm run build`.

### Mô hình từ Meshy (ví dụ Hamster Má Phính)

- File gốc từ Meshy rất nặng (khoảng 586 nghìn tam giác, 19 MB). Giảm còn khoảng 20 nghìn tam giác và ảnh màu 1024 px cho điện thoại, ví dụ bằng `@gltf-transform` với `simplify` (meshoptimizer). Bản hamster sau khi giảm nặng 0,8 MB.
- Mô hình Meshy là một khối liền, không có xương. Khối `rig` trong `src/models.js` chia vùng chân, tay, đầu, tai, đuôi theo tọa độ của mô hình; `src/rig.js` gắn xương và cho các phần đó cử động khi đi, ăn, chơi, bơi và đi tàu lượn. Ria mép được vẽ thêm bằng code.
- Kiểm tra: `tools/rig-check.mjs` (tô màu từng vùng và chụp các tư thế), `tools/pet-model-check.mjs id` (chạy trong game), `tools/model-portrait.mjs` (ảnh trong bộ sưu tập).
- Mô hình từ gói miễn phí của Meshy theo giấy phép CC BY 4.0, cần ghi công. Dòng ghi công nằm trong mục Cài đặt của game.

### Nhân vật có xương từ Meshy (cô bé, cậu bé, hamster)

- Tải từ Meshy với: định dạng glb, mẫu xương Mixamo, mọi hoạt cảnh gộp trong một file.
- Chuẩn bị file: `python3 tools/meshy-prep.py <file.glb> <tên> [--double-sided]` ghi ra `assets/models/<tên>.glb` (lưới, xương, hoạt cảnh), `<tên>.jpg` (ảnh màu 2048 px) và `<tên>-n.jpg` (ảnh pháp tuyến cho nét sắc). Gán ba file trong `src/assets.js`.
- `src/char.js` (`CharAnim`): phát hoạt cảnh `Walking` và `Running` bằng `AnimationMixer`, chuyển dần giữa đứng, đi, chạy theo tốc độ; nhịp bước khớp với quãng đường thật để chân không trượt. Khi bơi, phát hoạt cảnh bơi trong file (tên có chữ "swim") thành vòng lặp tại chỗ: `SWIM_LOOP` ghi đoạn nào lặp được (cô bé: "swimming_to_edge" chỉ dùng nhịp bơi đầu tiên 0,27–1,4 giây vì sau đó bé đứng lên bám thành hồ; cậu bé: "Swim_Forward" 0,7–2,77 giây), cuối mỗi vòng chuyển dần sang vòng sau. Các tư thế file chưa có (đứng yên, ngồi trên trò chơi và tàu, câu cá, trượt tuyết, ném tuyết; với thú: ăn, chơi, tắm, vẫy, ngủ) được dựng bằng code trên chính các xương đó. Khi đứng yên, hai bàn tay xoay vào trong cho lòng bàn tay hướng vào đùi (`handIn` trong `PLAYER_MODELS`, `src/models.js`: cô bé 0,9, cậu bé 1,2). Khi câu cá, hai tay nắm cán cần: `grip()` duỗi hoặc gập khuỷu cho lòng bàn tay tới đúng chỗ trên cán (tay phải gần đuôi cần, tay trái cao hơn), xoay cổ tay cho đốt ngón tay nằm dọc theo cần rồi gập các ngón quanh cán; `hold` cho biết đặt cần ở đâu cho vừa tầm tay ngắn của nhân vật chibi.
- Chọn nhân vật chính trong Cài đặt > Nhân vật (Cô bé hoặc Cậu bé). Danh sách ở `PLAYER_MODELS` trong `src/models.js`.
- Kiểm tra: `tools/hero-view.mjs [ảnh] [girl|boy]`, `tools/swim-view.mjs [ảnh] [girl|boy] [pool|lake|sea]` (bơi qua hồ bơi, hồ câu cá hoặc biển), `tools/fish-view.mjs [ảnh] [girl|boy] [số chỗ câu]` (tư thế cầm cần câu), `tools/pet-anim-view.mjs [ảnh] [thú]`, `tools/dog-view.mjs` và `tools/dog-poses.mjs` (chó Corgi), `tools/clip-stride.mjs` (đo độ dài bước của hoạt cảnh), `tests/char.test.mjs`.

### Chó Corgi Khăn Đỏ (xương bốn chân của Meshy)
- File Corgi chỉ có một hoạt cảnh `dog_run`; lưới được giảm còn khoảng 20 nghìn tam giác bằng gltf-transform/meshoptimizer. `src/dog.js` (`DogAnim`) phát `dog_run` khi đi và chạy, còn đứng, ngồi, nằm ngủ, ăn, chơi, tắm, mừng, buồn và bơi được dựng bằng code trên các xương của nó. Corgi bán trong cửa hàng giá 3.000 vàng.

### Cảnh vật từ thư viện miễn phí của Meshy (cây, nấm...)

- Khai báo trong `PROP_MODELS` (`src/models.js`), gắn file trong `src/assets.js`. Mỗi mô hình thay cho khối hình cùng loại ở mọi chỗ trên bản đồ (danh sách chỗ đứng là `spots` trong `src/world.js`). Nếu mô hình không tải được, khối hình cũ vẫn hiện.
- Đang dùng 18 mô hình: cây tròn, nấm, 2 loại thông, 2 loại bụi hoa, đống đá, cụm đá và hoa, chuồng đỏ, chuồng nhỏ, nhà gỗ, căn nhà giữa rừng thông, 2 loại ghế, kiện rơm, bù nhìn bí ngô, quầy bánh, quầy chợ. Chuồng nhỏ, nhà gỗ, căn nhà giữa rừng thông và cụm đá hoa chỉ có khi mô hình tải được (không có khối hình thay thế).
- Cây, bụi, đá giảm còn khoảng 1.000–3.600 tam giác (dùng nhiều lần); nhà, chuồng, quầy dùng một lần nên giữ tới khoảng 13.000. Ảnh màu 512 px (nhà và quầy 768 px). Mỗi loại vẽ bằng `InstancedMesh`, chia theo từng ô 16 m để phần ngoài màn hình được bỏ qua.
- Cách giảm lưới: mô hình Meshy có rất nhiều mảnh ảnh màu nhỏ, nên giảm thường bị kẹt; khi đó cho phép gộp qua đường nối mảnh nhưng đặt giới hạn sai số (khoảng 0,01) để hoa văn không bị nhòe.
- Kiểm tra: `tools/prop-check.mjs` (toàn cảnh), `tools/spot-check.mjs` (từng khu), `tools/top-check.mjs` (bản đồ nhìn từ trên có lưới 5 m). Đặt ảnh màu thô `<loại>.rgba` vào `/tmp/props`.

Luật chơi không đổi. Nếu file có hoạt cảnh (animation), game tự phát hoạt cảnh tên `idle` (hoặc hoạt cảnh đầu tiên); các động tác ăn, chơi, nhảy vẫn chạy như cũ. Ảnh chân dung trong menu vẫn là ảnh cũ cho tới khi bạn thay file `assets/pets/<tên>.png`.

## Dành cho người sửa code

```
npm install
npm test          # kiểm tra luật chơi
npm run build     # tạo dist/index.html
npm run smoke     # dựng rồi bấm thử mọi nút trong trình duyệt giả lập
```

- `src/game.js`: luật chơi, không dính tới giao diện.
- `src/data.js`: giá, phần thưởng, nhiệm vụ, đối thủ. Muốn cân bằng lại game thì sửa ở đây.
- `src/scene3d.js`, `src/world.js`: cảnh 3D (three.js).
- `src/ui.js`, `src/style.css`: giao diện. Kích thước trong CSS viết bằng đơn vị `u` (điểm thiết kế), bước build đổi sang `calc(var(--u) * N)`.
- `tools/render-icons.mjs`: vẽ lại ảnh món đồ từ mô hình 3D (cần `xvfb-run`).
- `src/fishing.js`: trò câu cá. `tools/activity-check.mjs`: cho bé đi thu hoạch và câu cá rồi chụp ảnh để kiểm tra (cần `xvfb-run`).
- `tools/model-check.mjs`: thử nạp một mô hình .glb mẫu để chắc cách thay nhân vật vẫn chạy.

Sau này có thể đóng gói thành ứng dụng điện thoại bằng Capacitor, dùng chính `dist/index.html`.
