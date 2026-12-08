// Biến toàn cục do các script cổ điển của Portal/game gắn lên window (U.1.2).
import type { MiniGameBridgeApi } from './bridge';

declare global {
  interface Window {
    MiniGameBridge?: MiniGameBridgeApi;
    [key: string]: any;
  }
}
export {};
