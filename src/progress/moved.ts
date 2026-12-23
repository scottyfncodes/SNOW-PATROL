import { loadProfile, SAVE_KEY, type Profile, type Store } from './profile';

/**
 * The game's move from its ROCKSLIDE address to its Snow Patrol one. A browser keeps saves per address,
 * so the old address hands its save to the new one as it sends the player on. The save rides in the URL's
 * fragment, which browsers never send to a server; index.html takes it out of the address before any
 * other script (the usage counter reports the page's address) can see it.
 */
export const OLD_HOST = 'rockslide-game.vercel.app';
export const NEW_HOST = 'snowpatrol.vercel.app';

const PREFIX = '#patrol=';
/** what goes along: the save, the ?stats readout, and a player's opt-out from the usage counter */
const CARRIED = [SAVE_KEY, 'rockslide.stats', 'pulse:ignore'];
/** savedAt of the last save brought over, so following an old link again never offers it twice */
const ARRIVED_KEY = 'rockslide.arrived';

/**
 * Where the old address sends the player, or null to stay put. A copy installed on a home screen stays:
 * leaving its own address would drop it out of full screen into a browser view on every launch.
 */
export function departure(host: string, search: string, store: Store | null, installed: boolean): string | null {
  if (host !== OLD_HOST || installed) return null;
  const bag: Record<string, string> = {};
  for (const k of CARRIED) {
    const v = store?.getItem(k);
    if (v) bag[k] = v;
  }
  return `https://${NEW_HOST}/${search}${Object.keys(bag).length ? PREFIX + encodeURIComponent(JSON.stringify(bag)) : ''}`;
}

export interface Arrival {
  /** the patrol brought over */
  incoming: Profile;
  /** the patrol already here, if one has been played */
  here: Profile | null;
  /** it can simply move in: nothing here to lose, and it really came from the old address */
  welcome: boolean;
  /** make the incoming patrol the one played here (false: it could not be stored) */
  accept: () => boolean;
  /** keep the patrol that is here, and do not ask about this one again */
  decline: () => void;
}

const played = (p: Profile | null) => (p && p.savedAt && !p.fresh ? p : null);

/** Read what the old address handed over. Null when there is nothing to decide. */
export function arrival(hash: string, referrer: string, store: Store | null): Arrival | null {
  if (!store || !hash.startsWith(PREFIX)) return null;
  let bag: Record<string, unknown>;
  try {
    bag = JSON.parse(decodeURIComponent(hash.slice(PREFIX.length)));
  } catch {
    return null;
  }
  const raw = bag?.[SAVE_KEY];
  if (typeof raw !== 'string') return null;
  const incoming = played(loadProfile({ getItem: () => raw, setItem: () => {}, removeItem: () => {} }));
  if (!incoming || store.getItem(ARRIVED_KEY) === String(incoming.savedAt)) return null;
  const here = played(loadProfile(store));
  const settle = () => store.setItem(ARRIVED_KEY, String(incoming.savedAt));
  return {
    incoming,
    here,
    // anyone can write a link with a save in it; only the old address's own is taken without asking
    welcome: !here && referrer === `https://${OLD_HOST}/`,
    accept: () => {
      try {
        for (const k of CARRIED) {
          const v = bag[k];
          if (typeof v === 'string') store.setItem(k, v);
        }
        settle();
        return true;
      } catch {
        return false;
      }
    },
    decline: () => {
      try {
        settle();
      } catch {
        // storage is full or blocked: the worst case is being asked again
      }
    },
  };
}
