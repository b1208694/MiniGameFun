/**
 * ai-worker.js – chạy tìm kiếm alpha-beta của Rồng Lửa ngoài luồng giao diện.
 * Nhận { id, board, aiPlayer, rule, timeMs } → trả { id, move }.
 */
importScripts('ai-bot.js');
const caroWorkerAI = new CaroAI('hard');
self.onmessage = (e) => {
    const { id, board, aiPlayer, rule, timeMs } = e.data || {};
    let move = null;
    try { move = caroWorkerAI.searchMove(board, aiPlayer || 2, { rule, timeMs }); } catch (err) { move = null; }
    self.postMessage({ id, move });
};
