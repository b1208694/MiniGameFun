// Kiểu thông điệp MiniGameBridge (U.1.2). File này nằm ngoài src/ nên không bị chép vào dist/.
// Dùng trong JSDoc:  /** @type {import('../../types/bridge').GameToPortalMessage} */

/** Dữ liệu một ván chơi mà game gửi lên Portal. */
export interface GameScorePayload {
  gameId: string;
  mode: string;
  score: number;
  isWin: boolean;
  durationSec: number;
  meta: Record<string, unknown>;
}

export interface GameReadyPayload { gameId: string; version: string }
export interface GameAchievementPayload { gameId: string; achievementKey: string; value: number }
export interface GameErrorPayload { gameId: string; message: string; source: string; line: number }

/** Game -> Portal */
export type GameToPortalMessage =
  | { type: 'GAME_READY'; payload: GameReadyPayload }
  | { type: 'GAME_SCORE'; payload: GameScorePayload }
  | { type: 'GAME_ACHIEVEMENT'; payload: GameAchievementPayload }
  | { type: 'GAME_ERROR'; payload: GameErrorPayload }
  /** Bắt đầu một ván (phễu U.7.3). */
  | { type: 'GAME_START'; payload: { gameId: string } }
  /** Xin phiên chơi mới cho ván (U.3.2). */
  | { type: 'GAME_ROUND_START'; payload: { gameId: string } }
  /** Kết quả trận online để hai phía cùng xác nhận (U.3.3). */
  | { type: 'GAME_ONLINE_RESULT'; payload: { gameId: string; matchId: string; role: 'host' | 'guest'; summary: string; hash: string } }
  /** Tương thích ngược: game cũ gửi PORTAL_BACK để quay về sảnh. */
  | { type: 'PORTAL_BACK'; payload: Record<string, never> };

export interface PortalUserContext {
  fxLevel?: 'full' | 'lite' | 'off';
  hudOffset?: number;
  [key: string]: unknown;
}

export interface GameScoreResult { [key: string]: unknown }

/** Portal -> Game */
export type PortalToGameMessage =
  | { type: 'PORTAL_USER_CONTEXT'; payload: PortalUserContext }
  | { type: 'PORTAL_FX_LEVEL'; payload: { level: 'full' | 'lite' | 'off' } }
  | { type: 'GAME_SCORE_RESULT'; payload: GameScoreResult };

export type BridgeMessage = GameToPortalMessage | PortalToGameMessage;

/** Đối tượng window.MiniGameBridge trong game. */
export interface MiniGameBridgeApi {
  gameId: string;
  userContext: PortalUserContext | null;
  lastResult: GameScoreResult | null;
  lastResultAt?: number;
  /** Phiên chơi do máy chủ cấp cho ván hiện tại (U.3.2), null nếu Khách/chưa có. */
  session: { seed: number } | null;
  startRound(): void;
  notifyReady(gameId?: string, version?: string): void;
  submitScore(data: { gameId?: string; score?: number; isWin?: boolean; mode?: string; durationSec?: number; meta?: Record<string, unknown>; log?: unknown[] }): void;
  unlockAchievement(data: { gameId?: string; achievementKey: string; value?: number }): void;
  reportOnlineResult(data: { gameId?: string; matchId: string; role: 'host' | 'guest'; summary: string; hash: string }): void;
  backToPortal(): void;
}
