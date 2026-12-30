'use strict';

/* Live Discord presence, sponsor UPI modal, GitHub activity. */

const DISCORD_ID = '742296794586808361';
const UPI_ID = 'divyanshsood22@okici';
const GITHUB_USER = 'divyanshsood22';

/* ---------- presence ---------- */

const statusDot = document.querySelector('[data-status-dot]');
const presenceBox = document.querySelector('[data-presence]');

const STATUS_COLORS = {
  online: '#23a55a',
  idle: '#f0b232',
  dnd: '#f23f43',
  offline: '#80848e',
};

const ACTIVITY_LABELS = {
  0: 'Playing',
  1: 'Streaming',
  2: 'Listening',
  3: 'Watching',
  5: 'Competing',
};

function assetUrl(activity) {
  const img = activity.assets && activity.assets.large_image;
  if (!img) return null;
  if (img.startsWith('mp:external/')) {
    const rest = img.slice('mp:external/'.length);
    const idx = rest.indexOf('/https/');
    if (idx !== -1) return 'https://' + rest.slice(idx + '/https/'.length);
    const idxHttp = rest.indexOf('/http/');
    if (idxHttp !== -1) return 'http://' + rest.slice(idxHttp + '/http/'.length);
    return null;
  }
  if (img.startsWith('spotify:')) {
    return 'https://i.scdn.co/image/' + img.slice('spotify:'.length);
  }
  if (img.startsWith('https://') || img.startsWith('http://')) return img;
  if (activity.application_id) {
    return `https://cdn.discordapp.com/app-assets/${activity.application_id}/${img}.png`;
  }
  return null;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function activityCard(activity) {
  const card = el('div', 'presence-card');
  const thumb = el('div', 'presence-thumb');
  const url = assetUrl(activity);
  if (url) {
    const img = el('img');
    img.src = url;
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      thumb.textContent = (activity.name || '?').trim().charAt(0).toUpperCase();
      thumb.classList.add('presence-thumb-fallback');
    });
    thumb.appendChild(img);
  } else {
    thumb.textContent = (activity.name || '?').trim().charAt(0).toUpperCase();
    thumb.classList.add('presence-thumb-fallback');
  }
  card.appendChild(thumb);

  const body = el('div', 'presence-body');
  const label = ACTIVITY_LABELS[activity.type] || 'Active';
  body.appendChild(el('span', 'presence-label',
    activity.type === 2 && activity.name ? `${label} · ${activity.name}` : label));

  if (activity.type === 2) {
    // Listening: song in details, artist in state.
    body.appendChild(el('strong', null, activity.details || activity.name || 'Music'));
    if (activity.state) body.appendChild(el('span', 'presence-sub', activity.state));
  } else if (activity.type === 3 || activity.type === 1) {
    body.appendChild(el('strong', null, activity.details || activity.name || 'Watching'));
  } else {
    // Playing / competing: game name only.
    body.appendChild(el('strong', null, activity.name || 'Playing'));
  }
  card.appendChild(body);
  return card;
}

function catCard() {
  const card = el('div', 'presence-card presence-cat');
  const icon = el('div', 'presence-thumb presence-cat-icon');
  icon.innerHTML =
    '<svg viewBox="0 0 64 48" width="38" height="29" aria-hidden="true">' +
    '<path d="M10 38c-4-8 2-18 12-20l-2-8 9 5c3-1 7-1 10 0l9-5-2 8c10 2 16 12 12 20' +
    'c-3 6-10 8-24 8S13 44 10 38z" fill="currentColor" opacity=".9"/>' +
    '<path d="M22 32q4 3 8 0M38 32q4 3 8 0" stroke="#1e1e1f" stroke-width="2.4" ' +
    'fill="none" stroke-linecap="round"/></svg>' +
    '<span class="presence-zzz">z z</span>';
  card.appendChild(icon);
  const body = el('div', 'presence-body');
  body.appendChild(el('strong', null, 'Exploring, Thinking, Sleeping'));
  body.appendChild(el('span', 'presence-sub', 'back soon'));
  card.appendChild(body);
  return card;
}

async function loadPresence() {
  if (!presenceBox) return;
  try {
    const res = await fetch(`https://api.statusbadges.me/presence/${DISCORD_ID}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('presence ' + res.status);
    const data = await res.json();

    const status = STATUS_COLORS[data.status] ? data.status : 'offline';
    if (statusDot) {
      statusDot.style.background = STATUS_COLORS[status];
      statusDot.title = status === 'dnd' ? 'Do Not Disturb'
        : status.charAt(0).toUpperCase() + status.slice(1);
    }

    const activities = (data.activities || []).filter(a => a.type in ACTIVITY_LABELS);
    presenceBox.replaceChildren(
      ...(activities.length ? activities.map(activityCard) : [catCard()])
    );
  } catch (err) {
    if (statusDot) {
      statusDot.style.background = STATUS_COLORS.offline;
      statusDot.title = 'Offline';
    }
    if (!presenceBox.childElementCount) presenceBox.replaceChildren(catCard());
  }
}

loadPresence();
setInterval(loadPresence, 30000);

/* ---------- sponsor ---------- */

const sponsorModal = document.querySelector('[data-sponsor-modal]');
const sponsorQr = document.querySelector('[data-sponsor-qr]');
const sponsorCaption = document.querySelector('[data-sponsor-caption]');
const sponsorChips = document.querySelector('[data-sponsor-chips]');
const sponsorCustom = document.querySelector('[data-sponsor-custom]');
const sponsorPay = document.querySelector('[data-sponsor-pay]');
const sponsorCopy = document.querySelector('[data-sponsor-copy]');

const SPONSOR_AMOUNTS = [
  [49, 'Supporter'],
  [149, 'Contributor'],
  [299, 'Builder'],
  [499, 'Patron'],
];
let sponsorAmount = 149;

function upiLink(amount) {
  return 'upi://pay?pa=' + UPI_ID +
    '&pn=' + encodeURIComponent('Divyansh Sood') +
    '&am=' + amount + '&cu=INR' +
    '&tn=' + encodeURIComponent('Sponsor Divyansh Sood');
}

function renderSponsor() {
  const amount = Math.max(1, Math.round(sponsorAmount) || 1);
  sponsorCaption.textContent = `Scan with any UPI app · ₹${amount}`;
  sponsorPay.textContent = `Pay ₹${amount} via UPI App`;
  sponsorPay.href = upiLink(amount);
  sponsorQr.replaceChildren();
  if (window.QRCode) {
    new window.QRCode(sponsorQr, {
      text: upiLink(amount),
      width: 176,
      height: 176,
      correctLevel: window.QRCode.CorrectLevel.M,
    });
  } else {
    sponsorQr.appendChild(el('p', 'sponsor-qr-fallback', UPI_ID));
  }
  sponsorChips.querySelectorAll('button').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.amount) === amount && !sponsorCustom.value);
  });
}

if (sponsorModal) {
  SPONSOR_AMOUNTS.forEach(([amount, label]) => {
    const btn = el('button', 'sponsor-chip');
    btn.type = 'button';
    btn.dataset.amount = amount;
    btn.appendChild(el('strong', null, '₹' + amount));
    btn.appendChild(el('small', null, label));
    btn.addEventListener('click', () => {
      sponsorAmount = amount;
      sponsorCustom.value = '';
      renderSponsor();
    });
    sponsorChips.appendChild(btn);
  });

  sponsorCustom.addEventListener('input', () => {
    if (sponsorCustom.value) sponsorAmount = Number(sponsorCustom.value);
    renderSponsor();
  });

  const openSponsor = () => {
    sponsorModal.hidden = false;
    document.body.style.overflow = 'hidden';
    renderSponsor();
  };
  const closeSponsor = () => {
    sponsorModal.hidden = true;
    document.body.style.overflow = '';
    if (location.hash === '#sponsor') history.replaceState(null, '', location.pathname);
  };

  document.querySelectorAll('[data-sponsor-open]').forEach(btn =>
    btn.addEventListener('click', openSponsor));
  sponsorModal.querySelectorAll('[data-sponsor-close]').forEach(node =>
    node.addEventListener('click', closeSponsor));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !sponsorModal.hidden) closeSponsor();
  });
  if (location.hash === '#sponsor') openSponsor();

  sponsorCopy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      sponsorCopy.textContent = '✓ Copied';
      setTimeout(() => { sponsorCopy.textContent = UPI_ID + ' ⧉ Copy'; }, 1600);
    } catch (err) { /* clipboard unavailable */ }
  });
}

/* ---------- GitHub activity ---------- */

async function loadContributions() {
  const heatmap = document.querySelector('[data-heatmap]');
  if (!heatmap) return;
  const note = document.querySelector('[data-heatmap-note]');
  try {
    const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${GITHUB_USER}?y=last`);
    if (!res.ok) throw new Error('contributions ' + res.status);
    const data = await res.json();
    const days = data.contributions || [];
    const total = (data.total && (data.total.lastYear ?? Object.values(data.total)[0])) ||
      days.reduce((sum, d) => sum + d.count, 0);

    document.querySelector('[data-contrib-total]').textContent =
      `${total} contributions in the last year`;

    // streaks + active days
    let longest = 0, run = 0, active = 0;
    days.forEach(d => {
      if (d.count > 0) { active++; run++; longest = Math.max(longest, run); }
      else run = 0;
    });
    let streak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].count > 0) streak++;
      else if (i === days.length - 1) continue; // today may still be empty
      else break;
    }
    document.querySelector('[data-stat-streak]').textContent = streak + 'd';
    document.querySelector('[data-stat-longest]').textContent = longest + 'd';
    document.querySelector('[data-stat-active]').textContent = active + 'd';

    // heatmap: columns are weeks (Sun-Sat)
    const first = new Date(days[0].date + 'T00:00:00');
    const cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(null);
    cells.push(...days);
    heatmap.replaceChildren(...cells.map(d => {
      const cell = el('i', d ? 'lvl-' + Math.min(4, d.level) : 'lvl-empty');
      if (d) cell.title = `${d.count} contribution${d.count === 1 ? '' : 's'} on ${d.date}`;
      return cell;
    }));
    note.textContent = 'Hover a day for details';

    // monthly rhythm, last 12 months
    const monthly = document.querySelector('[data-monthly]');
    const byMonth = new Map();
    days.forEach(d => {
      const key = d.date.slice(0, 7);
      byMonth.set(key, (byMonth.get(key) || 0) + d.count);
    });
    const months = [...byMonth.entries()].slice(-12);
    const max = Math.max(1, ...months.map(([, v]) => v));
    monthly.replaceChildren(...months.map(([key, value]) => {
      const wrap = el('div', 'monthly-bar');
      wrap.appendChild(el('span', 'monthly-value', String(value)));
      const bar = el('i');
      bar.style.height = Math.max(4, Math.round((value / max) * 56)) + 'px';
      if (value === max && value > 0) bar.classList.add('monthly-max');
      wrap.appendChild(bar);
      const label = new Date(key + '-02T00:00:00')
        .toLocaleString('en', { month: 'short' });
      wrap.appendChild(el('span', 'monthly-label', label));
      return wrap;
    }));
  } catch (err) {
    note.textContent = 'Could not load contributions right now.';
  }
}

async function loadPushes() {
  const box = document.querySelector('[data-pushes]');
  if (!box) return;
  try {
    const res = await fetch(
      `https://api.github.com/users/${GITHUB_USER}/repos?sort=pushed&direction=desc&per_page=30&type=owner`);
    if (!res.ok) throw new Error('repos ' + res.status);
    const repos = (await res.json()).filter(r => !r.fork).slice(0, 5);
    box.replaceChildren(...repos.map(repo => {
      const row = el('div', 'push-row');
      const head = el('div', 'push-head');
      const link = el('a', 'push-name', repo.name);
      link.href = repo.html_url;
      link.target = '_blank';
      link.rel = 'noopener';
      head.appendChild(link);
      head.appendChild(el('time', 'push-date',
        new Date(repo.pushed_at).toLocaleDateString('en-IN',
          { day: 'numeric', month: 'short', year: 'numeric' })));
      row.appendChild(head);
      if (repo.description) row.appendChild(el('p', 'push-desc', repo.description));
      return row;
    }));
  } catch (err) {
    box.replaceChildren(el('p', 'activity-note', 'Could not load recent pushes right now.'));
  }
}

loadContributions();
loadPushes();
