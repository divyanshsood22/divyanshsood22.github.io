import { Suspense, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import Room, { CameraRig, FOCUS } from './Room';
import {
  EXPERIENCE,
  OBJECTS,
  PROJECTS,
  RESUME_URL,
  SOCIALS,
  UPI_ID,
  type RoomObjectId,
} from './data';
import {
  STATUS_COLORS,
  useActivityImage,
  useContributions,
  usePresence,
  type Activity,
  type Presence,
} from './presence';

const reduced =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Eq() {
  return (
    <span className="eq" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <i key={i} style={{ animationDelay: `${i * 0.14}s` }} />
      ))}
    </span>
  );
}

function ActivityHero({ a, kind }: { a: Activity; kind: string }) {
  const img = useActivityImage(a);
  const [broken, setBroken] = useState(false);
  const title =
    a.type === 2 ? a.details || a.name : a.type === 3 || a.type === 1 ? a.details || a.name : a.name;
  return (
    <div className="activity-hero">
      <div className="activity-poster">
        {img && !broken ? (
          <img src={img} alt="" onError={() => setBroken(true)} />
        ) : (
          <span className="poster-fallback">{(title || '?').trim().charAt(0).toUpperCase()}</span>
        )}
      </div>
      <div className="activity-meta">
        <span className="kicker">
          {kind} · live {a.type === 2 && a.name ? `· ${a.name}` : ''}
        </span>
        <h3>{title}</h3>
        {a.state && a.type === 2 && <p>{a.state}</p>}
        {a.assets?.large_text && a.type === 2 && <p className="dim">{a.assets.large_text}</p>}
        {a.type === 2 && <Eq />}
      </div>
    </div>
  );
}

function SponsorBody() {
  const [amount, setAmount] = useState(149);
  const [custom, setCustom] = useState('');
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const value = custom ? Math.max(1, parseInt(custom, 10) || 0) : amount;
  const upiLink = `upi://pay?pa=${UPI_ID}&pn=Divyansh%20Sood&am=${value}&cu=INR&tn=Portfolio%20sponsor`;
  useEffect(() => {
    QRCode.toDataURL(upiLink, { width: 360, margin: 1, color: { dark: '#06222e', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [upiLink]);
  const chips: [number, string][] = [
    [49, 'Supporter'],
    [149, 'Contributor'],
    [299, 'Builder'],
    [499, 'Patron'],
  ];
  return (
    <div>
      <p className="body-text">
        The tip jar on the table. Every rupee goes into building more things like this room.
      </p>
      <div className="chip-row">
        {chips.map(([v, label]) => (
          <button
            key={v}
            className={`amount-chip${!custom && amount === v ? ' is-on' : ''}`}
            onClick={() => {
              setAmount(v);
              setCustom('');
            }}
          >
            <strong>₹{v}</strong>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <input
        className="custom-input"
        inputMode="numeric"
        placeholder="Custom amount (₹)"
        value={custom}
        onChange={(e) => setCustom(e.target.value.replace(/[^0-9]/g, ''))}
      />
      <div className="qr-row">
        {qr && <img className="qr" src={qr} alt={`UPI QR for ₹${value}`} />}
        <div className="qr-side">
          <span className="kicker">Scan or tap</span>
          <strong className="qr-amount">₹{value}</strong>
          <button
            className="copy-pill"
            onClick={() => {
              navigator.clipboard?.writeText(UPI_ID).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
          >
            {copied ? 'Copied ✓' : UPI_ID}
          </button>
          <a className="cta" href={upiLink}>
            Pay with UPI app
          </a>
        </div>
      </div>
    </div>
  );
}

function PopupBody({
  id,
  presence,
  contributions,
}: {
  id: RoomObjectId;
  presence: Presence;
  contributions: number | null;
}) {
  const playing = presence.activities.find((a) => a.type === 0 || a.type === 5);
  const listening = presence.activities.find((a) => a.type === 2);
  const watching = presence.activities.find((a) => a.type === 3 || a.type === 1);

  switch (id) {
    case 'setup':
      return playing ? (
        <div>
          <ActivityHero a={playing} kind="Playing" />
          <p className="body-text">That’s the monitor glow you saw. The PC fans are doing their best.</p>
          <a className="cta ghost" href="https://steamcommunity.com/id/divyansh_5473" target="_blank" rel="noreferrer">
            Steam profile ↗
          </a>
        </div>
      ) : (
        <div>
          <p className="body-text big">Not playing right now.</p>
          <p className="body-text">
            The setup is idling — keyboard lit, chair empty. Check back when the monitor starts
            glowing properly.
          </p>
          <a className="cta ghost" href="https://steamcommunity.com/id/divyansh_5473" target="_blank" rel="noreferrer">
            Steam profile ↗
          </a>
        </div>
      );
    case 'music':
      return listening ? (
        <div>
          <ActivityHero a={listening} kind="Listening" />
          <p className="body-text">Vinyl’s spinning because this is on right now, live from Discord.</p>
        </div>
      ) : (
        <div>
          <p className="body-text big">Silence right now.</p>
          <p className="body-text">
            The record player is resting. When music starts, the vinyl spins and this card fills
            with the poster.
          </p>
        </div>
      );
    case 'tv':
      return watching ? (
        <ActivityHero a={watching} kind="Watching" />
      ) : (
        <div>
          <img className="popup-banner" src="projects/watchfolio.jpg" alt="Watchfolio" />
          <p className="body-text">
            Nothing on the TV right now — so here’s Watchfolio, my movie &amp; TV tracker. It
            knows what I’ll watch next before I do.
          </p>
          <a className="cta" href="https://sood-watchfolio.vercel.app/" target="_blank" rel="noreferrer">
            Open Watchfolio ↗
          </a>
        </div>
      );
    case 'laptop':
      return (
        <div>
          <div className="stat-row">
            <div className="stat">
              <strong>{contributions ?? '—'}</strong>
              <span>GitHub contributions, last year</span>
            </div>
            <div className="stat">
              <strong>8</strong>
              <span>projects on the shelf</span>
            </div>
            <div className="stat">
              <strong>’28</strong>
              <span>BTech CSE, Graphic Era</span>
            </div>
          </div>
          <p className="body-text">
            This is where the building happens — full-stack products, community tools, and
            occasionally a portfolio that is literally a room.
          </p>
          <a className="cta ghost" href="https://github.com/divyanshsood22" target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
        </div>
      );
    case 'projects':
      return (
        <div className="project-grid">
          {PROJECTS.map((p) => (
            <a key={p.name} className="project-card" href={p.href} target="_blank" rel="noreferrer">
              <img src={p.img} alt={p.name} loading="lazy" />
              <div>
                <strong>
                  {p.name} <span>{p.tag}</span>
                </strong>
                <p>{p.desc}</p>
              </div>
            </a>
          ))}
        </div>
      );
    case 'experience':
      return (
        <div className="exp-list">
          {EXPERIENCE.map((e) => (
            <div key={e.role + e.org} className="exp-item">
              <strong>{e.role}</strong>
              <span className="exp-org">{e.org}</span>
              <p>{e.note}</p>
            </div>
          ))}
        </div>
      );
    case 'resume':
      return (
        <div>
          <p className="body-text big">Fresh off the desk.</p>
          <p className="body-text">
            This button always serves the latest released PDF from my resume repo — it rebuilds
            itself on every push, so it’s never stale.
          </p>
          <a className="cta" href={RESUME_URL}>
            Download resume ↓
          </a>
        </div>
      );
    case 'sponsor':
      return <SponsorBody />;
    case 'about':
      return (
        <div>
          <div className="about-head">
            <img src="avatar.jpg" alt="Divyansh Sood" />
            <div>
              <h3>Divyansh Sood</h3>
              <p>
                <span
                  className="status-dot inline"
                  style={{ background: STATUS_COLORS[presence.status] }}
                />
                {presence.status === 'dnd' ? 'Do not disturb' : presence.status} · Palampur, India
              </p>
            </div>
          </div>
          <p className="body-text">
            Developer &amp; community builder. Co-founder at DruVeda, BTech CSE ’28 at Graphic Era
            University, Dehradun. I ship products people open every day — and this page is alive:
            what I’m playing, hearing and building, right now.
          </p>
          <div className="social-row">
            {SOCIALS.map((s) => (
              <a key={s.name} href={s.href} target="_blank" rel="noreferrer">
                {s.name} ↗
              </a>
            ))}
          </div>
        </div>
      );
    case 'cat':
      return (
        <div>
          <p className="body-text big">Exploring, Thinking, Sleeping</p>
          <p className="body-text">
            {presence.activities.length === 0
              ? 'No live activity right now — the cat has claimed the sofa. Back soon.'
              : 'The cat is supervising. It does not code, but it has strong opinions on design.'}
          </p>
        </div>
      );
  }
}

const TITLES: Record<RoomObjectId, string> = {
  setup: 'The setup',
  music: 'Now playing',
  laptop: 'The laptop',
  projects: 'The shelf — projects',
  experience: 'The corkboard — experience',
  resume: 'Resume',
  sponsor: 'Tip jar',
  tv: 'The TV',
  about: 'About me',
  cat: 'The cat',
};

export default function App() {
  const presence = usePresence();
  const contributions = useContributions();
  const [selected, setSelected] = useState<RoomObjectId | null>(() => {
    const open = new URLSearchParams(window.location.search).get('open');
    return OBJECTS.some((o) => o.id === open) ? (open as RoomObjectId) : null;
  });
  const [mobile, setMobile] = useState(() => window.innerWidth < 760);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onResize = () => setMobile(window.innerWidth < 760);
    window.addEventListener('resize', onResize);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const focus = useMemo(() => (selected ? FOCUS[selected] : FOCUS.home), [selected]);
  const statusLabel =
    presence.status === 'dnd' ? 'do not disturb' : presence.status;

  return (
    <div className="app">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: FOCUS.home.cam, fov: 38, near: 0.1, far: 80 }}
        gl={{ antialias: true }}
        onCreated={() => setReady(true)}
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={['#04101a']} />
        <fog attach="fog" args={['#04101a', 26, 46]} />
        <Suspense fallback={null}>
          <Room presence={presence} selected={selected} onSelect={setSelected} />
        </Suspense>
        <CameraRig focus={focus} mobile={mobile} />
      </Canvas>

      <div className="vignette" aria-hidden="true" />

      <AnimatePresence>
        {!ready && (
          <motion.div className="loader" exit={{ opacity: 0 }}>
            <span className="loader-dot" />
            <p>warming up the room…</p>
          </motion.div>
        )}
      </AnimatePresence>

      <header className="overlay-top">
        <div className="brand">
          <img src="avatar.jpg" alt="" />
          <span
            className="status-dot brand-dot"
            style={{ background: STATUS_COLORS[presence.status] }}
            title={statusLabel}
          />
          <div>
            <h1>Divyansh Sood</h1>
            <p>
              {statusLabel} · developer &amp; community builder
            </p>
          </div>
        </div>
        <p className="hint">click things in the room — everything does something</p>
      </header>

      <nav className="hint-bar" aria-label="Room objects">
        {OBJECTS.map((o) => (
          <button
            key={o.id}
            className={selected === o.id ? 'is-on' : ''}
            onClick={() => setSelected(selected === o.id ? null : o.id)}
          >
            <strong>{o.label}</strong>
            <span>{o.hint}</span>
          </button>
        ))}
      </nav>

      <AnimatePresence>
        {selected && (
          <motion.aside
            key={selected}
            className="popup"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: mobile ? 0 : 56, y: mobile ? 64 : 0 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: mobile ? 0 : 40, y: mobile ? 48 : 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 28 }}
            role="dialog"
            aria-label={TITLES[selected]}
          >
            <div className="popup-head">
              <h2>{TITLES[selected]}</h2>
              <button className="close" onClick={() => setSelected(null)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="popup-scroll">
              <PopupBody id={selected} presence={presence} contributions={contributions} />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
