import { RANKS, rankOf } from '../progress/catalog';
import type { Arrival } from '../progress/moved';
import type { Profile } from '../progress/profile';
import { clock } from '../world/weather';

/** Which patrol to carry on with, when a save arrives from the old address and one is already here. */
export function askArrival(host: HTMLElement, a: Arrival): Promise<boolean> {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'screen arrival';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'arrival-title');
    el.innerHTML = `<div class="arrival-card"><h2 id="arrival-title">${a.here ? 'Two patrols' : 'Your patrol'}</h2><p>${
      a.here
        ? 'One came from the old address, one was started here. Choose which to keep: the other is erased.'
        : 'This link carries a saved patrol. Bring it over and carry on where it left off?'
    }</p></div>`;
    const card = el.firstElementChild!;
    const option = (cls: string, title: string, p: Profile | null, take: boolean) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `arrival-pick ${cls}`;
      const name = document.createElement('strong');
      name.textContent = title;
      b.append(name);
      if (p) {
        const meta = document.createElement('span');
        meta.textContent = `Day ${p.weather.day}, ${clock(p.weather.minute)} · ${RANKS[rankOf(p.rep)].name} · ${p.funds} funds`;
        b.append(meta);
      }
      b.onclick = () => {
        el.remove();
        resolve(take);
      };
      card.append(b);
      return b;
    };
    const first = option('red', a.here ? 'From the old address' : 'Bring it over', a.incoming, true);
    option('', a.here ? 'Started here' : 'Start without it', a.here, false);
    // the only thing on screen: focus stays between its two buttons
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      const b = [...card.querySelectorAll('button')];
      b[(b.indexOf(document.activeElement as HTMLButtonElement) + 1) % b.length].focus();
    });
    host.append(el);
    first.focus({ preventScroll: true });
  });
}
