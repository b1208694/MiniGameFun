# Quy trình phát hành (U.7.5)

Dự án là web tĩnh deploy lên Cloudflare (Workers Assets, cấu hình `wrangler.jsonc`) + Supabase (CSDL, Auth). Bản Android (Capacitor) đóng gói từ cùng `dist/`.

## 1. Phiên bản và changelog
- Phiên bản theo `MAJOR.MINOR.PATCH` (`package.json` -> `version`), tag git dạng `vX.Y.Z`.
- Trước khi phát hành, từ `main` sạch:
  ```
  npm ci && npm run lint && npm run typecheck && npm run test:rls && npm run build && npm run size && npx playwright test
  node scripts/changelog.mjs --version v2.1.0 --write    # chèn mục mới vào CHANGELOG.md từ git log kể từ tag gần nhất
  npm version 2.1.0 --no-git-tag-version                 # đồng bộ package.json
  ```
  Đọc lại và sửa tay `CHANGELOG.md` cho dễ hiểu, rồi `git commit -am "Phát hành v2.1.0"` và `git tag v2.1.0`.
- Tiêu đề commit nên có dạng `Nhóm: mô tả` để changelog nhóm đúng.

## 2. Bản xem thử (preview) -> production
1. Mở PR vào `main`. CI chạy lint, typecheck, test RLS, build, ngân sách dung lượng, E2E.
2. Nếu repo có secret `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`, job `preview` chạy `wrangler versions upload` và ghi URL xem thử vào Summary của job (thiếu secret thì tự bỏ qua). Có thể chạy tay: `npm run build && npx wrangler versions upload`.
3. Kiểm tay bản xem thử trên điện thoại thật (sảnh, 1 game, đăng nhập nếu bật Supabase).
4. Merge vào `main`. Đưa lên production bằng `npm run build && npx wrangler deploy` (hoặc kết nối Git trong Cloudflare nếu đã cấu hình), sau đó mở trang thật kiểm: sảnh, `/admin/`, cài PWA.
5. Nếu migration Supabase đi kèm, chạy migration TRƯỚC khi deploy mã cần nó (mục 4).
6. Tag `vX.Y.Z` và đẩy tag.

## 3. Rollback
- Web: Cloudflare Dashboard -> Workers -> `minigamehub` -> Deployments, chọn phiên bản trước và Rollback (hoặc `npx wrangler rollback`). Service Worker có `VERSION` theo nội dung nên người dùng nhận lại bản cũ ở lần mở kế tiếp.
- Mã: `git revert <commit>` rồi quy trình như trên (không force-push `main`).
- Migration: Postgres không tự hoàn tác. Viết migration đảo ngược MỚI (số kế tiếp) thay vì sửa file đã chạy. Với thay đổi nguy hiểm, sao lưu trước (mục 5).
- Cờ tính năng (`app_config`, `games/shared/flags.js`) cho phép tắt nhanh một tính năng/game từ trang `/admin/` mà không cần deploy.

## 4. Chạy migration trên Supabase
1. Kiểm cục bộ: `npm run test:rls` (nạp toàn bộ `supabase/migrations/*.sql` vào PGlite và kiểm RLS/quyền). Bảng mới phải `enable row level security` và `revoke all ... from anon, authenticated` (khai báo quyền mong muốn trong `scripts/rls-expectations.json`).
2. Sao lưu (mục 5) nếu migration sửa/xóa dữ liệu.
3. Supabase Dashboard -> SQL Editor: dán nội dung file migration theo đúng thứ tự số (`001`, `002`, ...) và chạy. Migration viết theo kiểu chạy lại được (`if not exists`, `create or replace`). Hoặc bằng CLI: `supabase link --project-ref <ref>` rồi `supabase db push`.
4. Kiểm lại: gọi thử RPC liên quan bằng ANON KEY, xem Logs. KHÔNG bao giờ đưa `service_role` key vào mã client hay repo.

## 5. Sao lưu Supabase
- **Tự động (tùy chọn):** workflow `.github/workflows/db-backup.yml` chạy mỗi Chủ nhật và khi bấm "Run workflow". Cần secret `SUPABASE_DB_URL` (Settings -> Database -> Connection string; dùng URI có mật khẩu). Kết quả là artifact `supabase-backup-<run>` (giữ 30 ngày) gồm `schema.sql` và `data.sql`. Thiếu secret thì job bỏ qua. Artifact chứa dữ liệu người dùng: không chia sẻ công khai.
- **Tay:** `supabase db dump --db-url "$SUPABASE_DB_URL" -f schema.sql` và `... --data-only --use-copy -f data.sql`. Bản trả phí của Supabase còn có sao lưu hằng ngày/PITR trong Dashboard -> Database -> Backups.
- **Khôi phục:** tạo project Supabase trống (hoặc CSDL thử), `psql "$DB_URL" -f schema.sql` rồi `-f data.sql`. Thử khôi phục định kỳ vào CSDL thử để chắc bản sao lưu dùng được.

## Bản Android (Capacitor 7)

Cần: JDK **21** (Capacitor 7 không build được với JDK 17), Android SDK (platform 35), biến `ANDROID_HOME` trỏ tới SDK (chỉ một đường dẫn SDK; nếu máy có cả `ANDROID_SDK_ROOT` khác đường dẫn thì Gradle báo lỗi).

```powershell
$env:JAVA_HOME = "D:\opt\jdk-21"; $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"; Remove-Item Env:ANDROID_SDK_ROOT -ErrorAction SilentlyContinue
npm run android:apk            # build dist → cap sync → android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
npm run test:android:apk       # mở app, nối vào WebView, kiểm sảnh + 7 game dọc/ngang
```

- Icon (thường/tròn/adaptive) và ảnh splash sinh từ `public/assets/icons/icon-512.png`: `npm run android:assets` (chạy lại khi đổi icon).
- App chạy toàn màn hình (immersive, `MainActivity.java`), vuốt mép màn hình để hiện tạm thanh hệ thống.
- Trong app không đăng ký Service Worker và không có nút "Tải offline" (mọi file đã nằm trong APK); cập nhật nội dung bằng bản APK mới.

### Phát hành APK (ký khóa chính thức)
1. **Một lần duy nhất:** `npm run android:key` (tự đặt mật khẩu). Khóa nằm ở `~/.minigamehub/minigamehub-release.jks`, ngoài kho mã. **Sao lưu file này và mật khẩu**: mất là không cập nhật đè được app đã phát hành. Không commit khóa/mật khẩu.
2. Tăng `VERSION_CODE` và `VERSION_NAME` trong `android/version.properties`.
3. `npm run android:release` (hỏi mật khẩu, tự tìm JDK 21 và Android SDK) → `release/MiniGameHub.apk`.
4. GitHub → Releases → Draft a new release: tag `v<VERSION_NAME>`, đính kèm đúng tên file `MiniGameHub.apk`, Publish (đánh dấu Latest).
5. Commit + push `android/version.properties` và `worker/app-release.json` (bước 3 tự ghi). App đã cài (từ bản 1.2) sẽ hiện dải "Đã có app bản ..."; Worker chỉ báo khi file trên GitHub đúng là bản vừa build, chậm nhất khoảng 10 phút.
6. Nút "Tải app Android" ở cuối trang dùng `androidApkUrl` trong `src/js/config.js` (link `releases/latest/download/MiniGameHub.apk`, không cần đổi ở các lần sau).

Máy đang cài bản debug phải gỡ rồi mới cài được bản phát hành (khác chữ ký; dữ liệu Khách trên máy sẽ mất).
