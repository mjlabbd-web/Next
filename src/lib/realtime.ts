import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';

export interface RealtimeConfig {
  url: string;
  anonKey: string;
}

let cachedConfig: RealtimeConfig | null | undefined;
let configPromise: Promise<RealtimeConfig | null> | null = null;
let cachedClient: SupabaseClient | null = null;
let cachedClientKey = '';

export async function fetchRealtimeConfig(): Promise<RealtimeConfig | null> {
  if (cachedConfig !== undefined) return cachedConfig;
  if (configPromise) return configPromise;

  configPromise = fetch('/api/public/config', { method: 'GET' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as {
        realtime?: { url?: string; anonKey?: string } | null;
      };
      if (data?.realtime?.url && data?.realtime?.anonKey) {
        cachedConfig = {
          url: data.realtime.url,
          anonKey: data.realtime.anonKey,
        };
        return cachedConfig;
      }
      cachedConfig = null;
      return null;
    })
    .catch(() => {
      cachedConfig = null;
      return null;
    })
    .finally(() => {
      configPromise = null;
    });

  return configPromise;
}

function getRealtimeClient(cfg: RealtimeConfig): SupabaseClient {
  const key = `${cfg.url}|${cfg.anonKey}`;
  if (!cachedClient || cachedClientKey !== key) {
    cachedClient = createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedClientKey = key;
  }
  return cachedClient;
}

export function subscribeSupabaseRealtime(
  cfg: RealtimeConfig,
  channelName: string,
  options: {
    userUid?: string;
    onAnyChange: () => void;
    onStatusChange?: (connected: boolean) => void;
  }
): () => void {
  const sb = getRealtimeClient(cfg);
  const channel: RealtimeChannel = sb.channel(channelName);

  const notifyIfSubscribed = (status: string) => {
    options.onStatusChange?.(status === 'SUBSCRIBED');
  };

  channel
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nextearn_settings' },
      () => options.onAnyChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nextearn_plans' },
      () => options.onAnyChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nextearn_notices' },
      () => options.onAnyChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nextearn_messages' },
      () => options.onAnyChange()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nextearn_transactions' },
      (payload) => {
        if (options.userUid) {
          const uid =
            (payload.new as { user_uid?: string } | null)?.user_uid ||
            (payload.old as { user_uid?: string } | null)?.user_uid;
          // Refresh for own transactions OR public live feed updates
          if (!uid || uid === options.userUid) {
            options.onAnyChange();
            return;
          }
          // Still refresh live activity feed on deposits/withdraws/bonuses
          options.onAnyChange();
          return;
        }
        options.onAnyChange();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nextearn_users' },
      (payload) => {
        if (options.userUid) {
          const uid =
            (payload.new as { uid?: string } | null)?.uid ||
            (payload.old as { uid?: string } | null)?.uid;
          if (uid && uid !== options.userUid) {
            return;
          }
        }
        options.onAnyChange();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nextearn_active_plans' },
      (payload) => {
        if (options.userUid) {
          const uid =
            (payload.new as { user_uid?: string } | null)?.user_uid ||
            (payload.old as { user_uid?: string } | null)?.user_uid;
          if (uid && uid !== options.userUid) {
            return;
          }
        }
        options.onAnyChange();
      }
    )
    .subscribe((status) => {
      notifyIfSubscribed(status);
    });

  return () => {
    options.onStatusChange?.(false);
    void sb.removeChannel(channel);
  };
}
