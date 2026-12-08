// send-reminders: gửi Web Push nhắc chuỗi ngày sắp đứt / thử thách ngày mới (U.6.3). MÃ NGUỒN — CHƯA TRIỂN KHAI.
// Chạy trên Supabase Edge Functions (Deno). Gọi theo lịch bằng pg_cron (xem README.md cùng thư mục).
// Biến môi trường (đặt bằng `supabase secrets set`, KHÔNG commit):
//   VAPID_PUBLIC_KEY   khóa công khai (cùng giá trị với APP_CONFIG.vapidPublicKey ở client)
//   VAPID_PRIVATE_KEY  khóa riêng VAPID
//   VAPID_SUBJECT      "mailto:email-lien-he@example.com"
//   CRON_SECRET        chuỗi bí mật; lời gọi phải kèm header  Authorization: Bearer <CRON_SECRET>
//   SITE_URL           địa chỉ gốc của web (vd. https://minigamehub.tnhweb.workers.dev)
//   (SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY do Supabase tự cấp cho hàm)
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type Due = { id: number; endpoint: string; p256dh: string; auth: string; kind: "streak" | "daily"; streak: number };

const env = (k: string) => Deno.env.get(k) ?? "";

function message(d: Due, site: string) {
  const base = { url: site + "/", tag: "mg-" + d.kind };
  if (d.kind === "streak") {
    return { ...base, title: "Chuỗi " + d.streak + " ngày sắp đứt", body: "Hoàn thành thử thách hôm nay để giữ chuỗi của bạn nhé!" };
  }
  return { ...base, title: "Thử thách ngày mới đã sẵn sàng", body: "Vào chơi vài ván để nhận XP thưởng hôm nay." };
}

Deno.serve(async (req) => {
  // Chỉ lịch của chính dự án (pg_cron) được gọi; từ chối mọi lời gọi khác
  const secret = env("CRON_SECRET");
  if (!secret || req.headers.get("Authorization") !== "Bearer " + secret) {
    return new Response("Unauthorized", { status: 401 });
  }
  const pub = env("VAPID_PUBLIC_KEY"), priv = env("VAPID_PRIVATE_KEY"), subject = env("VAPID_SUBJECT");
  if (!pub || !priv || !subject) return new Response("Thiếu cấu hình VAPID", { status: 500 });
  webpush.setVapidDetails(subject, pub, priv);

  const site = env("SITE_URL").replace(/\/+$/, "") || "https://example.invalid";
  const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

  const { data, error } = await sb.rpc("push_due_reminders", { p_limit: 500 });
  if (error) return new Response("Lỗi đọc danh sách: " + error.message, { status: 500 });
  const due = (data ?? []) as Due[];

  const sent: number[] = [], gone: number[] = [];
  let failed = 0;
  // Gửi song song theo lô nhỏ để không vượt thời gian chạy của hàm
  for (let i = 0; i < due.length; i += 20) {
    await Promise.all(due.slice(i, i + 20).map(async (d) => {
      try {
        await webpush.sendNotification(
          { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          JSON.stringify(message(d, site)),
          { TTL: 6 * 3600, urgency: "low" },
        );
        sent.push(d.id);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(d.id); // thiết bị đã hủy → xóa đăng ký
        else failed++;
      }
    }));
  }
  if (sent.length) await sb.rpc("push_mark_sent", { p_ids: sent });
  if (gone.length) await sb.rpc("push_remove", { p_ids: gone });

  return Response.json({ due: due.length, sent: sent.length, removed: gone.length, failed });
});
