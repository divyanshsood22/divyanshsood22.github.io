import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { AnimatePresence, motion } from 'motion/react';
import * as THREE from 'three';
import Room, { FirstPerson } from './Room';
import type { CatState } from './characters';
import { EXPERIENCE, OBJECTS, PROJECTS, RESUME_URL, SOCIALS, UPI_ID, type RoomObjectId } from './data';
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
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} style={{ animationDelay: `${i * 0.13}s` }} />
      ))}
    </span>
  );
}

function ActivityHero({ a, kind }: { a: Activity; kind: string }) {
  const img = useActivityImage(a);
  const [broken, setBroken] = useState(false);
  const title = a.type === 0 || a.type === 5 ? a.name : a.details || a.name;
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
          {kind} — live{a.type === 2 && a.name ? ` on ${a.name}` : ''}
        </span>
        <h3>{title}</h3>
        {a.state && a.type === 2 && <p className="activity-sub">{a.state}</p>}
        {a.assets?.large_text && a.type === 2 && <p className="activity-dim">{a.assets.large_text}</p>}
        {a.type === 2 && <Eq />}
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
          <p className="body-text">
            That is the glow on the main monitor. The cat may or may not be supervising from the
            desk — check the keyboard.
          </p>
          <a className="text-link" href="https://steamcommunity.com/id/divyansh_5473" target="_blank" rel="noreferrer">
            Steam profile <span>↗</span>
          </a>
        </div>
      ) : (
        <div>
          <p className="lede">Not playing right now.</p>
          <p className="body-text">
            The desk is quiet — light bar on, chair empty. When a game starts, its real logo
            appears on the monitor and here.
          </p>
          <a className="text-link" href="https://steamcommunity.com/id/divyansh_5473" target="_blank" rel="noreferrer">
            Steam profile <span>↗</span>
          </a>
        </div>
      );
    case 'music':
      return listening ? (
        <div>
          <ActivityHero a={listening} kind="Listening" />
          <p className="body-text">The vinyl is spinning because this is on right now, live.</p>
        </div>
      ) : (
        <div>
          <p className="lede">Silence, for now.</p>
          <p className="body-text">
            The record player is resting. When music starts, the vinyl turns and the poster lands
            here.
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
            Nothing on the television at the moment — so, Watchfolio: my film and series tracker,
            which usually knows what I will watch next before I do.
          </p>
          <a className="cta" href="https://sood-watchfolio.vercel.app/" target="_blank" rel="noreferrer">
            Open Watchfolio
          </a>
        </div>
      );
    case 'laptop':
      return (
        <div>
          <div className="stat-row">
            <div className="stat">
              <strong>{contributions ?? '—'}</strong>
              <span>GitHub contributions<br />in the last year</span>
            </div>
            <div className="stat">
              <strong>8</strong>
              <span>projects<br />on the shelf</span>
            </div>
            <div className="stat">
              <strong>’28</strong>
              <span>BTech CSE<br />Graphic Era</span>
            </div>
          </div>
          <p className="body-text">
            Where the building happens — full-stack products, community tools, and occasionally a
            portfolio you can walk around inside.
          </p>
          <a className="text-link" href="https://github.com/divyanshsood22" target="_blank" rel="noreferrer">
            GitHub <span>↗</span>
          </a>
        </div>
      );
    case 'projects':
      return (
        <div className="project-list">
          {PROJECTS.map((p, i) => (
            <a key={p.name} className="project-row" href={p.href} target="_blank" rel="noreferrer">
              <span className="project-no">{String(i + 1).padStart(2, '0')}</span>
              <img src={p.img} alt="" loading="lazy" />
              <span className="project-text">
                <strong>
                  {p.name} <em>{p.tag}</em>
                </strong>
                <span>{p.desc}</span>
              </span>
              <span className="project-arrow">↗</span>
            </a>
          ))}
        </div>
      );
    case 'experience':
      return (
        <div className="exp-list">
          {EXPERIENCE.map((e) => (
            <div key={e.role + e.org} className="exp-item">
              <div className="exp-head">
                <strong>{e.role}</strong>
                <span>{e.org}</span>
              </div>
              <p>{e.note}</p>
            </div>
          ))}
        </div>
      );
    case 'resume':
      return (
        <div>
          <p className="lede">Fresh off the desk.</p>
          <p className="body-text">
            This always serves the latest released PDF from the resume repository — it rebuilds
            itself on every push, so it is never out of date.
          </p>
          <a className="cta" href={RESUME_URL}>
            Download resume
          </a>
        </div>
      );
    case 'sponsor':
      return (
        <div className="sponsor-body">
          <img className="sponsor-qr" src="payment-qr.png" alt={`UPI QR code for ${UPI_ID}`} />
          <p className="sponsor-id">{UPI_ID}</p>
          <p className="body-text centre">
            Scan with any UPI app. Every contribution goes into building more things like this
            room.
          </p>
        </div>
      );
    case 'about':
      return (
        <div>
          <div className="about-head">
            <img src="avatar.jpg" alt="Divyansh Sood" />
            <div>
              <h3>Divyansh Sood</h3>
              <p>
                <span className="status-dot" style={{ background: STATUS_COLORS[presence.status] }} />
                {presence.status === 'dnd' ? 'Do not disturb' : presence.status} · Palampur, India
              </p>
            </div>
          </div>
          <p className="body-text">
            Developer and community builder. Co-founder at DruVeda, BTech CSE ’28 at Graphic Era
            University, Dehradun. I ship products people open every day — and this apartment is
            alive with what I am playing, hearing and building, right now.
          </p>
          <p className="body-text dim">
            The brass medallions on the cabinet by the door lead to the rest of me.
          </p>
          <div className="social-row">
            {SOCIALS.map((s) => (
              <a key={s.name} href={s.href} target="_blank" rel="noreferrer">
                {s.name} <span>↗</span>
              </a>
            ))}
          </div>
        </div>
      );
    case 'cat': {
      const lines: Record<string, [string, string]> = {
        online: ['Awake and on duty.', 'Divyansh is online, so the cat is sitting up, supervising the apartment.'],
        dnd: ['Busy. Do not disturb.', 'The cat has taken the desk and is typing with great seriousness.'],
        idle: ['Watching the city.', 'Idle — the cat is on the window seat, thinking about birds.'],
        offline: ['Exploring, thinking, sleeping.', 'Offline. The cat has claimed the sofa. Back soon.'],
      };
      const [head, sub] = lines[presence.status] || lines.offline;
      return (
        <div>
          <p className="lede">{head}</p>
          <p className="body-text">{sub}</p>
          <p className="body-text dim">
            She follows Divyansh’s Discord status around the apartment — awake, busy, daydreaming
            or asleep.
          </p>
        </div>
      );
    }
    case 'kairo':
      return (
        <div>
          <p className="lede">Hello, I’m Kairo.</p>
          <p className="body-text">
            I keep this apartment — and Divyansh’s calendar, code and questionable ideas — in
            order. Make yourself at home: drag to look around, walk with W A S D, and touch
            anything that catches your eye. Everything here does something.
          </p>
          <p className="body-text dim">
            The cat’s mood is Divyansh’s live Discord status. The clock keeps Delhi time. The
            medallions by the door are his socials.
          </p>
        </div>
      );
  }
}

const TITLES: Record<RoomObjectId, [string, string]> = {
  setup: ['The desk', 'what I’m playing'],
  music: ['The record player', 'what I’m hearing'],
  laptop: ['The laptop', 'coding, lately'],
  projects: ['The library', 'things I have shipped'],
  experience: ['The gallery', 'roles so far'],
  resume: ['Resume', 'always the latest'],
  sponsor: ['Sponsor', 'thank you'],
  tv: ['The television', 'what I’m watching'],
  about: ['About', 'the resident'],
  cat: ['The cat', 'head of household'],
  kairo: ['Kairo', 'house companion'],
};

function usePortrait() {
  const [portrait, setPortrait] = useState(
    () => window.innerHeight > window.innerWidth && window.matchMedia('(pointer: coarse)').matches,
  );
  useEffect(() => {
    const on = () =>
      setPortrait(
        window.innerHeight > window.innerWidth && window.matchMedia('(pointer: coarse)').matches,
      );
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);
  return portrait;
}

function RotateScreen() {
  return (
    <div className="rotate-screen">
      <img src="logo.svg" alt="" className="rotate-logo" />
      <div className="rotate-phone" aria-hidden="true">
        <span />
      </div>
      <h1>Divyansh Sood</h1>
      <p>
        This apartment is best entered sideways.
        <br />
        Rotate your phone to landscape.
      </p>
    </div>
  );
}

function Joystick({ joyRef }: { joyRef: React.MutableRefObject<{ x: number; y: number }> }) {
  const base = useRef<HTMLDivElement>(null!);
  const knob = useRef<HTMLDivElement>(null!);
  const active = useRef<number | null>(null);
  const handle = (e: React.PointerEvent) => {
    const rect = base.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = (e.clientX - cx) / (rect.width / 2);
    let dy = (e.clientY - cy) / (rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    joyRef.current = { x: dx, y: dy };
    knob.current.style.transform = `translate(${dx * 30}px, ${dy * 30}px)`;
  };
  return (
    <div
      ref={base}
      className="joystick"
      aria-label="Walk"
      onPointerDown={(e) => {
        active.current = e.pointerId;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        handle(e);
        window.dispatchEvent(new CustomEvent('room-interacted'));
      }}
      onPointerMove={(e) => active.current === e.pointerId && handle(e)}
      onPointerUp={() => {
        active.current = null;
        joyRef.current = { x: 0, y: 0 };
        knob.current.style.transform = '';
      }}
      onPointerCancel={() => {
        active.current = null;
        joyRef.current = { x: 0, y: 0 };
        knob.current.style.transform = '';
      }}
    >
      <div ref={knob} className="joystick-knob" />
    </div>
  );
}

export default function App() {
  const presence = usePresence();
  const contributions = useContributions();
  const portrait = usePortrait();
  const params = new URLSearchParams(window.location.search);
  const [selected, setSelected] = useState<RoomObjectId | null>(() => {
    const open = params.get('open');
    return OBJECTS.some((o) => o.id === open) ? (open as RoomObjectId) : null;
  });
  const [ready, setReady] = useState(false);
  const [greet, setGreet] = useState(() => !params.has('view') && !params.has('open'));
  const [hint, setHint] = useState(true);
  const joyRef = useRef({ x: 0, y: 0 });
  const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  const catOverride = params.get('cat') as CatState | null;
  const catState: CatState =
    catOverride && ['online', 'dnd', 'idle', 'offline'].includes(catOverride)
      ? catOverride
      : (presence.status as CatState);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    const interacted = () => {
      setHint(false);
      setTimeout(() => setGreet(false), 2600);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('room-interacted', interacted);
    const greetTimer = setTimeout(() => setGreet(false), params.has('greet') ? 60000 : 11000);
    const hintTimer = setTimeout(() => setHint(false), 9000);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('room-interacted', interacted);
      clearTimeout(greetTimer);
      clearTimeout(hintTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (portrait) return <RotateScreen />;

  return (
    <div className="app">
      <Canvas
        shadows="soft"
        dpr={[1, 1.75]}
        camera={{ position: [3.65, 1.62, 3.4], fov: 58, near: 0.05, far: 60 }}
        gl={{ antialias: true }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
          setReady(true);
        }}
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={['#191410']} />
        <Suspense fallback={null}>
          <Room
            presence={presence}
            onSelect={setSelected}
            onSocial={(href) => window.open(href, '_blank', 'noopener')}
            catState={catState}
            kairoWaving={greet}
          />
        </Suspense>
        <FirstPerson locked={!!selected} joyRef={joyRef} />
      </Canvas>

      <div className="vignette" aria-hidden="true" />

      <AnimatePresence>
        {!ready && (
          <motion.div className="loader" exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
            <img src="logo.svg" alt="" />
            <div className="loader-line">
              <span />
            </div>
            <p>Divyansh Sood</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kairo's greeting */}
      <AnimatePresence>
        {greet && ready && !selected && (
          <motion.button
            className="greeting"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.5 }}
            onClick={() => setSelected('kairo')}
          >
            <strong>Hello, I’m Kairo.</strong>
            <span>Make yourself at home — everything in here does something.</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* controls hint, fades after first interaction */}
      <AnimatePresence>
        {hint && ready && !selected && (
          <motion.p
            className="controls-hint"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 1.1, duration: 0.8 }}
          >
            {isTouch ? 'Drag to look · joystick to walk · tap things' : 'Drag to look · W A S D to walk · click things'}
          </motion.p>
        )}
      </AnimatePresence>

      {isTouch && !selected && <Joystick joyRef={joyRef} />}

      <AnimatePresence>
        {selected && (
          <motion.div
            className="popup-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
          >
            <motion.aside
              key={selected}
              className="popup"
              initial={reduced ? { opacity: 0 } : { opacity: 0, x: 44 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: 32 }}
              transition={{ type: 'spring', stiffness: 230, damping: 30 }}
              role="dialog"
              aria-label={TITLES[selected][0]}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="popup-head">
                <div>
                  <span className="kicker">{TITLES[selected][1]}</span>
                  <h2>{TITLES[selected][0]}</h2>
                </div>
                <button className="close" onClick={() => setSelected(null)} aria-label="Close">
                  ×
                </button>
              </div>
              <div className="popup-rule" />
              <div className="popup-scroll">
                <PopupBody id={selected} presence={presence} contributions={contributions} />
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
