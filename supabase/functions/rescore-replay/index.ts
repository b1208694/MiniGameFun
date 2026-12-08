// rescore-replay — Edge Function chấm lại điểm từ nhật ký thao tác (U.3.2). TODO: CHƯA HOÀN THIỆN, CHƯA DEPLOY.
//
// Ý tưởng:
//   - Game có seed (ghepthe, hoctoan, chemtraicay) nhận seed từ start_game_session (Portal gửi PORTAL_SESSION { seed }),
//     dùng seed đó sinh màn chơi, và gửi kèm điểm một nhật ký thao tác rút gọn (MiniGameBridge.submitScore({ ..., log })).
//   - submit_game_score lưu vào game_scores.action_log, đặt replay_status = 'pending'.
//   - Function này (chạy theo lịch, ví dụ pg_cron + pg_net mỗi 10 phút) lấy MẪU NGẪU NHIÊN các dòng 'pending',
//     chạy lại logic tính điểm thuần (không DOM) của game với seed + log, so với điểm đã gửi:
//       khớp      → replay_status = 'ok'
//       lệch      → replay_status = 'mismatch', review_status = 'pending' (đưa vào hàng chờ duyệt ở /admin, migration 011)
//       không chấm → replay_status = 'skipped'
//
// Việc cần làm trước khi deploy:
//   1. Tách hàm tính điểm của từng game có seed thành module thuần dùng chung client/Deno (ví dụ src/games/<id>/js/score-core.js).
//   2. Định nghĩa định dạng log rút gọn cho từng game (mỗi phần tử [t_ms, action, ...args]), giới hạn ≤ 2000 phần tử / 16 KB.
//   3. Chạy bằng service_role key lấy từ biến môi trường của Supabase (KHÔNG BAO GIỜ đưa key này vào client).
//   4. Deploy: `supabase functions deploy rescore-replay --no-verify-jwt` + lịch gọi (pg_cron/pg_net hoặc Scheduled Functions).

// deno-lint-ignore-file
// @ts-nocheck — stub, chưa dùng import từ Deno/Supabase để không cần cấu hình build.

type PendingRow = { id: number; game_id: string; mode: string; score: number; seed: number; action_log: unknown[] };

/** Chấm lại một ván. TODO: gọi score-core của từng game. Trả null = chưa hỗ trợ (skipped). */
function rescore(_row: PendingRow): number | null {
  return null;
}

export default async function handler(_req: Request): Promise<Response> {
  // TODO: đọc SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY từ Deno.env, lấy tối đa 50 dòng
  //   select id, game_id, mode, score, seed, action_log from game_scores
  //   where replay_status = 'pending' order by random() limit 50;
  // rồi cập nhật replay_status / review_status theo kết quả rescore().
  void rescore;
  return new Response(JSON.stringify({ ok: false, todo: "rescore-replay chưa được triển khai" }), {
    status: 501,
    headers: { "Content-Type": "application/json" },
  });
}
