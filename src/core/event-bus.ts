import type {
  FloatingTextPayload,
  LocationId,
  SfxName,
  TooltipPayload,
} from "../types";

export interface GameEvents {
  "state:changed": undefined;
  "inventory:changed": { addedSlotIndex?: number };
  "farm:changed": undefined;
  "mine:changed": undefined;
  "cooking:changed": undefined;
  "fishing:changed": undefined;
  "fishing:worker-catch": { count: number };
  "scene:changed": LocationId;
  "scene:request": LocationId;
  "notify": { text: string; tone?: "gold" | "green" | "red" };
  "floatingText": FloatingTextPayload;
  "tooltip:show": TooltipPayload;
  "tooltip:hide": undefined;
  "modal:open":
    | { type: "teleports" }
    | { type: "upgrades" }
    | { type: "recipes" }
    | { type: "market" }
    | { type: "seed-picker"; plotIndex: number }
    | { type: "confirm-reset" };
  "modal:close": undefined;
  "sfx": SfxName;
  "sleep:request": undefined;
  "reset:confirmed": undefined;
}

type Handler<T> = (payload: T) => void;

class EventBus {
  private listeners = new Map<keyof GameEvents, Set<Handler<unknown>>>();

  on<K extends keyof GameEvents>(
    event: K,
    handler: Handler<GameEvents[K]>
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => {
      set?.delete(handler as Handler<unknown>);
    };
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => fn(payload));
  }
}

export const eventBus = new EventBus();
