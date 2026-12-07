import {
  getSupabaseBrowserClient,
  getSupabasePublishableKey,
  getSupabaseSecretKey,
  getSupabaseUrl,
  isSupabaseConfigured,
} from '@/lib/supabase';

/**
 * Channel naming helpers enforce STRICT isolation:
 * - Players in an active duel subscribe ONLY to `duelChannel(matchId)`.
 * - Spectators subscribe ONLY to `spectatorChannel(tournamentId)` and `chatChannel(tournamentId)`.
 */
export const arenaChannels = {
  duelChannel: (matchId: string) => `arena:duel:${matchId}`,
  spectatorChannel: (tournamentId: string) => `arena:spectate:${tournamentId}`,
  chatChannel: (tournamentId: string) => `arena:chat:${tournamentId}`,
};

export interface RealtimeBus {
  readonly provider: 'supabase' | 'ably' | 'pusher' | 'partykit' | 'noop';
  /** Server-side stateless HTTP broadcast (never opens a persistent server WebSocket). */
  publish(channel: string, event: string, payload: unknown): Promise<void>;
  /** Client-side WebSocket subscription; returns an unsubscribe cleanup function. */
  subscribe(channel: string, event: string, handler: (payload: unknown) => void): () => void;
}

class SupabaseRealtimeBus implements RealtimeBus {
  readonly provider = 'supabase' as const;

  async publish(channel: string, event: string, payload: unknown): Promise<void> {
    if (!isSupabaseConfigured()) return;

    const url = getSupabaseUrl();
    const key = getSupabaseSecretKey() || getSupabasePublishableKey();
    if (!url || !key) return;

    try {
      await fetch(`${url.replace(/\/$/, '')}/realtime/v1/api/broadcast`, {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            {
              topic: `realtime:${channel}`,
              event,
              payload,
            },
          ],
        }),
        cache: 'no-store',
      });
    } catch {
      // Non-fatal: clients also reconcile state via throttled polling fallback
    }
  }

  subscribe(channel: string, event: string, handler: (payload: unknown) => void): () => void {
    const client = getSupabaseBrowserClient();
    if (!client) {
      return () => {};
    }

    const ch = client
      .channel(channel, {
        config: {
          broadcast: { self: false },
        },
      })
      .on('broadcast', { event }, (msg) => {
        handler(msg.payload);
      })
      .subscribe();

    return () => {
      client.removeChannel(ch).catch(() => {});
    };
  }
}

class NoopRealtimeBus implements RealtimeBus {
  readonly provider = 'noop' as const;
  async publish(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

let busSingleton: RealtimeBus | null = null;

/**
 * Swap seam for Ably / Pusher / PartyKit if concurrent WebSocket connections exceed
 * Supabase plan limits (e.g. >500 concurrent on Pro without spend cap disabled).
 */
export function getRealtimeBus(): RealtimeBus {
  if (!busSingleton) {
    const provider = (process.env.NEXT_PUBLIC_ARENA_REALTIME_PROVIDER || 'supabase').toLowerCase();
    if (provider === 'supabase' && isSupabaseConfigured()) {
      busSingleton = new SupabaseRealtimeBus();
    } else if (provider === 'supabase') {
      busSingleton = new NoopRealtimeBus();
    } else {
      // Extension point: instantiate AblyRealtimeBus / PusherRealtimeBus / PartyKitBus here
      busSingleton = isSupabaseConfigured() ? new SupabaseRealtimeBus() : new NoopRealtimeBus();
    }
  }
  return busSingleton;
}
