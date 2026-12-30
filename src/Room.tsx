import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, RoundedBox, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import type { RoomObjectId } from './data';
import { STATUS_COLORS, type Presence } from './presence';

export type Focus = { cam: [number, number, number]; look: [number, number, number] };

export const FOCUS: Record<RoomObjectId | 'home', Focus> = {
  home: { cam: [9.2, 6.9, 10.8], look: [-0.5, 1.05, -0.7] },
  setup: { cam: [7.6, 4.4, 3.4], look: [4.4, 1.5, -3.4] },
  music: { cam: [5.6, 3.6, 6.4], look: [3.1, 1.1, 1.6] },
  laptop: { cam: [2.6, 4.6, 7.6], look: [-1.6, 1.0, 1.7] },
  projects: { cam: [-0.1, 4.5, 5.8], look: [-6.2, 1.9, -1.4] },
  experience: { cam: [-2.2, 4.0, 3.8], look: [-5.0, 2.9, -4.7] },
  resume: { cam: [3.4, 4.8, 5.6], look: [0.4, 0.8, 0.1] },
  sponsor: { cam: [3.8, 4.2, 6.2], look: [0.9, 0.9, 0.5] },
  tv: { cam: [1.8, 3.8, 4.4], look: [-0.7, 2.7, -4.8] },
  about: { cam: [-0.6, 4.0, 3.4], look: [-3.3, 3.0, -4.8] },
  cat: { cam: [3.4, 3.6, 7.4], look: [0.2, 0.5, 3.1] },
};

const reduced =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- helpers ---------- */

function M({
  color,
  rough = 0.85,
  metal = 0,
  emissive,
  emissiveIntensity = 1,
  transparent,
  opacity,
}: {
  color: string;
  rough?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}) {
  return (
    <meshStandardMaterial
      color={color}
      roughness={rough}
      metalness={metal}
      emissive={emissive || '#000000'}
      emissiveIntensity={emissive ? emissiveIntensity : 0}
      transparent={transparent}
      opacity={opacity}
    />
  );
}

function Box({
  p,
  s,
  c,
  r,
  rough,
  metal,
  emissive,
  ei,
  radius = 0.03,
  shadow = true,
}: {
  p: [number, number, number];
  s: [number, number, number];
  c: string;
  r?: [number, number, number];
  rough?: number;
  metal?: number;
  emissive?: string;
  ei?: number;
  radius?: number;
  shadow?: boolean;
}) {
  return (
    <RoundedBox
      position={p}
      args={s}
      radius={Math.min(radius, Math.min(...s) / 2.01)}
      smoothness={3}
      rotation={r}
      castShadow={shadow}
      receiveShadow
    >
      <M color={c} rough={rough} metal={metal} emissive={emissive} emissiveIntensity={ei} />
    </RoundedBox>
  );
}

function Cyl({
  p,
  rt,
  rb,
  h,
  c,
  r,
  rough,
  metal,
  emissive,
  ei,
  seg = 24,
}: {
  p: [number, number, number];
  rt: number;
  rb?: number;
  h: number;
  c: string;
  r?: [number, number, number];
  rough?: number;
  metal?: number;
  emissive?: string;
  ei?: number;
  seg?: number;
}) {
  return (
    <mesh position={p} rotation={r} castShadow receiveShadow>
      <cylinderGeometry args={[rt, rb ?? rt, h, seg]} />
      <M color={c} rough={rough} metal={metal} emissive={emissive} emissiveIntensity={ei} />
    </mesh>
  );
}

function Sph({
  p,
  rad,
  c,
  scale,
  rough,
  emissive,
  ei,
}: {
  p: [number, number, number];
  rad: number;
  c: string;
  scale?: [number, number, number];
  rough?: number;
  emissive?: string;
  ei?: number;
}) {
  return (
    <mesh position={p} scale={scale} castShadow receiveShadow>
      <sphereGeometry args={[rad, 28, 22]} />
      <M color={c} rough={rough} emissive={emissive} emissiveIntensity={ei} />
    </mesh>
  );
}

/* clickable wrapper: hover lift + glow ring + label chip */
function Hot({
  id,
  label,
  labelPos,
  selected,
  hovered,
  setHovered,
  onSelect,
  children,
}: {
  id: RoomObjectId;
  label: string;
  labelPos: [number, number, number];
  selected: RoomObjectId | null;
  hovered: RoomObjectId | null;
  setHovered: (id: RoomObjectId | null) => void;
  onSelect: (id: RoomObjectId) => void;
  children: ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const isHover = hovered === id;
  const isSel = selected === id;
  useFrame((_, dt) => {
    if (!ref.current) return;
    const target = isHover && !reduced ? 0.07 : 0;
    ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, target, 10, dt);
  });
  return (
    <group
      ref={ref}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(null);
        document.body.style.cursor = '';
      }}
    >
      {children}
      <Html position={labelPos} center zIndexRange={[15, 0]} wrapperClass="label-wrap">
        <span className={`obj-label${isHover || isSel ? ' is-active' : ''}`}>{label}</span>
      </Html>
    </group>
  );
}

/* ---------- camera rig ---------- */

export function CameraRig({ focus, mobile }: { focus: Focus; mobile: boolean }) {
  const { camera, pointer } = useThree();
  const look = useRef(new THREE.Vector3(...FOCUS.home.look));
  const camPos = useMemo(() => new THREE.Vector3(), []);
  const lookPos = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    const scale = mobile ? 1.72 : 1;
    camPos.set(focus.cam[0] * scale, focus.cam[1] * (mobile ? 1.55 : 1), focus.cam[2] * scale);
    if (!reduced) {
      camPos.x += pointer.x * 0.55;
      camPos.y += pointer.y * 0.3;
      camPos.y += Math.sin(state.clock.elapsedTime * 0.35) * 0.05;
    }
    camera.position.x = THREE.MathUtils.damp(camera.position.x, camPos.x, 2.4, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, camPos.y, 2.4, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, camPos.z, 2.4, dt);
    lookPos.set(...focus.look);
    look.current.x = THREE.MathUtils.damp(look.current.x, lookPos.x, 2.6, dt);
    look.current.y = THREE.MathUtils.damp(look.current.y, lookPos.y, 2.6, dt);
    look.current.z = THREE.MathUtils.damp(look.current.z, lookPos.z, 2.6, dt);
    camera.lookAt(look.current);
  });
  return null;
}

/* ---------- procedural textures ---------- */

function canvasTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function useTextures() {
  return useMemo(() => {
    const floor = canvasTexture((g, w, h) => {
      g.fillStyle = '#6b4a33';
      g.fillRect(0, 0, w, h);
      const rows = 8;
      for (let i = 0; i < rows; i++) {
        const y = (h / rows) * i;
        g.fillStyle = ['#75543a', '#654631', '#7d5a3e', '#5f4130'][i % 4];
        g.fillRect(0, y, w, h / rows - 2);
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(0, y + h / rows - 2, w, 2);
        g.fillRect(((i * 197) % w), y, 2, h / rows - 2);
        for (let k = 0; k < 26; k++) {
          g.strokeStyle = `rgba(40,22,12,${0.05 + Math.random() * 0.08})`;
          g.beginPath();
          const yy = y + Math.random() * (h / rows - 4);
          g.moveTo(0, yy);
          g.bezierCurveTo(w * 0.3, yy + 3, w * 0.7, yy - 3, w, yy);
          g.stroke();
        }
      }
    });
    floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
    floor.repeat.set(2.2, 1.6);

    const rug = canvasTexture((g, w, h) => {
      g.fillStyle = '#12303e';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#22d3ee';
      g.globalAlpha = 0.5;
      g.lineWidth = 5;
      g.strokeRect(22, 22, w - 44, h - 44);
      g.globalAlpha = 0.28;
      g.strokeRect(46, 46, w - 92, h - 92);
      g.globalAlpha = 0.16;
      for (let x = 70; x < w - 60; x += 44)
        for (let y = 70; y < h - 60; y += 44) {
          g.beginPath();
          g.moveTo(x, y - 13);
          g.lineTo(x + 13, y);
          g.lineTo(x, y + 13);
          g.lineTo(x - 13, y);
          g.closePath();
          g.stroke();
        }
      g.globalAlpha = 1;
    }, 640, 448);

    const code = canvasTexture((g, w, h) => {
      g.fillStyle = '#0a1620';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0e2231';
      g.fillRect(0, 0, w, 34);
      ['#f23f43', '#f0b232', '#23a55a'].forEach((col, i) => {
        g.fillStyle = col;
        g.beginPath();
        g.arc(22 + i * 24, 17, 6, 0, 7);
        g.fill();
      });
      const cols = ['#22d3ee', '#7dd3fc', '#a5f3fc', '#f0abfc', '#fde68a', '#94a3b8'];
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let line = 0; line < 17; line++) {
        let x = 26 + (line % 4) * 26;
        const y = 58 + line * 24;
        const segs = 2 + Math.floor(rnd() * 4);
        for (let s = 0; s < segs; s++) {
          const len = 34 + rnd() * 110;
          g.fillStyle = cols[Math.floor(rnd() * cols.length)];
          g.globalAlpha = 0.55 + rnd() * 0.45;
          g.beginPath();
          g.roundRect(x, y, Math.min(len, w - x - 18), 9, 4);
          g.fill();
          x += len + 16;
          if (x > w - 70) break;
        }
      }
      g.globalAlpha = 1;
    }, 512, 448);

    const gameScreen = canvasTexture((g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#062a3a');
      grad.addColorStop(0.6, '#0a4a63');
      grad.addColorStop(1, '#22d3ee');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 90; i++) g.fillRect(Math.random() * w, Math.random() * h * 0.55, 2, 2);
      g.fillStyle = '#04121c';
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h * 0.72);
      g.lineTo(w * 0.3, h * 0.52);
      g.lineTo(w * 0.52, h * 0.74);
      g.lineTo(w * 0.74, h * 0.56);
      g.lineTo(w, h * 0.78);
      g.lineTo(w, h);
      g.fill();
      g.fillStyle = 'rgba(165,243,252,.95)';
      g.beginPath();
      g.arc(w * 0.78, h * 0.24, 26, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(4,18,28,.85)';
      g.fillRect(18, h - 44, 150, 10);
      g.fillStyle = '#22d3ee';
      g.fillRect(18, h - 44, 104, 10);
    }, 640, 400);

    const tvScreen = canvasTexture((g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1b1035');
      grad.addColorStop(0.55, '#3b1d5e');
      grad.addColorStop(1, '#0e7490');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.92)';
      g.font = '700 54px system-ui, sans-serif';
      g.fillText('Watchfolio', 42, h - 88);
      g.font = '400 25px system-ui, sans-serif';
      g.fillStyle = 'rgba(207,250,254,.85)';
      g.fillText('tonight’s pick, tracked.', 44, h - 48);
      g.fillStyle = 'rgba(255,255,255,.16)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.roundRect(42 + i * 118, 44, 96, 140, 10);
        g.fill();
      }
    }, 640, 360);

    const cork = canvasTexture((g, w, h) => {
      g.fillStyle = '#9a6b43';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = `rgba(${60 + Math.random() * 90},${38 + Math.random() * 55},20,${Math.random() * 0.35})`;
        g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
      const notes: [number, number, number, string][] = [
        [36, 40, -0.06, '#fef9c3'],
        [196, 30, 0.05, '#cffafe'],
        [352, 48, -0.03, '#fce7f3'],
        [70, 196, 0.04, '#dcfce7'],
        [238, 186, -0.05, '#fef9c3'],
        [386, 204, 0.06, '#e0e7ff'],
      ];
      notes.forEach(([x, y, rot, col]) => {
        g.save();
        g.translate(x + 55, y + 55);
        g.rotate(rot);
        g.fillStyle = col;
        g.shadowColor = 'rgba(0,0,0,.35)';
        g.shadowBlur = 8;
        g.shadowOffsetY = 4;
        g.fillRect(-55, -55, 110, 110);
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(30,41,59,.55)';
        for (let l = 0; l < 4; l++) g.fillRect(-40, -30 + l * 20, 52 + ((l * 37) % 30), 6);
        g.fillStyle = '#e11d48';
        g.beginPath();
        g.arc(0, -46, 7, 0, 7);
        g.fill();
        g.restore();
      });
    });

    const art = canvasTexture((g, w, h) => {
      const grad = g.createLinearGradient(0, h, w, 0);
      grad.addColorStop(0, '#082f3f');
      grad.addColorStop(1, '#155e75');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(103,232,249,.8)';
      g.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const y = h * 0.72 - i * 26 + Math.sin(x / 46 + i) * 15;
          x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.globalAlpha = 0.25 + i * 0.1;
        g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(w * 0.72, h * 0.26, 30, 0, 7);
      g.fill();
    }, 400, 500);

    const night = canvasTexture((g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.7, '#0c2438');
      grad.addColorStop(1, '#164e63');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 170; i++) {
        g.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
        const s = Math.random() < 0.08 ? 3 : 1.6;
        g.fillRect(Math.random() * w, Math.random() * h * 0.85, s, s);
      }
      g.fillStyle = '#fef3c7';
      g.beginPath();
      g.arc(w * 0.76, h * 0.22, 30, 0, 7);
      g.fill();
      g.fillStyle = '#0a1e30';
      g.beginPath();
      g.arc(w * 0.76 + 14, h * 0.22 - 8, 26, 0, 7);
      g.fill();
      g.fillStyle = '#04121c';
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h * 0.82);
      g.lineTo(w * 0.35, h * 0.68);
      g.lineTo(w * 0.62, h * 0.84);
      g.lineTo(w, h * 0.72);
      g.lineTo(w, h);
      g.fill();
    }, 448, 560);

    const avatarTex = new THREE.TextureLoader().load('avatar.jpg');
    avatarTex.colorSpace = THREE.SRGBColorSpace;

    return { floor, rug, code, gameScreen, tvScreen, cork, art, night, avatarTex };
  }, []);
}

/* ---------- small animated bits ---------- */

function Dust({ dim }: { dim: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 140;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = -6 + Math.random() * 12;
      pos[i * 3 + 1] = 0.4 + Math.random() * 4.2;
      pos[i * 3 + 2] = -4.4 + Math.random() * 8;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  useFrame((state) => {
    if (ref.current && !reduced) {
      ref.current.rotation.y = state.clock.elapsedTime * 0.012;
      ref.current.position.y = Math.sin(state.clock.elapsedTime * 0.18) * 0.08;
    }
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial
        size={0.035}
        color="#fde68a"
        transparent
        opacity={dim ? 0.12 : 0.4}
        depthWrite={false}
      />
    </points>
  );
}

function Steam({ p }: { p: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current || reduced) return;
    const t = state.clock.elapsedTime;
    ref.current.children.forEach((c, i) => {
      const ph = (t * 0.35 + i / 3) % 1;
      c.position.y = ph * 0.42;
      c.position.x = Math.sin((ph * 5 + i * 2)) * 0.035;
      const s = 0.5 + ph * 1.1;
      c.scale.set(s, s, s);
      ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.32 * (1 - ph);
    });
  });
  return (
    <group position={p} ref={ref}>
      {[0, 1, 2].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.045, 12, 10]} />
          <meshStandardMaterial color="#e2e8f0" transparent opacity={0.25} roughness={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Plant({ p, s = 1 }: { p: [number, number, number]; s?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current && !reduced)
      ref.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.9) * 0.035;
  });
  const leaves = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        a: (i / 9) * Math.PI * 2,
        tilt: 0.45 + (i % 3) * 0.22,
        len: 0.62 + (i % 4) * 0.14,
        col: ['#15803d', '#16a34a', '#22c55e', '#166534'][i % 4],
      })),
    [],
  );
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 0.26, 0]} rt={0.3} rb={0.23} h={0.52} c="#b45309" rough={0.9} />
      <Cyl p={[0, 0.53, 0]} rt={0.32} h={0.07} c="#92400e" rough={0.9} />
      <group ref={ref} position={[0, 0.55, 0]}>
        {leaves.map((l, i) => (
          <group key={i} rotation={[0, l.a, 0]}>
            <mesh position={[0.2, l.len / 2, 0]} rotation={[0, 0, -l.tilt]} castShadow>
              <coneGeometry args={[0.09, l.len, 8]} />
              <M color={l.col} rough={0.7} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function Clock({ p, r }: { p: [number, number, number]; r: [number, number, number] }) {
  const hour = useRef<THREE.Group>(null);
  const min = useRef<THREE.Group>(null);
  const sec = useRef<THREE.Group>(null);
  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    if (sec.current) sec.current.rotation.z = -(s / 60) * Math.PI * 2;
    if (min.current) min.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (hour.current) hour.current.rotation.z = -(h / 12) * Math.PI * 2;
  });
  return (
    <group position={p} rotation={r}>
      <Cyl p={[0, 0, 0]} rt={0.42} h={0.07} c="#0f2a3a" r={[Math.PI / 2, 0, 0]} />
      <Cyl p={[0, 0, 0.045]} rt={0.37} h={0.02} c="#f8fafc" r={[Math.PI / 2, 0, 0]} />
      {Array.from({ length: 12 }, (_, i) => (
        <Box
          key={i}
          p={[Math.sin((i / 12) * Math.PI * 2) * 0.31, Math.cos((i / 12) * Math.PI * 2) * 0.31, 0.06]}
          s={[0.025, i % 3 === 0 ? 0.08 : 0.045, 0.012]}
          c="#164e63"
          r={[0, 0, -(i / 12) * Math.PI * 2]}
          shadow={false}
        />
      ))}
      <group ref={hour} position={[0, 0, 0.07]}>
        <Box p={[0, 0.1, 0]} s={[0.045, 0.22, 0.014]} c="#0f2a3a" shadow={false} />
      </group>
      <group ref={min} position={[0, 0, 0.08]}>
        <Box p={[0, 0.15, 0]} s={[0.032, 0.32, 0.014]} c="#0f2a3a" shadow={false} />
      </group>
      <group ref={sec} position={[0, 0, 0.09]}>
        <Box p={[0, 0.14, 0]} s={[0.014, 0.34, 0.01]} c="#22d3ee" shadow={false} />
      </group>
      <Sph p={[0, 0, 0.1]} rad={0.035} c="#164e63" />
    </group>
  );
}

function Cat({ sleeping }: { sleeping: boolean }) {
  const body = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (body.current && !reduced) {
      const b = 1 + Math.sin(t * 1.5) * 0.028;
      body.current.scale.set(b, 1 + Math.sin(t * 1.5) * 0.05, b);
    }
    if (tail.current && !reduced)
      tail.current.rotation.y = Math.sin(t * (sleeping ? 0.7 : 2.2)) * (sleeping ? 0.18 : 0.5);
  });
  const fur = '#f59e0b';
  const furDark = '#d97706';
  return (
    <group>
      <group ref={body}>
        <Sph p={[0, 0.2, 0]} rad={0.34} c={fur} scale={[1.25, 0.62, 1]} rough={0.95} />
        <Sph p={[0.34, 0.26, 0.1]} rad={0.21} c={fur} scale={[1, 0.88, 0.95]} rough={0.95} />
        <mesh position={[0.26, 0.46, 0.02]} rotation={[0, 0, -0.25]} castShadow>
          <coneGeometry args={[0.085, 0.17, 4]} />
          <M color={furDark} rough={0.95} />
        </mesh>
        <mesh position={[0.44, 0.46, 0.2]} rotation={[0.2, 0, 0.15]} castShadow>
          <coneGeometry args={[0.085, 0.17, 4]} />
          <M color={furDark} rough={0.95} />
        </mesh>
        {/* closed eyes */}
        <Box p={[0.5, 0.3, 0.0]} s={[0.02, 0.018, 0.09]} c="#451a03" r={[0, 0.5, 0]} shadow={false} />
        <Box p={[0.52, 0.3, 0.2]} s={[0.02, 0.018, 0.09]} c="#451a03" r={[0, 0.5, 0]} shadow={false} />
        <Sph p={[0.54, 0.22, 0.1]} rad={0.028} c="#be123c" scale={[0.7, 0.6, 1]} />
        {/* subtle back stripes */}
        {[-0.18, 0.02].map((x, i) => (
          <Box key={i} p={[x, 0.405, 0]} s={[0.07, 0.03, 0.34]} c={furDark} radius={0.015} r={[0, 0, 0.12]} shadow={false} />
        ))}
        <Sph p={[0.28, 0.08, -0.17]} rad={0.11} c={fur} scale={[1.5, 0.55, 0.8]} rough={0.95} />
        <Sph p={[0.28, 0.08, 0.36]} rad={0.11} c={fur} scale={[1.5, 0.55, 0.8]} rough={0.95} />
      </group>
      <group ref={tail} position={[-0.38, 0.1, -0.05]}>
        <mesh position={[-0.2, 0.0, 0]} rotation={[0, 0, 1.42]} castShadow>
          <capsuleGeometry args={[0.055, 0.42, 6, 12]} />
          <M color={fur} rough={0.95} />
        </mesh>
        <Sph p={[-0.42, 0.06, 0]} rad={0.07} c="#fff7ed" rough={0.95} />
      </group>
      {sleeping && (
        <Html position={[0.55, 0.85, 0]} center zIndexRange={[30, 0]} wrapperClass="label-wrap">
          <span className="zzz-chip">z z z</span>
        </Html>
      )}
    </group>
  );
}

/* ---------- the room ---------- */

type Props = {
  presence: Presence;
  selected: RoomObjectId | null;
  onSelect: (id: RoomObjectId) => void;
};

export default function Room({ presence, selected, onSelect }: Props) {
  const [hovered, setHovered] = useState<RoomObjectId | null>(null);
  const tex = useTextures();
  const vinyl = useRef<THREE.Group>(null);
  const pcGlow = useRef<THREE.MeshStandardMaterial>(null);
  const monitorGlow = useRef<THREE.MeshStandardMaterial>(null);

  const playing = presence.activities.some((a) => a.type === 0 || a.type === 5);
  const listening = presence.activities.some((a) => a.type === 2);
  const watching = presence.activities.some((a) => a.type === 3 || a.type === 1);
  const offline = presence.status === 'offline';
  const noActivity = presence.activities.length === 0;

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (vinyl.current && listening && !reduced) vinyl.current.rotation.y -= dt * 3.4;
    if (pcGlow.current) {
      const hue = playing && !reduced ? (t * 0.08) % 1 : 0.52;
      pcGlow.current.emissive.setHSL(hue, 0.9, playing ? 0.55 : 0.3);
      pcGlow.current.emissiveIntensity = playing ? 1.6 : 0.7;
    }
    if (monitorGlow.current)
      monitorGlow.current.emissiveIntensity = playing ? 1.15 : 0.45;
  });

  const hot = (id: RoomObjectId, label: string, labelPos: [number, number, number], children: ReactNode) => (
    <Hot
      id={id}
      label={label}
      labelPos={labelPos}
      selected={selected}
      hovered={hovered}
      setHovered={setHovered}
      onSelect={onSelect}
    >
      {children}
    </Hot>
  );

  const bookCols = ['#0e7490', '#b45309', '#be123c', '#15803d', '#7c3aed', '#0369a1', '#ca8a04', '#0f766e'];

  return (
    <group>
      {/* lights */}
      <ambientLight intensity={offline ? 0.55 : 0.72} color="#bcd9ea" />
      <directionalLight
        position={[7, 11, 6]}
        intensity={offline ? 1.05 : 1.6}
        color="#ffe7c4"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-bias={-0.0004}
      />
      <pointLight position={[-5.6, 3.1, 2.6]} intensity={offline ? 11 : 20} color="#ffb066" distance={11} decay={1.8} />
      <pointLight position={[4.4, 2.2, -2.6]} intensity={playing ? 9 : 4} color="#22d3ee" distance={7} decay={1.9} />
      <pointLight position={[3.1, 1.8, 1.6]} intensity={listening ? 6 : 1.5} color="#67e8f9" distance={5} decay={2} />

      {/* floor + rug */}
      <mesh position={[0, -0.09, 0]} receiveShadow>
        <boxGeometry args={[14.4, 0.18, 10.4]} />
        <meshStandardMaterial map={tex.floor} roughness={0.8} />
      </mesh>
      <Box p={[0, -0.32, 0]} s={[15.2, 0.3, 11.2]} c="#0a1e2c" radius={0.08} />
      <mesh position={[-0.4, 0.012, 0.9]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6.4, 4.5]} />
        <meshStandardMaterial map={tex.rug} roughness={1} />
      </mesh>

      {/* walls */}
      <Box p={[0, 2.7, -5.15]} s={[14.4, 5.6, 0.3]} c="#17425e" radius={0.02} />
      <Box p={[-7.15, 2.7, 0]} s={[0.3, 5.6, 10.4]} c="#143a52" radius={0.02} />
      <Box p={[0, 0.16, -4.97]} s={[14.4, 0.32, 0.06]} c="#08202f" radius={0.01} />
      <Box p={[-6.97, 0.16, 0]} s={[0.06, 0.32, 10.4]} c="#08202f" radius={0.01} />
      {/* wall panelling lines */}
      {[-4.8, -1.6, 1.6, 4.8].map((x) => (
        <Box key={x} p={[x, 2.7, -4.985]} s={[0.045, 5.2, 0.03]} c="#0b283c" shadow={false} />
      ))}

      {/* window on back wall */}
      <group position={[2.15, 3.15, -4.96]}>
        <Box p={[0, 0, 0]} s={[1.9, 2.5, 0.1]} c="#e8eef2" radius={0.04} />
        <mesh position={[0, 0, 0.06]}>
          <planeGeometry args={[1.66, 2.26]} />
          <meshStandardMaterial map={tex.night} emissive="#ffffff" emissiveMap={tex.night} emissiveIntensity={offline ? 0.75 : 0.5} roughness={0.4} />
        </mesh>
        <Box p={[0, 0, 0.08]} s={[0.07, 2.26, 0.04]} c="#e8eef2" shadow={false} />
        <Box p={[0, 0.1, 0.08]} s={[1.66, 0.07, 0.04]} c="#e8eef2" shadow={false} />
        <Box p={[0, -1.32, 0.12]} s={[2.1, 0.09, 0.3]} c="#d7e2e9" radius={0.03} />
        {/* curtains */}
        <Box p={[-1.12, 0.15, 0.16]} s={[0.34, 2.9, 0.16]} c="#155e75" radius={0.07} />
        <Box p={[1.12, 0.15, 0.16]} s={[0.34, 2.9, 0.16]} c="#155e75" radius={0.07} />
        <Cyl p={[0, 1.68, 0.16]} rt={0.035} h={2.9} c="#94a3b8" r={[0, 0, Math.PI / 2]} metal={0.7} rough={0.35} />
      </group>
      <Plant p={[1.35, 1.78, -4.72]} s={0.42} />

      {/* clock + wall art on left wall */}
      <Clock p={[-6.95, 3.9, 2.2]} r={[0, Math.PI / 2, 0]} />
      <group position={[-6.96, 3.0, 3.9]} rotation={[0, Math.PI / 2, 0]}>
        <Box p={[0, 0, 0]} s={[1.15, 1.45, 0.07]} c="#3b2a1c" radius={0.02} />
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[1.0, 1.3]} />
          <meshStandardMaterial map={tex.art} roughness={0.6} />
        </mesh>
      </group>

      {/* ------- ABOUT: photo frame ------- */}
      {hot('about', 'About me', [-3.35, 4.25, -4.8],
        <group position={[-3.35, 3.35, -4.94]}>
          <Box p={[0, 0, 0]} s={[1.25, 1.5, 0.09]} c="#3b2a1c" radius={0.03} />
          <Box p={[0, 0, 0.03]} s={[1.1, 1.35, 0.04]} c="#f8fafc" radius={0.01} />
          <mesh position={[0, 0.06, 0.06]}>
            <planeGeometry args={[0.98, 1.12]} />
            <meshStandardMaterial map={tex.avatarTex} roughness={0.55} />
          </mesh>
          <mesh position={[0.42, -0.52, 0.09]}>
            <circleGeometry args={[0.11, 24]} />
            <meshStandardMaterial color="#0a1e2c" roughness={0.6} />
          </mesh>
          <mesh position={[0.42, -0.52, 0.1]}>
            <circleGeometry args={[0.085, 24]} />
            <meshStandardMaterial
              color={STATUS_COLORS[presence.status]}
              emissive={STATUS_COLORS[presence.status]}
              emissiveIntensity={0.9}
            />
          </mesh>
        </group>,
      )}

      {/* ------- EXPERIENCE: corkboard ------- */}
      {hot('experience', 'Experience', [-5.25, 4.35, -4.8],
        <group position={[-5.25, 3.3, -4.94]}>
          <Box p={[0, 0, 0]} s={[1.9, 1.55, 0.09]} c="#5b3d24" radius={0.03} />
          <mesh position={[0, 0, 0.055]}>
            <planeGeometry args={[1.72, 1.38]} />
            <meshStandardMaterial map={tex.cork} roughness={0.95} />
          </mesh>
        </group>,
      )}

      {/* ------- TV ------- */}
      {hot('tv', 'TV', [-0.75, 3.95, -4.8],
        <group position={[-0.75, 2.85, -4.9]}>
          <Box p={[0, 0, 0]} s={[2.7, 1.6, 0.11]} c="#05090d" radius={0.04} rough={0.4} />
          <mesh position={[0, 0, 0.065]}>
            <planeGeometry args={[2.52, 1.42]} />
            <meshStandardMaterial
              map={tex.tvScreen}
              emissive="#ffffff"
              emissiveMap={tex.tvScreen}
              emissiveIntensity={watching ? 1.15 : 0.55}
              roughness={0.35}
            />
          </mesh>
          <Box p={[0, -0.98, 0.22]} s={[2.5, 0.14, 0.5]} c="#4a3423" radius={0.03} />
          <Box p={[-0.7, -0.85, 0.24]} s={[0.55, 0.13, 0.34]} c="#111827" radius={0.02} />
          <Sph p={[-0.92, -0.85, 0.43]} rad={0.028} c="#22d3ee" emissive="#22d3ee" ei={1.6} />
          {/* soundbar */}
          <Box p={[0.55, -0.84, 0.26]} s={[1.05, 0.11, 0.16]} c="#1f2937" radius={0.05} />
        </group>,
      )}

      {/* ------- PROJECTS: bookshelf on left wall ------- */}
      {hot('projects', 'Projects', [-6.15, 4.15, -1.5],
        <group position={[-6.55, 0, -1.5]} rotation={[0, Math.PI / 2, 0]}>
          <Box p={[-1.05, 1.75, 0]} s={[0.12, 3.5, 0.72]} c="#4a3423" radius={0.03} />
          <Box p={[1.05, 1.75, 0]} s={[0.12, 3.5, 0.72]} c="#4a3423" radius={0.03} />
          <Box p={[0, 3.52, 0]} s={[2.22, 0.12, 0.72]} c="#543c28" radius={0.03} />
          <Box p={[0, 0.08, 0]} s={[2.22, 0.16, 0.72]} c="#543c28" radius={0.03} />
          {[0.95, 1.8, 2.65].map((y) => (
            <Box key={y} p={[0, y, 0]} s={[2.0, 0.09, 0.66]} c="#543c28" radius={0.02} />
          ))}
          {/* project boxes on shelves */}
          {[0, 1, 2, 3].map((i) => (
            <group key={`pb${i}`} position={[-0.72 + i * 0.48, 2.65, 0.02]}>
              <Box p={[0, 0.3, 0]} s={[0.4, 0.52, 0.5]} c={bookCols[i]} radius={0.03} />
              <Box p={[0, 0.34, 0.26]} s={[0.3, 0.34, 0.02]} c="#f8fafc" radius={0.01} shadow={false} />
              <Box p={[0, 0.34, 0.275]} s={[0.22, 0.1, 0.012]} c={bookCols[(i + 3) % 8]} radius={0.01} shadow={false} />
            </group>
          ))}
          {[0, 1, 2, 3].map((i) => (
            <group key={`pb2${i}`} position={[-0.72 + i * 0.48, 1.8, 0.02]}>
              <Box p={[0, 0.3, 0]} s={[0.4, 0.52, 0.5]} c={bookCols[i + 4]} radius={0.03} />
              <Box p={[0, 0.34, 0.26]} s={[0.3, 0.34, 0.02]} c="#f8fafc" radius={0.01} shadow={false} />
              <Box p={[0, 0.34, 0.275]} s={[0.22, 0.1, 0.012]} c={bookCols[(i + 1) % 8]} radius={0.01} shadow={false} />
            </group>
          ))}
          {/* books row */}
          {Array.from({ length: 9 }, (_, i) => (
            <Box
              key={`bk${i}`}
              p={[-0.85 + i * 0.17, 1.28, 0]}
              s={[0.13, 0.58 + (i % 3) * 0.07, 0.44]}
              c={bookCols[(i * 3) % 8]}
              r={[0, 0, i === 8 ? -0.16 : 0]}
              radius={0.015}
            />
          ))}
          <Plant p={[0.72, 0.16, 0]} s={0.62} />
          <Box p={[-0.55, 0.42, 0]} s={[0.62, 0.5, 0.52]} c="#155e75" radius={0.03} />
          <Box p={[-0.55, 0.42, 0.27]} s={[0.4, 0.08, 0.02]} c="#fbbf24" radius={0.01} shadow={false} />
        </group>,
      )}

      {/* ------- SETUP: gaming desk ------- */}
      {hot('setup', 'Gaming setup', [4.55, 3.35, -3.6],
        <group position={[4.55, 0, -3.7]}>
          {/* desk */}
          <Box p={[0, 1.18, 0]} s={[3.1, 0.11, 1.35]} c="#3f2d1e" radius={0.03} />
          {[[-1.42, -0.55], [1.42, -0.55], [-1.42, 0.55], [1.42, 0.55]].map(([x, z], i) => (
            <Box key={i} p={[x, 0.57, z]} s={[0.1, 1.14, 0.1]} c="#2b1f15" radius={0.02} />
          ))}
          <Box p={[0, 1.28, -0.52]} s={[3.0, 0.1, 0.24]} c="#155e75" emissive="#22d3ee" ei={playing ? 0.7 : 0.22} radius={0.02} />
          {/* monitor */}
          <group position={[-0.25, 1.24, -0.34]}>
            <Box p={[0, 0.06, 0.06]} s={[0.62, 0.05, 0.4]} c="#111827" radius={0.02} />
            <Box p={[0, 0.42, -0.05]} s={[0.12, 0.72, 0.09]} c="#111827" radius={0.02} />
            <Box p={[0, 0.98, 0]} s={[1.85, 1.08, 0.08]} c="#05090d" radius={0.03} rough={0.35} />
            <mesh position={[0, 0.98, 0.05]}>
              <planeGeometry args={[1.7, 0.94]} />
              <meshStandardMaterial
                ref={monitorGlow}
                map={tex.gameScreen}
                emissive="#ffffff"
                emissiveMap={tex.gameScreen}
                emissiveIntensity={0.6}
                roughness={0.3}
              />
            </mesh>
            {/* light bar */}
            <Box p={[0, 1.56, 0.05]} s={[0.9, 0.05, 0.09]} c="#1f2937" emissive="#a5f3fc" ei={0.8} radius={0.02} />
          </group>
          {/* second vertical monitor */}
          <group position={[1.05, 1.24, -0.3]} rotation={[0, -0.32, 0]}>
            <Box p={[0, 0.05, 0.05]} s={[0.45, 0.05, 0.34]} c="#111827" radius={0.02} />
            <Box p={[0, 0.4, -0.04]} s={[0.1, 0.7, 0.08]} c="#111827" radius={0.02} />
            <Box p={[0, 0.92, 0]} s={[0.68, 1.18, 0.07]} c="#05090d" radius={0.03} rough={0.35} />
            <mesh position={[0, 0.92, 0.045]}>
              <planeGeometry args={[0.56, 1.04]} />
              <meshStandardMaterial map={tex.code} emissive="#ffffff" emissiveMap={tex.code} emissiveIntensity={0.65} roughness={0.3} />
            </mesh>
          </group>
          {/* PC tower */}
          <group position={[-1.28, 1.24, -0.28]}>
            <Box p={[0, 0.52, 0]} s={[0.52, 1.04, 0.95]} c="#0b1220" radius={0.04} rough={0.35} metal={0.3} />
            <mesh position={[0.27, 0.52, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.82, 0.92]} />
              <meshStandardMaterial color="#0e7490" transparent opacity={0.32} roughness={0.15} metalness={0.2} />
            </mesh>
            {[0.24, 0.52, 0.8].map((y, i) => (
              <mesh key={i} position={[0.2, y, 0.28]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.13, 0.022, 10, 32]} />
                <meshStandardMaterial ref={i === 0 ? pcGlow : undefined} color="#082f3f" emissive="#22d3ee" emissiveIntensity={1.2} />
              </mesh>
            ))}
            <Box p={[0.12, 0.62, -0.18]} s={[0.3, 0.1, 0.5]} c="#164e63" emissive="#22d3ee" ei={0.7} radius={0.02} />
          </group>
          {/* keyboard + mouse */}
          <group position={[-0.25, 1.27, 0.38]} rotation={[0, 0.04, 0]}>
            <Box p={[0, 0.025, 0]} s={[1.25, 0.06, 0.42]} c="#111827" radius={0.025} />
            {Array.from({ length: 4 }, (_, r) =>
              Array.from({ length: 13 }, (_, c) => (
                <Box
                  key={`${r}-${c}`}
                  p={[-0.52 + c * 0.087, 0.065, -0.14 + r * 0.092]}
                  s={[0.072, 0.028, 0.072]}
                  c={r === 0 && c % 4 === 0 ? '#0e7490' : '#1f2937'}
                  emissive="#22d3ee"
                  ei={playing ? 0.35 : 0.12}
                  radius={0.012}
                  shadow={false}
                />
              )),
            )}
            <Box p={[0, 0.065, 0.16]} s={[0.52, 0.028, 0.075]} c="#1f2937" emissive="#22d3ee" ei={0.15} radius={0.012} shadow={false} />
          </group>
          <Sph p={[0.72, 1.28, 0.4]} rad={0.11} c="#111827" scale={[0.85, 0.5, 1.25]} rough={0.4} />
          <Box p={[0.72, 1.335, 0.36]} s={[0.03, 0.015, 0.12]} c="#22d3ee" emissive="#22d3ee" ei={1.4} radius={0.008} shadow={false} />
          {/* headset stand */}
          <group position={[1.38, 1.24, 0.28]}>
            <Cyl p={[0, 0.03, 0]} rt={0.14} h={0.05} c="#111827" />
            <Cyl p={[0, 0.34, 0]} rt={0.03} h={0.62} c="#1f2937" metal={0.5} rough={0.4} />
            <mesh position={[0, 0.66, 0]} rotation={[0, 0.5, 0]} castShadow>
              <torusGeometry args={[0.21, 0.035, 10, 28, Math.PI]} />
              <M color="#111827" rough={0.5} />
            </mesh>
            <Box p={[-0.19, 0.52, 0.1]} s={[0.1, 0.24, 0.17]} c="#164e63" emissive="#22d3ee" ei={0.5} radius={0.04} r={[0, 0.5, 0]} />
            <Box p={[0.19, 0.52, -0.1]} s={[0.1, 0.24, 0.17]} c="#164e63" emissive="#22d3ee" ei={0.5} radius={0.04} r={[0, 0.5, 0]} />
          </group>
          {/* mug */}
          <group position={[-1.05, 1.24, 0.42]}>
            <Cyl p={[0, 0.09, 0]} rt={0.085} rb={0.07} h={0.18} c="#0e7490" rough={0.4} />
            <mesh position={[0.1, 0.09, 0]} castShadow>
              <torusGeometry args={[0.055, 0.016, 8, 20, Math.PI]} />
              <M color="#0e7490" rough={0.4} />
            </mesh>
            <Steam p={[0, 0.2, 0]} />
          </group>
          {/* gaming chair */}
          <group position={[-0.2, 0, 1.25]} rotation={[0, Math.PI + 0.35, 0]}>
            <Cyl p={[0, 0.06, 0]} rt={0.42} h={0.07} c="#111827" />
            <Cyl p={[0, 0.36, 0]} rt={0.06} h={0.55} c="#374151" metal={0.7} rough={0.3} />
            <Box p={[0, 0.72, 0]} s={[0.85, 0.16, 0.82]} c="#12303e" radius={0.07} rough={0.9} />
            <Box p={[0, 1.45, -0.42]} s={[0.82, 1.35, 0.18]} c="#12303e" radius={0.09} rough={0.9} r={[-0.1, 0, 0]} />
            <Box p={[0, 1.5, -0.52]} s={[0.13, 1.15, 0.06]} c="#0e7490" emissive="#22d3ee" ei={0.4} radius={0.03} r={[-0.1, 0, 0]} />
            <Box p={[0, 2.18, -0.5]} s={[0.46, 0.24, 0.16]} c="#0e7490" radius={0.07} r={[-0.1, 0, 0]} />
            <Box p={[-0.52, 1.02, 0]} s={[0.11, 0.42, 0.11]} c="#111827" radius={0.03} />
            <Box p={[0.52, 1.02, 0]} s={[0.11, 0.42, 0.11]} c="#111827" radius={0.03} />
            <Box p={[-0.52, 1.26, 0.05]} s={[0.16, 0.07, 0.55]} c="#1f2937" radius={0.03} />
            <Box p={[0.52, 1.26, 0.05]} s={[0.16, 0.07, 0.55]} c="#1f2937" radius={0.03} />
          </group>
        </group>,
      )}

      {/* ------- SOFA + LAPTOP + CAT ------- */}
      <group position={[-1.7, 0, 2.1]}>
        <Box p={[0, 0.42, 0]} s={[3.6, 0.62, 1.5]} c="#1d728c" radius={0.14} rough={1} />
        <Box p={[0, 1.02, 0.62]} s={[3.6, 0.95, 0.42]} c="#1a637e" radius={0.14} rough={1} />
        <Box p={[-1.72, 0.82, 0]} s={[0.45, 1.05, 1.5]} c="#1a637e" radius={0.14} rough={1} />
        <Box p={[1.72, 0.82, 0]} s={[0.45, 1.05, 1.5]} c="#1a637e" radius={0.14} rough={1} />
        {[-0.85, 0.85].map((x) => (
          <Box key={x} p={[x, 0.78, -0.08]} s={[1.55, 0.22, 1.12]} c="#23809c" radius={0.1} rough={1} />
        ))}
        {[-0.85, 0.85].map((x) => (
          <Box key={`b${x}`} p={[x, 1.12, 0.42]} s={[1.5, 0.72, 0.3]} c="#23809c" radius={0.12} rough={1} r={[-0.14, 0, 0]} />
        ))}
        {/* throw blanket + cushions */}
        <Box p={[-1.25, 0.92, 0.28]} s={[0.95, 0.1, 0.95]} c="#f59e0b" radius={0.05} rough={1} r={[0, 0.3, 0]} />
        <Box p={[1.25, 1.05, 0.38]} s={[0.58, 0.58, 0.2]} c="#fbbf24" radius={0.1} rough={1} r={[-0.2, 0.25, 0.12]} />
        <Box p={[-0.15, 1.05, 0.42]} s={[0.55, 0.55, 0.2]} c="#0e7490" radius={0.1} rough={1} r={[-0.2, -0.15, -0.1]} />
        {[[-1.55, -0.6], [1.55, -0.6], [-1.55, 0.6], [1.55, 0.6]].map(([x, z], i) => (
          <Cyl key={i} p={[x, 0.07, z]} rt={0.05} h={0.14} c="#2b1f15" />
        ))}
      </group>

      {hot('laptop', 'Laptop', [-2.7, 2.15, 1.7],
        <group position={[-2.5, 0.9, 1.85]} rotation={[0, 0.5, 0]}>
          <Box p={[0, 0.035, 0]} s={[0.92, 0.07, 0.64]} c="#1f2937" radius={0.025} metal={0.4} rough={0.4} />
          <Box p={[0, 0.075, -0.05]} s={[0.78, 0.015, 0.34]} c="#111827" radius={0.008} shadow={false} />
          {Array.from({ length: 3 }, (_, r) =>
            Array.from({ length: 11 }, (_, c) => (
              <Box
                key={`${r}-${c}`}
                p={[-0.33 + c * 0.066, 0.088, -0.17 + r * 0.085]}
                s={[0.055, 0.012, 0.065]}
                c="#374151"
                emissive="#67e8f9"
                ei={0.18}
                radius={0.006}
                shadow={false}
              />
            )),
          )}
          <group position={[0, 0.07, -0.32]} rotation={[-0.32, 0, 0]}>
            <Box p={[0, 0.33, 0]} s={[0.92, 0.66, 0.045]} c="#111827" radius={0.025} metal={0.4} rough={0.4} />
            <mesh position={[0, 0.33, 0.028]}>
              <planeGeometry args={[0.82, 0.56]} />
              <meshStandardMaterial map={tex.code} emissive="#ffffff" emissiveMap={tex.code} emissiveIntensity={0.95} roughness={0.3} />
            </mesh>
          </group>
        </group>,
      )}

      {hot('cat', noActivity ? 'Cat (sleeping)' : 'Cat', [0.25, 1.25, 3.35],
        <group position={[0.25, 0.02, 3.35]} rotation={[0, 0.95, 0]} scale={1.3}>
          <Cat sleeping={noActivity || offline} />
        </group>,
      )}

      {/* ------- coffee table: RESUME papers + SPONSOR piggy ------- */}
      <group position={[0.55, 0, 0.35]}>
        <Box p={[0, 0.62, 0]} s={[2.3, 0.1, 1.15]} c="#543c28" radius={0.04} />
        {[[-1.0, -0.45], [1.0, -0.45], [-1.0, 0.45], [1.0, 0.45]].map(([x, z], i) => (
          <Box key={i} p={[x, 0.3, z]} s={[0.09, 0.6, 0.09]} c="#3f2d1e" radius={0.02} />
        ))}
        <Box p={[0, 0.18, 0]} s={[2.0, 0.06, 0.9]} c="#4a3423" radius={0.03} />
        {/* books under */}
        <Box p={[-0.6, 0.3, 0]} s={[0.7, 0.09, 0.5]} c="#be123c" radius={0.02} r={[0, 0.15, 0]} />
        <Box p={[-0.58, 0.39, 0]} s={[0.62, 0.08, 0.45]} c="#0e7490" radius={0.02} r={[0, -0.1, 0]} />
        {/* remote */}
        <Box p={[0.15, 0.7, 0.32]} s={[0.14, 0.035, 0.42]} c="#111827" radius={0.02} r={[0, 0.4, 0]} />
        <Sph p={[0.08, 0.725, 0.2]} rad={0.028} c="#e11d48" scale={[1, 0.5, 1]} />
      </group>

      {hot('resume', 'Resume', [-0.45, 1.5, -0.05],
        <group position={[-0.18, 0.67, 0.08]} rotation={[0, -0.18, 0]}>
          {[0, 1, 2].map((i) => (
            <Box
              key={i}
              p={[i * 0.015, 0.012 + i * 0.014, i * -0.01]}
              s={[0.62, 0.012, 0.86]}
              c="#f8fafc"
              radius={0.008}
              r={[0, i * 0.05, 0]}
            />
          ))}
          <Box p={[-0.16, 0.062, -0.3]} s={[0.24, 0.008, 0.07]} c="#0e7490" radius={0.004} shadow={false} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Box key={i} p={[0, 0.062, -0.16 + i * 0.11]} s={[0.48 - (i % 3) * 0.09, 0.008, 0.035]} c="#94a3b8" radius={0.004} shadow={false} />
          ))}
          {/* pen */}
          <Cyl p={[0.42, 0.04, 0.15]} rt={0.022} h={0.42} c="#22d3ee" r={[Math.PI / 2, 0, 0.5]} emissive="#22d3ee" ei={0.3} />
        </group>,
      )}

      {hot('sponsor', 'Tip jar', [1.15, 1.62, 0.75],
        <group position={[1.35, 0.67, 0.55]}>
          {/* piggy bank */}
          <Sph p={[0, 0.24, 0]} rad={0.27} c="#f9a8d4" scale={[1.15, 0.95, 0.95]} rough={0.45} />
          <Cyl p={[0.3, 0.24, 0]} rt={0.11} h={0.09} c="#f472b6" r={[0, 0, Math.PI / 2]} rough={0.45} />
          <Sph p={[0.35, 0.27, 0.045]} rad={0.02} c="#9d174d" />
          <Sph p={[0.35, 0.27, -0.045]} rad={0.02} c="#9d174d" />
          <mesh position={[0.08, 0.5, 0.12]} rotation={[0.3, 0, -0.3]} castShadow>
            <coneGeometry args={[0.07, 0.14, 4]} />
            <M color="#f472b6" rough={0.5} />
          </mesh>
          <mesh position={[0.08, 0.5, -0.12]} rotation={[-0.3, 0, -0.3]} castShadow>
            <coneGeometry args={[0.07, 0.14, 4]} />
            <M color="#f472b6" rough={0.5} />
          </mesh>
          <Sph p={[0.24, 0.36, 0.17]} rad={0.032} c="#1f2937" />
          <Sph p={[0.24, 0.36, -0.17]} rad={0.032} c="#1f2937" />
          {[[-0.16, 0.14], [0.16, 0.14], [-0.16, -0.14], [0.16, -0.14]].map(([x, z], i) => (
            <Cyl key={i} p={[x, 0.045, z]} rt={0.055} h={0.09} c="#f472b6" rough={0.5} />
          ))}
          <Box p={[-0.02, 0.5, 0]} s={[0.2, 0.025, 0.035]} c="#9d174d" radius={0.01} shadow={false} />
          {/* coin going in */}
          <Cyl p={[-0.02, 0.68, 0]} rt={0.09} h={0.025} c="#fbbf24" r={[0, 0.4, 0]} metal={0.85} rough={0.25} emissive="#f59e0b" ei={0.35} />
          <Cyl p={[0.34, 0.03, 0.3]} rt={0.075} h={0.022} c="#fbbf24" metal={0.85} rough={0.25} />
          <Cyl p={[0.44, 0.03, 0.18]} rt={0.075} h={0.022} c="#f59e0b" metal={0.85} rough={0.25} />
        </group>,
      )}

      {/* ------- MUSIC: record player corner ------- */}
      {hot('music', 'Music player', [3.5, 2.75, 1.65],
        <group position={[3.15, 0, 1.65]} rotation={[0, -0.45, 0]}>
          {/* sideboard */}
          <Box p={[0, 0.55, 0]} s={[1.9, 0.95, 0.85]} c="#4a3423" radius={0.04} />
          <Box p={[0, 1.06, 0]} s={[2.0, 0.09, 0.95]} c="#543c28" radius={0.03} />
          <Box p={[-0.47, 0.58, 0.44]} s={[0.82, 0.78, 0.03]} c="#3f2d1e" radius={0.02} />
          <Box p={[0.47, 0.58, 0.44]} s={[0.82, 0.78, 0.03]} c="#3f2d1e" radius={0.02} />
          <Sph p={[-0.12, 0.58, 0.48]} rad={0.035} c="#fbbf24" rough={0.3} />
          <Sph p={[0.12, 0.58, 0.48]} rad={0.035} c="#fbbf24" rough={0.3} />
          {[[-0.85, -0.35], [0.85, -0.35], [-0.85, 0.35], [0.85, 0.35]].map(([x, z], i) => (
            <Box key={i} p={[x, 0.05, z]} s={[0.09, 0.12, 0.09]} c="#2b1f15" radius={0.02} />
          ))}
          {/* turntable */}
          <group position={[-0.35, 1.11, 0]}>
            <Box p={[0, 0.07, 0]} s={[1.05, 0.14, 0.85]} c="#7c4a2d" radius={0.03} rough={0.6} />
            <group ref={vinyl} position={[-0.12, 0.16, 0]}>
              <Cyl p={[0, 0, 0]} rt={0.36} h={0.025} c="#0a0a0a" rough={0.35} />
              {[0.3, 0.24].map((r) => (
                <mesh key={r} position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[r - 0.012, r, 48]} />
                  <meshStandardMaterial color="#262626" roughness={0.4} />
                </mesh>
              ))}
              <Cyl p={[0, 0.016, 0]} rt={0.13} h={0.012} c={listening ? '#22d3ee' : '#0e7490'} emissive="#22d3ee" ei={listening ? 0.7 : 0.15} />
              <Cyl p={[0, 0.03, 0]} rt={0.018} h={0.05} c="#d4d4d8" metal={0.8} rough={0.3} />
            </group>
            {/* tonearm */}
            <Cyl p={[0.38, 0.2, -0.3]} rt={0.055} h={0.1} c="#1f2937" metal={0.6} rough={0.35} />
            <group position={[0.38, 0.26, -0.3]} rotation={[0, listening ? 0.85 : 0.25, 0]}>
              <Cyl p={[-0.24, 0, 0]} rt={0.016} h={0.52} c="#d4d4d8" r={[0, 0, Math.PI / 2]} metal={0.8} rough={0.3} />
              <Box p={[-0.5, -0.03, 0]} s={[0.09, 0.05, 0.06]} c="#111827" radius={0.015} />
            </group>
            <Sph p={[0.42, 0.16, 0.32]} rad={0.035} c={listening ? '#23a55a' : '#6b7280'} emissive={listening ? '#23a55a' : undefined} ei={1.4} />
          </group>
          {/* speaker */}
          <group position={[0.68, 1.11, -0.05]}>
            <Box p={[0, 0.34, 0]} s={[0.42, 0.68, 0.42]} c="#111827" radius={0.04} rough={0.6} />
            <Cyl p={[0, 0.22, 0.22]} rt={0.14} h={0.04} c="#1f2937" r={[Math.PI / 2, 0, 0]} />
            <Cyl p={[0, 0.22, 0.24]} rt={0.085} h={0.04} c="#0e7490" r={[Math.PI / 2, 0, 0]} emissive="#22d3ee" ei={listening ? 0.9 : 0.2} />
            <Cyl p={[0, 0.52, 0.22]} rt={0.06} h={0.04} c="#374151" r={[Math.PI / 2, 0, 0]} />
          </group>
          {/* vinyl records leaning */}
          {[0, 1, 2].map((i) => (
            <Box
              key={i}
              p={[-0.95 + i * 0.07, 0.42, 0.52]}
              s={[0.62, 0.62, 0.025]}
              c={bookCols[(i * 2 + 1) % 8]}
              r={[-0.18, 0.12, 0]}
              radius={0.015}
            />
          ))}
        </group>,
      )}

      {/* floor lamp */}
      <group position={[-5.7, 0, 2.9]}>
        <Cyl p={[0, 0.05, 0]} rt={0.34} h={0.09} c="#1f2937" metal={0.5} rough={0.4} />
        <Cyl p={[0, 1.55, 0]} rt={0.035} h={3.0} c="#374151" metal={0.7} rough={0.35} />
        <mesh position={[0, 3.25, 0]} castShadow>
          <cylinderGeometry args={[0.34, 0.46, 0.62, 28, 1, true]} />
          <meshStandardMaterial
            color="#fde68a"
            emissive="#f59e0b"
            emissiveIntensity={offline ? 0.35 : 0.85}
            side={THREE.DoubleSide}
            roughness={0.9}
          />
        </mesh>
        <Sph p={[0, 3.18, 0]} rad={0.11} c="#fff7ed" emissive="#fbbf24" ei={offline ? 0.7 : 2.2} />
      </group>

      {/* plants + extras */}
      <Plant p={[-6.3, 0, 4.1]} s={1.25} />
      <Plant p={[6.35, 0, -4.2]} s={1.05} />
      <Plant p={[6.1, 0, 3.4]} s={0.85} />
      {/* floor cushions */}
      <Box p={[2.6, 0.14, 3.6]} s={[0.95, 0.28, 0.95]} c="#be123c" radius={0.12} rough={1} r={[0, 0.4, 0]} />
      <Box p={[3.7, 0.14, 4.15]} s={[0.95, 0.28, 0.95]} c="#0e7490" radius={0.12} rough={1} r={[0, -0.2, 0]} />
      {/* guitar leaning on wall */}
      <group position={[6.7, 0.72, -0.4]} rotation={[0, -0.9, 0.18]}>
        <Sph p={[0, -0.25, 0]} rad={0.42} c="#b45309" scale={[1, 1.15, 0.32]} rough={0.55} />
        <Sph p={[0, 0.28, 0]} rad={0.3} c="#c2620f" scale={[1, 1.1, 0.3]} rough={0.55} />
        <Cyl p={[0, 0.05, 0.11]} rt={0.13} h={0.04} c="#451a03" r={[Math.PI / 2, 0, 0]} />
        <Box p={[0, 0.95, 0]} s={[0.11, 0.85, 0.07]} c="#5b3d24" radius={0.02} />
        <Box p={[0, 1.45, 0]} s={[0.15, 0.26, 0.08]} c="#3f2d1e" radius={0.02} />
      </group>
      {/* string lights along back wall */}
      {Array.from({ length: 13 }, (_, i) => {
        const x = -6.2 + i * 1.03;
        const y = 5.05 - Math.sin((i / 12) * Math.PI) * 0.35 - (i % 2) * 0.14;
        return (
          <group key={i}>
            <Sph
              p={[x, y, -4.82]}
              rad={0.05}
              c="#fde68a"
              emissive={i % 3 === 0 ? '#22d3ee' : '#fbbf24'}
              ei={offline ? 0.5 : 1.7}
            />
          </group>
        );
      })}

      <Dust dim={offline} />
      <ContactShadows position={[0, 0.02, 0]} opacity={0.42} scale={17} blur={2.6} far={4.5} resolution={512} color="#020c14" />
    </group>
  );
}
