import { useEffect, useState } from 'react';

const DISCORD_ID = '742296794586808361';

export type Activity = {
  type: number;
  name?: string;
  details?: string;
  state?: string;
  application_id?: string;
  assets?: { large_image?: string; large_text?: string };
};

export type Presence = { status: string; activities: Activity[] };

export const STATUS_COLORS: Record<string, string> = {
  online: '#23a55a',
  idle: '#f0b232',
  dnd: '#f23f43',
  offline: '#80848e',
};

const iconCache = new Map<string, Promise<string | null>>();

function appIcon(appId: string): Promise<string | null> {
  if (!iconCache.has(appId)) {
    iconCache.set(
      appId,
      fetch(`https://discord.com/api/v10/applications/${appId}/rpc`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) =>
          d?.icon ? `https://cdn.discordapp.com/app-icons/${appId}/${d.icon}.png?size=128` : null,
        )
        .catch(() => null),
    );
  }
  return iconCache.get(appId)!;
}

export function resolveAsset(a: Activity): string | null {
  const img = a.assets?.large_image;
  if (!img) return null;
  if (img.startsWith('mp:external/')) {
    const rest = img.slice('mp:external/'.length);
    const i = rest.indexOf('/https/');
    if (i !== -1) return 'https://' + rest.slice(i + '/https/'.length);
    const j = rest.indexOf('/http/');
    if (j !== -1) return 'http://' + rest.slice(j + '/http/'.length);
    return null;
  }
  if (img.startsWith('spotify:')) return 'https://i.scdn.co/image/' + img.slice(8);
  if (img.startsWith('http')) return img;
  if (a.application_id)
    return `https://cdn.discordapp.com/app-assets/${a.application_id}/${img}.png`;
  return null;
}

export function useActivityImage(a?: Activity | null): string | null {
  const direct = a ? resolveAsset(a) : null;
  const appId = a?.application_id;
  const [img, setImg] = useState<string | null>(direct);
  useEffect(() => {
    setImg(direct);
    if (!direct && appId) {
      let live = true;
      appIcon(appId).then((url) => {
        if (live && url) setImg(url);
      });
      return () => {
        live = false;
      };
    }
  }, [direct, appId]);
  return img;
}

export function usePresence(): Presence {
  const [presence, setPresence] = useState<Presence>({ status: 'offline', activities: [] });
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const res = await fetch(`https://api.statusbadges.me/presence/${DISCORD_ID}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (!live) return;
        setPresence({
          status: STATUS_COLORS[data.status] ? data.status : 'offline',
          activities: (data.activities || []).filter((a: Activity) =>
            [0, 1, 2, 3, 5].includes(a.type),
          ),
        });
      } catch {
        if (live) setPresence((p) => ({ ...p, status: 'offline' }));
      }
    };
    load();
    const id = setInterval(load, 30000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);
  return presence;
}

export function useContributions(): number | null {
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    fetch('https://github-contributions-api.jogruber.de/v4/divyanshsood22?y=last')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.total?.lastYear != null) setTotal(d.total.lastYear);
      })
      .catch(() => {});
  }, []);
  return total;
}
