import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox, useTexture } from '@react-three/drei';
import type { Presence } from './presence';
import { useActivityImage } from './presence';
import { SOCIALS, type RoomObjectId } from './data';
import { Cat, Kairo, type CatState } from './characters';
import {
  artTexture,
  cityTexture,
  codeTexture,
  documentTexture,
  fabricTexture,
  marbleTexture,
  medallionTexture,
  plasterTexture,
  rugTexture,
  screenTexture,
  woodFloorTexture,
} from './textures';

/* Palette — warm ivory, walnut, brass, deep teal. Quiet luxury. */
const WALNUT = '#5d4030';
const WALNUT_DARK = '#46301f';
const BRASS = '#c9a96a';
const IVORY = '#efe7d8';
const TEAL = '#274b4a';
const RUST = '#b4654a';
const CHARCOAL = '#2e2b27';

type V3 = [number, number, number];

function B({ p, s, c, r = 0.85, m = 0, rot, shadow = true }: {
  p: V3; s: V3; c: string; r?: number; m?: number; rot?: V3; shadow?: boolean;
}) {
  return (
    <mesh position={p} rotation={rot} castShadow={shadow} receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} roughness={r} metalness={m} />
    </mesh>
  );
}

function RB({ p, s, c, rad = 0.04, r = 0.9, rot, map }: {
  p: V3; s: V3; c: string; rad?: number; r?: number; rot?: V3; map?: THREE.Texture;
}) {
  return (
    <RoundedBox args={s} radius={Math.min(rad, Math.min(...s) / 2.01)} smoothness={4}
      position={p} rotation={rot} castShadow receiveShadow>
      <meshStandardMaterial color={c} roughness={r} map={map} />
    </RoundedBox>
  );
}

function Cyl({ p, args, c, r = 0.8, m = 0, rot }: {
  p: V3; args: [number, number, number, number?]; c: string; r?: number; m?: number; rot?: V3;
}) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={args} />
      <meshStandardMaterial color={c} roughness={r} metalness={m} />
    </mesh>
  );
}

/** Diegetic hover affordance — a soft brass ring of light at the base. */
function GlowRing({ p, radius, on }: { p: V3; radius: number; on: boolean }) {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame((_, dt) => {
    const mat = ref.current.material as THREE.MeshBasicMaterial;
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, on ? 0.5 : 0, 1 - Math.exp(-dt * 10));
    const s = THREE.MathUtils.lerp(ref.current.scale.x, on ? 1 : 0.92, 1 - Math.exp(-dt * 10));
    ref.current.scale.setScalar(s);
  });
  return (
    <mesh ref={ref} position={p} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius, radius + 0.035, 56]} />
      <meshBasicMaterial color="#e8cf9e" transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

type InteractiveProps = {
  id: RoomObjectId;
  hovered: RoomObjectId | null;
  setHovered: (id: RoomObjectId | null) => void;
  onSelect: (id: RoomObjectId) => void;
  children: ReactNode;
};

function Interactive({ id, hovered, setHovered, onSelect, children }: InteractiveProps) {
  return (
    <group
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta < 6) onSelect(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (hovered === id) setHovered(null);
        document.body.style.cursor = '';
      }}
    >
      {children}
    </group>
  );
}

/* First-person controls: drag to look, WASD / arrows / joystick to walk */
const COLLIDERS = [
  { minX: -2.35, maxX: -1.15, minZ: -1.65, maxZ: 1.05 },
  { minX: -3.75, maxX: -2.35, minZ: -1.15, maxZ: 0.55 },
  { minX: -5, maxX: -4.45, minZ: -1.85, maxZ: 1.25 },
  { minX: 2.05, maxX: 4.55, minZ: -4, maxZ: -2.95 },
  { minX: -4.95, maxX: -3.15, minZ: -4, maxZ: -3.35 },
  { minX: -2.85, maxX: -0.25, minZ: -4, maxZ: -3.2 },
  { minX: 4.35, maxX: 5, minZ: 0.7, maxZ: 3.1 },
  { minX: -0.35, maxX: 0.75, minZ: -3.6, maxZ: -2.5 },
  { minX: 0.95, maxX: 1.75, minZ: 1.4, maxZ: 2.2 },
];

const VIEWS: Record<string, { pos: V3; yaw: number; pitch: number }> = {
  entry: { pos: [3.65, 1.62, 3.4], yaw: 0.82, pitch: -0.06 },
  setup: { pos: [3.25, 1.6, -1.35], yaw: 0.02, pitch: -0.1 },
  sofa: { pos: [-0.15, 1.6, -0.25], yaw: 1.52, pitch: -0.08 },
  window: { pos: [-1.5, 1.6, -1.15], yaw: 0.05, pitch: 0.02 },
  socials: { pos: [2.75, 1.6, 1.9], yaw: -1.45, pitch: -0.04 },
  shelf: { pos: [-3.6, 1.6, -1.55], yaw: 0.28, pitch: -0.05 },
};

export function FirstPerson({ locked, joyRef }: {
  locked: boolean;
  joyRef: React.MutableRefObject<{ x: number; y: number }>;
}) {
  const { camera, gl } = useThree();
  const state = useRef((() => {
    const view = VIEWS[new URLSearchParams(window.location.search).get('view') || 'entry'] || VIEWS.entry;
    return {
      pos: new THREE.Vector3(...view.pos),
      vel: new THREE.Vector3(),
      yaw: view.yaw,
      pitch: view.pitch,
      keys: new Set<string>(),
      dragging: false,
      lastX: 0,
      lastY: 0,
      dolly: 0,
    };
  })()).current;

  useEffect(() => {
    camera.rotation.order = 'YXZ';
    const el = gl.domElement;
    const down = (e: PointerEvent) => {
      state.dragging = true;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (!state.dragging || locked) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.yaw -= dx * 0.0031;
      state.pitch = THREE.MathUtils.clamp(state.pitch - dy * 0.0031, -1.05, 1.05);
      window.dispatchEvent(new CustomEvent('room-interacted'));
    };
    const up = () => (state.dragging = false);
    const wheel = (e: WheelEvent) => {
      if (!locked) state.dolly += THREE.MathUtils.clamp(-e.deltaY, -120, 120) * 0.0016;
    };
    const kd = (e: KeyboardEvent) => {
      state.keys.add(e.key.toLowerCase());
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase()))
        e.preventDefault();
      window.dispatchEvent(new CustomEvent('room-interacted'));
    };
    const ku = (e: KeyboardEvent) => state.keys.delete(e.key.toLowerCase());
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    };
  }, [camera, gl, locked, state]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const wish = new THREE.Vector3();
    if (!locked) {
      const k = state.keys;
      if (k.has('w') || k.has('arrowup')) wish.add(fwd);
      if (k.has('s') || k.has('arrowdown')) wish.sub(fwd);
      if (k.has('d') || k.has('arrowright')) wish.add(right);
      if (k.has('a') || k.has('arrowleft')) wish.sub(right);
      wish.addScaledVector(fwd, -joyRef.current.y);
      wish.addScaledVector(right, joyRef.current.x);
      if (state.dolly !== 0) {
        wish.addScaledVector(fwd, state.dolly * 6);
        state.dolly = THREE.MathUtils.lerp(state.dolly, 0, 1 - Math.exp(-dt * 6));
        if (Math.abs(state.dolly) < 0.001) state.dolly = 0;
      }
    }
    const speed = state.keys.has('shift') ? 2.9 : 1.65;
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed);
    state.vel.lerp(wish, 1 - Math.exp(-dt * 7));
    const next = state.pos.clone().addScaledVector(state.vel, dt);
    const R = 0.32;
    const blocked = (x: number, z: number) =>
      COLLIDERS.some((c) => x > c.minX - R && x < c.maxX + R && z > c.minZ - R && z < c.maxZ + R);
    if (!blocked(next.x, state.pos.z)) state.pos.x = next.x;
    if (!blocked(state.pos.x, next.z)) state.pos.z = next.z;
    state.pos.x = THREE.MathUtils.clamp(state.pos.x, -4.55, 4.55);
    state.pos.z = THREE.MathUtils.clamp(state.pos.z, -3.55, 3.6);
    const bob = state.vel.length() > 0.25 ? Math.sin(performance.now() * 0.009) * 0.014 : 0;
    camera.position.set(state.pos.x, 1.62 + bob, state.pos.z);
    camera.rotation.set(state.pitch, state.yaw, 0);
  });
  return null;
}

/* Architecture */
function PanelMoulding({ p, w, h, rotY = 0 }: { p: V3; w: number; h: number; rotY?: number }) {
  const t = 0.035;
  const d = 0.025;
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <B p={[0, h / 2, 0]} s={[w, t, d]} c="#e2d7c2" shadow={false} />
      <B p={[0, -h / 2, 0]} s={[w, t, d]} c="#e2d7c2" shadow={false} />
      <B p={[-w / 2, 0, 0]} s={[t, h, d]} c="#e2d7c2" shadow={false} />
      <B p={[w / 2, 0, 0]} s={[t, h, d]} c="#e2d7c2" shadow={false} />
    </group>
  );
}

function Architecture() {
  const floor = useMemo(woodFloorTexture, []);
  const plaster = useMemo(() => plasterTexture('#eadfc9'), []);
  const plasterTeal = useMemo(() => plasterTexture('#33514e'), []);
  const rug = useMemo(rugTexture, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10, 8]} />
        <meshStandardMaterial map={floor} roughness={0.74} />
      </mesh>
      <mesh position={[-2.65, 0.012, -0.3]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow>
        <planeGeometry args={[3.1, 4.1]} />
        <meshStandardMaterial map={rug} roughness={0.96} />
      </mesh>
      <mesh position={[3.1, 0.01, 1.9]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.05, 44]} />
        <meshStandardMaterial color="#d9cbb0" roughness={0.97} />
      </mesh>
      <mesh position={[0, 3.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10, 8]} />
        <meshStandardMaterial color="#f2ead9" roughness={0.95} />
      </mesh>
      {[-2.6, 0, 2.6].map((z) => (
        <B key={z} p={[0, 3.19, z]} s={[10, 0.22, 0.24]} c={WALNUT_DARK} />
      ))}
      <mesh position={[0, 1.65, -4]} receiveShadow>
        <planeGeometry args={[10, 3.3]} />
        <meshStandardMaterial map={plaster} roughness={0.94} />
      </mesh>
      <mesh position={[0, 1.65, 4]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[10, 3.3]} />
        <meshStandardMaterial map={plaster} roughness={0.94} />
      </mesh>
      <mesh position={[5, 1.65, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[8, 3.3]} />
        <meshStandardMaterial map={plaster} roughness={0.94} />
      </mesh>
      <mesh position={[-5, 1.65, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[8, 3.3]} />
        <meshStandardMaterial map={plasterTeal} roughness={0.94} />
      </mesh>
      {([
        { p: [0, 0.07, -3.985], s: [10, 0.14, 0.03] },
        { p: [0, 0.07, 3.985], s: [10, 0.14, 0.03] },
        { p: [4.985, 0.07, 0], s: [0.03, 0.14, 8] },
        { p: [-4.985, 0.07, 0], s: [0.03, 0.14, 8] },
        { p: [0, 3.22, -3.98], s: [10, 0.12, 0.04] },
        { p: [4.98, 3.22, 0], s: [0.04, 0.12, 8] },
        { p: [-4.98, 3.22, 0], s: [0.04, 0.12, 8] },
      ] as { p: V3; s: V3 }[]).map((x, i) => (
        <B key={i} p={x.p} s={x.s} c="#f4ecdb" shadow={false} />
      ))}
      <PanelMoulding p={[1.15, 1.75, -3.975]} w={1.5} h={2.2} />
      <PanelMoulding p={[4.975, 1.75, -2.6]} w={1.9} h={2.2} rotY={-Math.PI / 2} />
      <PanelMoulding p={[4.975, 1.75, -0.35]} w={1.9} h={2.2} rotY={-Math.PI / 2} />
      <PanelMoulding p={[-2.2, 1.75, 3.975]} w={2.2} h={2.2} rotY={Math.PI} />
      <PanelMoulding p={[0.6, 1.75, 3.975]} w={2.2} h={2.2} rotY={Math.PI} />
      <group position={[3.65, 0, 3.96]}>
        <RB p={[0, 1.1, 0]} s={[0.98, 2.2, 0.07]} c={WALNUT} rad={0.02} r={0.6} />
        <PanelMoulding p={[0, 1.55, -0.045]} w={0.66} h={0.85} rotY={Math.PI} />
        <PanelMoulding p={[0, 0.55, -0.045]} w={0.66} h={0.7} rotY={Math.PI} />
        <mesh position={[-0.38, 1.05, -0.08]}>
          <sphereGeometry args={[0.035, 16, 12]} />
          <meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.28} />
        </mesh>
      </group>
    </group>
  );
}

/* Window with night city, curtains, window seat; live IST clock */
function ClockIST() {
  const hour = useRef<THREE.Group>(null!);
  const min = useRef<THREE.Group>(null!);
  const sec = useRef<THREE.Group>(null!);
  useFrame(() => {
    const now = new Date();
    const ist = new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000);
    const s = ist.getSeconds() + ist.getMilliseconds() / 1000;
    const m = ist.getMinutes() + s / 60;
    const h = (ist.getHours() % 12) + m / 60;
    sec.current.rotation.z = -(s / 60) * Math.PI * 2;
    min.current.rotation.z = -(m / 60) * Math.PI * 2;
    hour.current.rotation.z = -(h / 12) * Math.PI * 2;
  });
  return (
    <group position={[1.15, 2.42, -3.94]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.31, 0.31, 0.045, 44]} />
        <meshStandardMaterial color={WALNUT_DARK} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.026]}>
        <circleGeometry args={[0.275, 44]} />
        <meshStandardMaterial color="#f6f0e0" roughness={0.6} />
      </mesh>
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <B key={i} shadow={false}
            p={[Math.sin(a) * 0.235, Math.cos(a) * 0.235, 0.03]}
            s={[i % 3 === 0 ? 0.016 : 0.008, i % 3 === 0 ? 0.045 : 0.026, 0.006]}
            c={CHARCOAL} rot={[0, 0, -a]} />
        );
      })}
      <group ref={hour} position={[0, 0, 0.034]}>
        <B p={[0, 0.075, 0]} s={[0.02, 0.17, 0.006]} c={CHARCOAL} shadow={false} />
      </group>
      <group ref={min} position={[0, 0, 0.038]}>
        <B p={[0, 0.105, 0]} s={[0.013, 0.24, 0.006]} c={CHARCOAL} shadow={false} />
      </group>
      <group ref={sec} position={[0, 0, 0.042]}>
        <B p={[0, 0.09, 0]} s={[0.005, 0.25, 0.004]} c={BRASS} shadow={false} />
      </group>
      <mesh position={[0, 0, 0.046]}>
        <sphereGeometry args={[0.016, 14, 10]} />
        <meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Curtain({ x }: { x: number }) {
  const folds = useMemo(() => Array.from({ length: 7 }, (_, i) => i), []);
  return (
    <group position={[x, 0, -3.82]}>
      {folds.map((i) => (
        <mesh key={i} position={[(i - 3) * 0.055, 1.78, Math.sin(i * 1.4) * 0.035]} castShadow>
          <capsuleGeometry args={[0.045, 1.95, 6, 10]} />
          <meshStandardMaterial color={i % 2 ? '#e3d5ba' : '#d8c6a4'} roughness={0.96} />
        </mesh>
      ))}
      <mesh position={[0, 0.95, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.17, 0.018, 8, 24]} />
        <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.35} />
      </mesh>
    </group>
  );
}

function WindowWall() {
  const city = useMemo(cityTexture, []);
  const boucle = useMemo(() => fabricTexture('#e9dfca'), []);
  return (
    <group>
      {/* city view + frame */}
      <mesh position={[-1.55, 1.78, -3.99]}>
        <planeGeometry args={[2.3, 2.05]} />
        <meshBasicMaterial map={city} />
      </mesh>
      <B p={[-1.55, 2.84, -3.95]} s={[2.42, 0.09, 0.1]} c={WALNUT_DARK} />
      <B p={[-1.55, 0.72, -3.95]} s={[2.42, 0.09, 0.12]} c={WALNUT_DARK} />
      <B p={[-2.72, 1.78, -3.95]} s={[0.09, 2.2, 0.1]} c={WALNUT_DARK} />
      <B p={[-0.38, 1.78, -3.95]} s={[0.09, 2.2, 0.1]} c={WALNUT_DARK} />
      <B p={[-1.55, 1.78, -3.96]} s={[0.05, 2.05, 0.06]} c={WALNUT_DARK} />
      <B p={[-1.55, 1.78, -3.96]} s={[2.3, 0.05, 0.06]} c={WALNUT_DARK} />
      {/* brass curtain rod + curtains */}
      <Cyl p={[-1.55, 2.95, -3.8]} args={[0.018, 0.018, 3.1, 12]} c={BRASS} m={0.9} r={0.3} rot={[0, 0, Math.PI / 2]} />
      {[-3.12, 0.02].map((x) => (
        <mesh key={x} position={[x, 2.95, -3.8]}>
          <sphereGeometry args={[0.04, 14, 10]} />
          <meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.28} />
        </mesh>
      ))}
      <Curtain x={-2.88} />
      <Curtain x={-0.22} />
      {/* window seat with storage base + cushions (cat's idle spot) */}
      <RB p={[-1.55, 0.24, -3.62]} s={[2.3, 0.48, 0.62]} c={WALNUT} rad={0.03} r={0.6} />
      {[-2.3, -1.55, -0.8].map((x) => (
        <B key={x} p={[x, 0.24, -3.295]} s={[0.62, 0.34, 0.02]} c={WALNUT_DARK} shadow={false} />
      ))}
      <RB p={[-1.55, 0.53, -3.62]} s={[2.34, 0.13, 0.66]} c="#ffffff" map={boucle} rad={0.05} r={0.97} />
      <RB p={[-2.35, 0.72, -3.78]} s={[0.44, 0.4, 0.14]} c={TEAL} rad={0.07} rot={[-0.22, 0.15, 0]} />
      <RB p={[-0.72, 0.72, -3.78]} s={[0.44, 0.4, 0.14]} c={RUST} rad={0.07} rot={[-0.22, -0.12, 0]} />
      <ClockIST />
    </group>
  );
}

/* Sofa, coffee table, armchair, lamps, plant */
function Plant({ p, s = 1 }: { p: V3; s?: number }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.7 + p[0]) * 0.02;
  });
  const leaves = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => {
        const a = (i / 26) * Math.PI * 2 + (i % 5) * 0.35;
        const tilt = 0.35 + (i % 4) * 0.22;
        return { a, tilt, len: 0.42 + (i % 6) * 0.09, y: 0.52 + (i % 3) * 0.13 };
      }),
    [],
  );
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 0.21, 0]} args={[0.2, 0.155, 0.42, 24]} c="#a9603f" r={0.85} />
      <Cyl p={[0, 0.43, 0]} args={[0.215, 0.215, 0.05, 24]} c="#b96f4b" r={0.85} />
      <Cyl p={[0, 0.45, 0]} args={[0.19, 0.19, 0.03, 24]} c="#3a2c20" r={1} />
      <group ref={ref}>
        {leaves.map((l, i) => (
          <group key={i} position={[0, l.y, 0]} rotation={[0, l.a, 0]}>
            <mesh position={[Math.sin(l.tilt) * l.len * 0.5, Math.cos(l.tilt) * l.len * 0.5, 0]}
              rotation={[0, 0, -l.tilt]} scale={[0.32, 1, 0.08]} castShadow>
              <capsuleGeometry args={[0.075, l.len, 6, 10]} />
              <meshStandardMaterial color={i % 3 ? '#3f6b4a' : '#527f57'} roughness={0.85} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function SofaArea(props: InteractiveProps & { laptop: ReactNode }) {
  const boucle = useMemo(() => fabricTexture('#ece1cb'), []);
  const marble = useMemo(marbleTexture, []);
  return (
    <group>
      {/* sofa — bouclé, facing the TV wall (-x) */}
      <group position={[-1.78, 0, -0.3]}>
        <RB p={[0.28, 0.42, 0]} s={[0.34, 0.72, 2.5]} c="#ffffff" map={boucle} rad={0.1} r={0.97} />
        <RB p={[-0.08, 0.3, 0]} s={[0.72, 0.34, 2.5]} c="#ffffff" map={boucle} rad={0.09} r={0.97} />
        {[-0.62, 0.62].map((z) => (
          <RB key={z} p={[-0.1, 0.5, z]} s={[0.66, 0.16, 1.14]} c="#f4ecd9" rad={0.07} r={0.97} />
        ))}
        {[-1.32, 1.32].map((z) => (
          <RB key={z} p={[-0.02, 0.52, z]} s={[0.95, 0.62, 0.3]} c="#ffffff" map={boucle} rad={0.11} r={0.97} />
        ))}
        {[-0.62, 0.62].map((z) => (
          <RB key={z} p={[0.16, 0.66, z]} s={[0.2, 0.52, 1.08]} c="#f7f1e1" rad={0.09} r={0.97} rot={[0, 0, -0.1]} />
        ))}
        {/* cushions + throw */}
        <RB p={[0.05, 0.68, -0.95]} s={[0.16, 0.44, 0.44]} c={TEAL} rad={0.08} rot={[0.1, 0.2, -0.16]} />
        <RB p={[0.05, 0.68, 0.15]} s={[0.16, 0.44, 0.44]} c={RUST} rad={0.08} rot={[-0.08, -0.15, -0.14]} />
        <RB p={[-0.05, 0.62, -1.28]} s={[0.7, 0.05, 0.34]} c="#c9a96a" rad={0.02} rot={[0, 0.12, 0.06]} />
        <RB p={[0.3, 0.82, -0.72]} s={[0.42, 0.05, 0.62]} c={RUST} rad={0.02} rot={[0, 0.08, 0.05]} />
        <RB p={[0.47, 0.58, -0.72]} s={[0.05, 0.46, 0.58]} c="#a85a40" rad={0.02} rot={[0, 0.08, 0]} />
        {([[-0.32, -1.12], [-0.32, 1.12], [0.34, -1.12], [0.34, 1.12]] as const).map(([x, z], i) => (
          <Cyl key={i} p={[x, 0.07, z]} args={[0.025, 0.02, 0.14, 10]} c={WALNUT_DARK} />
        ))}
      </group>
      {/* marble coffee table */}
      <group position={[-3.08, 0, -0.3]}>
        <mesh position={[0, 0.4, 0]} scale={[0.72, 1, 1.25]} castShadow receiveShadow>
          <cylinderGeometry args={[0.62, 0.62, 0.045, 40]} />
          <meshStandardMaterial map={marble} roughness={0.22} />
        </mesh>
        <Cyl p={[0, 0.19, 0]} args={[0.05, 0.05, 0.38, 14]} c={BRASS} m={0.9} r={0.3} />
        <mesh position={[0, 0.02, 0]} scale={[0.7, 1, 1.2]}>
          <cylinderGeometry args={[0.4, 0.44, 0.04, 36]} />
          <meshStandardMaterial color={WALNUT_DARK} roughness={0.5} />
        </mesh>
        {/* styled books + cup */}
        <B p={[0.05, 0.445, -0.62]} s={[0.3, 0.035, 0.42]} c={TEAL} rot={[0, 0.18, 0]} />
        <B p={[0.05, 0.478, -0.62]} s={[0.26, 0.032, 0.38]} c="#e8dfca" rot={[0, 0.05, 0]} />
        <Cyl p={[-0.18, 0.47, 0.55]} args={[0.045, 0.038, 0.09, 18]} c="#f4ecdb" r={0.4} />
        <Cyl p={[-0.18, 0.512, 0.55]} args={[0.04, 0.04, 0.008, 18]} c="#4a2f1d" r={0.3} />
      </group>
      {props.laptop}
      {/* armchair by the window */}
      <group position={[0.2, 0, -3.05]} rotation={[0, 2.65, 0]}>
        <RB p={[0, 0.32, 0.05]} s={[0.78, 0.36, 0.78]} c="#7d8471" rad={0.1} />
        <RB p={[0, 0.68, 0.36]} s={[0.78, 0.72, 0.24]} c="#7d8471" rad={0.1} rot={[-0.12, 0, 0]} />
        {[-0.44, 0.44].map((x) => (
          <RB key={x} p={[x, 0.52, 0.02]} s={[0.18, 0.5, 0.8]} c="#86907a" rad={0.08} />
        ))}
        <RB p={[0, 0.56, 0.2]} s={[0.42, 0.42, 0.14]} c="#e8dfca" rad={0.07} rot={[-0.2, 0.1, 0]} />
        {([[-0.32, -0.3], [0.32, -0.3], [-0.32, 0.34], [0.32, 0.34]] as const).map(([x, z], i) => (
          <Cyl key={i} p={[x, 0.07, z]} args={[0.024, 0.018, 0.14, 10]} c={WALNUT_DARK} rot={[z > 0 ? 0.12 : -0.12, 0, x > 0 ? -0.1 : 0.1]} />
        ))}
      </group>
      {/* arc floor lamp */}
      <group position={[-1.15, 0, 1.55]}>
        <Cyl p={[0, 0.03, 0]} args={[0.19, 0.21, 0.05, 26]} c={CHARCOAL} m={0.6} r={0.4} />
        <Cyl p={[0, 0.85, 0]} args={[0.02, 0.02, 1.66, 12]} c={BRASS} m={0.9} r={0.3} />
        <mesh position={[0, 1.78, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.24, 0.3, 28, 1, true]} />
          <meshStandardMaterial color="#f0e3c8" roughness={0.9} side={THREE.DoubleSide}
            emissive="#ffca7a" emissiveIntensity={0.55} />
        </mesh>
        <pointLight position={[0, 1.72, 0]} intensity={5.5} distance={5.5} decay={1.8} color="#ffd9a3" />
      </group>
      <Plant p={[-4.45, 0, 1.75]} s={1.25} />
      <Plant p={[4.55, 0, -2.05]} s={0.95} />
      {/* pendant over coffee table */}
      <group position={[-3.08, 0, -0.3]}>
        <Cyl p={[0, 2.85, 0]} args={[0.008, 0.008, 0.9, 8]} c={CHARCOAL} />
        <mesh position={[0, 2.32, 0]} castShadow>
          <sphereGeometry args={[0.21, 28, 20]} />
          <meshStandardMaterial color="#f6ead2" roughness={0.55} emissive="#ffc98a" emissiveIntensity={0.85} />
        </mesh>
        <Cyl p={[0, 2.52, 0]} args={[0.035, 0.05, 0.07, 14]} c={BRASS} m={0.9} r={0.3} />
        <pointLight position={[0, 2.28, 0]} intensity={7} distance={7} decay={1.8} color="#ffdca8" />
      </group>
    </group>
  );
}

/* TV wall + media console + record player */
function TvWall({ presence, ip }: { presence: Presence; ip: InteractiveProps }) {
  const watching = presence.activities.find((a) => a.type === 3 || a.type === 1);
  const listening = presence.activities.find((a) => a.type === 2);
  const watchImg = useActivityImage(watching);
  const idle = useMemo(() => screenTexture('Watchfolio', 'tonight’s pick, tracked'), []);
  const [watchTex, setWatchTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!watchImg) return setWatchTex(null);
    let live = true;
    new THREE.TextureLoader().load(watchImg, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      if (live) setWatchTex(t);
    });
    return () => { live = false; };
  }, [watchImg]);

  const vinyl = useRef<THREE.Group>(null!);
  const tonearm = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    if (listening) vinyl.current.rotation.y -= dt * 2.4;
    tonearm.current.rotation.y = THREE.MathUtils.lerp(
      tonearm.current.rotation.y, listening ? -0.5 : -0.08, 1 - Math.exp(-dt * 3));
  });

  return (
    <group>
      {/* media console */}
      <group position={[-4.72, 0, -0.3]}>
        <RB p={[0, 0.34, 0]} s={[0.46, 0.52, 3.1]} c={WALNUT} rad={0.03} r={0.55} />
        <B p={[0, 0.615, 0]} s={[0.5, 0.035, 3.16]} c={WALNUT_DARK} r={0.45} />
        {[-1.05, 0, 1.05].map((z) => (
          <B key={z} p={[0.235, 0.34, z]} s={[0.015, 0.4, 0.92]} c="#6b4a34" shadow={false} />
        ))}
        {[-1.05, 0, 1.05].map((z) => (
          <Cyl key={z} p={[0.26, 0.34, z]} args={[0.012, 0.012, 0.3, 10]} c={BRASS} m={0.9} r={0.3} rot={[Math.PI / 2, 0, 0]} />
        ))}
        {[-1.42, 1.42].map((z) => (
          <Cyl key={z} p={[0.14, 0.045, z]} args={[0.02, 0.016, 0.09, 10]} c={BRASS} m={0.9} r={0.3} />
        ))}
      </group>

      {/* TV */}
      <Interactive {...ip} id="tv">
        <group position={[-4.9, 1.62, -0.55]}>
          <RB p={[0, 0, 0]} s={[0.07, 1.28, 2.28]} c="#14161a" rad={0.02} r={0.35} />
          <mesh position={[0.04, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[2.16, 1.16]} />
            <meshBasicMaterial map={watchTex || idle} />
          </mesh>
          <GlowRing p={[0.75, -1.58, 0]} radius={0.85} on={ip.hovered === 'tv'} />
        </group>
      </Interactive>

      {/* record player on the console */}
      <Interactive {...ip} id="music">
        <group position={[-4.72, 0.635, 0.92]} rotation={[0, Math.PI / 2, 0]}>
          <RB p={[0, 0.045, 0]} s={[0.46, 0.09, 0.38]} c={WALNUT_DARK} rad={0.02} r={0.5} />
          <group ref={vinyl} position={[-0.045, 0.095, 0]}>
            <Cyl p={[0, 0, 0]} args={[0.155, 0.155, 0.012, 40]} c="#17181c" r={0.35} />
            <Cyl p={[0, 0.008, 0]} args={[0.055, 0.055, 0.006, 28]} c={listening ? RUST : BRASS} r={0.5} />
            {[0.09, 0.115, 0.14].map((r) => (
              <mesh key={r} position={[0, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[r, r + 0.004, 40]} />
                <meshBasicMaterial color="#3a3d44" />
              </mesh>
            ))}
          </group>
          <group ref={tonearm} position={[0.17, 0.1, -0.13]}>
            <Cyl p={[0, 0.015, 0]} args={[0.028, 0.032, 0.05, 16]} c={BRASS} m={0.9} r={0.3} />
            <Cyl p={[-0.1, 0.045, 0.045]} args={[0.006, 0.006, 0.26, 8]} c="#d8d2c4" m={0.85} r={0.3}
              rot={[Math.PI / 2.25, 0, Math.PI / 2.6]} />
          </group>
          <Cyl p={[0.17, 0.1, 0.13]} args={[0.02, 0.02, 0.025, 14]} c={BRASS} m={0.9} r={0.3} />
          <GlowRing p={[0, -0.62, 0]} radius={0.42} on={ip.hovered === 'music'} />
        </group>
      </Interactive>
      {/* speakers flanking */}
      {[0.32, 1.52].map((z) => (
        <group key={z} position={[-4.74, 0.635, z]}>
          <RB p={[0, 0.17, 0]} s={[0.24, 0.34, 0.24]} c={CHARCOAL} rad={0.02} r={0.6} />
          <mesh position={[0.125, 0.2, 0]} rotation={[0, Math.PI / 2, 0]}>
            <circleGeometry args={[0.075, 26]} />
            <meshStandardMaterial color="#1c1e22" roughness={0.5} />
          </mesh>
          <mesh position={[0.126, 0.2, 0]} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[0.075, 0.088, 26]} />
            <meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.35} />
          </mesh>
          <mesh position={[0.125, 0.075, 0]} rotation={[0, Math.PI / 2, 0]}>
            <circleGeometry args={[0.032, 20]} />
            <meshStandardMaterial color="#26282e" roughness={0.5} />
          </mesh>
        </group>
      ))}
      {/* vinyl crate */}
      <group position={[-4.55, 0, 1.72]}>
        <B p={[0, 0.16, 0]} s={[0.4, 0.03, 0.4]} c={WALNUT_DARK} />
        {[-0.19, 0.19].map((x) => (
          <B key={x} p={[x, 0.2, 0]} s={[0.025, 0.32, 0.4]} c={WALNUT} />
        ))}
        {[-0.12, -0.04, 0.04, 0.12].map((x, i) => (
          <B key={x} p={[x, 0.3, 0]} s={[0.012, 0.32, 0.32]}
            c={[TEAL, RUST, '#c9a96a', '#31435c'][i]} rot={[0, 0, (i - 1.5) * 0.05]} />
        ))}
      </group>
    </group>
  );
}

/* Laptop on the coffee table */
function Laptop({ ip }: { ip: InteractiveProps }) {
  const code = useMemo(codeTexture, []);
  return (
    <Interactive {...ip} id="laptop">
      <group position={[-3.02, 0.425, 0.12]} rotation={[0, Math.PI / 2 + 0.35, 0]}>
        <RB p={[0, 0.012, 0]} s={[0.36, 0.024, 0.25]} c="#c8c4bb" rad={0.01} r={0.35} />
        <B p={[0, 0.026, -0.01]} s={[0.3, 0.004, 0.17]} c="#2a2c30" shadow={false} />
        <group position={[0, 0.02, -0.125]} rotation={[-0.32, 0, 0]}>
          <RB p={[0, 0.125, 0]} s={[0.36, 0.25, 0.014]} c="#b9b4a9" rad={0.01} r={0.35} />
          <mesh position={[0, 0.125, 0.009]}>
            <planeGeometry args={[0.33, 0.22]} />
            <meshBasicMaterial map={code} />
          </mesh>
        </group>
        <GlowRing p={[0, -0.4, 0]} radius={0.34} on={ip.hovered === 'laptop'} />
      </group>
    </Interactive>
  );
}

/* Gaming setup — elegant desk, dual monitors, subtle cyan */
function Setup({ presence, ip }: { presence: Presence; ip: InteractiveProps }) {
  const playing = presence.activities.find((a) => a.type === 0 || a.type === 5);
  const gameImg = useActivityImage(playing);
  const idle = useMemo(() => screenTexture('The setup', 'ready when you are'), []);
  const code = useMemo(codeTexture, []);
  const doc = useMemo(documentTexture, []);
  const [gameTex, setGameTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!gameImg) return setGameTex(null);
    let live = true;
    new THREE.TextureLoader().load(gameImg, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      if (live) setGameTex(t);
    });
    return () => { live = false; };
  }, [gameImg]);
  const fan = useRef<THREE.Group>(null!);
  useFrame((_, dt) => {
    fan.current.rotation.z -= dt * (playing ? 7 : 1.6);
  });

  return (
    <group>
      <Interactive {...ip} id="setup">
        <group position={[3.3, 0, -3.55]}>
          {/* desk */}
          <RB p={[0, 0.74, 0]} s={[2.3, 0.05, 0.82]} c={WALNUT} rad={0.015} r={0.45} />
          {[-1.05, 1.05].map((x) => (
            <B key={x} p={[x, 0.36, 0]} s={[0.06, 0.72, 0.72]} c={WALNUT_DARK} r={0.55} />
          ))}
          <B p={[0.82, 0.58, -0.18]} s={[0.5, 0.26, 0.4]} c="#4e3626" r={0.55} />
          {/* monitors */}
          {[
            { x: -0.42, ry: 0.1, tex: gameTex || idle },
            { x: 0.48, ry: -0.16, tex: code },
          ].map((mon, i) => (
            <group key={i} position={[mon.x, 0, -0.22]} rotation={[0, mon.ry, 0]}>
              <Cyl p={[0, 0.82, 0]} args={[0.025, 0.025, 0.16, 12]} c={CHARCOAL} m={0.6} r={0.4} />
              <RB p={[0, 0.775, 0.03]} s={[0.26, 0.02, 0.2]} c={CHARCOAL} rad={0.008} />
              <RB p={[0, 1.16, 0]} s={[0.82, 0.5, 0.035]} c="#14161a" rad={0.012} r={0.35} />
              <mesh position={[0, 1.16, 0.02]}>
                <planeGeometry args={[0.78, 0.46]} />
                <meshBasicMaterial map={mon.tex} />
              </mesh>
            </group>
          ))}
          {/* light bar */}
          <Cyl p={[-0.42, 1.45, -0.2]} args={[0.016, 0.016, 0.6, 12]} c={CHARCOAL} rot={[0, 0, Math.PI / 2]} />
          <mesh position={[-0.42, 1.435, -0.19]}>
            <boxGeometry args={[0.56, 0.008, 0.02]} />
            <meshStandardMaterial color="#ffe2b0" emissive="#ffc98a" emissiveIntensity={2} />
          </mesh>
          {/* keyboard + mouse + mug */}
          <group position={[-0.18, 0.775, 0.14]} rotation={[0, 0.03, 0]}>
            <RB p={[0, 0, 0]} s={[0.72, 0.03, 0.24]} c="#26282e" rad={0.01} r={0.5} />
            {Array.from({ length: 4 }).map((_, r) =>
              Array.from({ length: 13 }).map((_, cIdx) => (
                <B key={`${r}-${cIdx}`} shadow={false}
                  p={[-0.31 + cIdx * 0.052, 0.02, -0.08 + r * 0.052]}
                  s={[0.042, 0.012, 0.042]} c={(r + cIdx) % 7 === 0 ? '#3d6b6a' : '#33363e'} r={0.6} />
              )),
            )}
          </group>
          <mesh position={[0.42, 0.79, 0.16]} scale={[0.65, 0.45, 1]} castShadow>
            <sphereGeometry args={[0.055, 20, 14]} />
            <meshStandardMaterial color="#26282e" roughness={0.4} />
          </mesh>
          <Cyl p={[-0.78, 0.815, 0.18]} args={[0.042, 0.036, 0.1, 18]} c={RUST} r={0.45} />
          <Cyl p={[-0.78, 0.862, 0.18]} args={[0.037, 0.037, 0.008, 18]} c="#4a2f1d" r={0.3} />
          {/* desk lamp */}
          <group position={[0.98, 0.765, -0.24]}>
            <Cyl p={[0, 0.015, 0]} args={[0.09, 0.1, 0.03, 20]} c={BRASS} m={0.9} r={0.3} />
            <Cyl p={[-0.06, 0.22, 0]} args={[0.012, 0.012, 0.46, 10]} c={BRASS} m={0.9} r={0.3} rot={[0, 0, 0.28]} />
            <mesh position={[-0.17, 0.46, 0]} rotation={[0, 0, 0.7]} castShadow>
              <coneGeometry args={[0.085, 0.16, 24, 1, true]} />
              <meshStandardMaterial color={TEAL} roughness={0.45} side={THREE.DoubleSide} />
            </mesh>
            <pointLight position={[-0.2, 0.42, 0.05]} intensity={3.2} distance={3.2} decay={1.9} color="#ffd9a3" />
          </group>
          {/* PC tower with a quiet fan ring */}
          <group position={[1.02, 0.765, 0.12]}>
            <RB p={[0, 0.24, 0]} s={[0.24, 0.48, 0.44]} c="#1b1d21" rad={0.02} r={0.4} />
            <B p={[-0.125, 0.24, 0]} s={[0.012, 0.42, 0.38]} c="#101216" r={0.2} />
            <group ref={fan} position={[-0.135, 0.3, 0]} rotation={[0, -Math.PI / 2, 0]}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <B key={i} shadow={false} p={[Math.cos(i) * 0.045, Math.sin(i) * 0.045, 0]}
                  s={[0.075, 0.03, 0.006]} c="#2c3038" rot={[0, 0, i + 0.6]} />
              ))}
            </group>
            <mesh position={[-0.136, 0.3, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <ringGeometry args={[0.082, 0.092, 36]} />
              <meshStandardMaterial color="#7fd4ff" emissive="#38b6e8"
                emissiveIntensity={playing ? 2.2 : 0.7} />
            </mesh>
          </group>
          <GlowRing p={[0, 0.015, 0.55]} radius={1.15} on={ip.hovered === 'setup'} />
        </group>
      </Interactive>

      {/* resume document on the desk */}
      <Interactive {...ip} id="resume">
        <group position={[2.42, 0.77, -3.3]} rotation={[0, 0.28, 0]}>
          <B p={[0, 0.004, 0]} s={[0.24, 0.008, 0.34]} c="#e9e2d2" rot={[0, 0.06, 0]} />
          <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.23, 0.33]} />
            <meshStandardMaterial map={doc} roughness={0.85} />
          </mesh>
          <Cyl p={[0.17, 0.012, 0.05]} args={[0.006, 0.006, 0.17, 8]} c={BRASS} m={0.9} r={0.3}
            rot={[Math.PI / 2, 0, 0.4]} />
        </group>
      </Interactive>

      {/* chair */}
      <group position={[3.58, 0, -2.48]} rotation={[0, Math.PI + 0.18, 0]}>
        <RB p={[0, 0.48, 0]} s={[0.54, 0.09, 0.52]} c="#3c4048" rad={0.04} r={0.85} />
        <RB p={[0, 0.92, 0.28]} s={[0.52, 0.78, 0.1]} c="#434854" rad={0.05} r={0.85} rot={[-0.1, 0, 0]} />
        <RB p={[0, 1.38, 0.33]} s={[0.3, 0.14, 0.08]} c="#3c4048" rad={0.04} rot={[-0.1, 0, 0]} />
        {[-0.3, 0.3].map((x) => (
          <group key={x}>
            <Cyl p={[x, 0.58, 0.05]} args={[0.02, 0.02, 0.22, 10]} c={CHARCOAL} m={0.6} r={0.4} />
            <RB p={[x, 0.7, 0.02]} s={[0.09, 0.035, 0.34]} c="#33363e" rad={0.015} />
          </group>
        ))}
        <Cyl p={[0, 0.26, 0]} args={[0.03, 0.03, 0.4, 12]} c={CHARCOAL} m={0.7} r={0.35} />
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <group key={i}>
              <B p={[Math.cos(a) * 0.2, 0.06, Math.sin(a) * 0.2]} s={[0.34, 0.03, 0.05]}
                c={CHARCOAL} m={0.6} r={0.4} rot={[0, -a, 0]} />
              <mesh position={[Math.cos(a) * 0.36, 0.035, Math.sin(a) * 0.36]} castShadow>
                <sphereGeometry args={[0.035, 14, 10]} />
                <meshStandardMaterial color="#1e2024" roughness={0.5} />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

/* Bookshelf — the projects, styled like a library */
function Bookshelf({ ip }: { ip: InteractiveProps }) {
  const bookCols = [TEAL, RUST, '#c9a96a', '#31435c', '#7d8471', '#8a4b3a', '#e3d5ba', '#4a5568'];
  const shelfBooks = (y: number, seed: number) => {
    const out = [];
    let x = -0.62;
    let n = seed;
    while (x < 0.55) {
      n = (n * 16807) % 2147483647;
      const w = 0.035 + (n % 30) / 1000;
      const h = 0.24 + (n % 90) / 1000;
      out.push(
        <B key={x} p={[x + w / 2, y + h / 2, 0]} s={[w, h, 0.2]}
          c={bookCols[n % bookCols.length]} r={0.85} rot={[0, 0, n % 11 === 0 ? 0.09 : 0]} />,
      );
      x += w + 0.006;
      if (n % 7 === 0) x += 0.09;
    }
    return out;
  };
  return (
    <Interactive {...ip} id="projects">
      <group position={[-4.02, 0, -3.72]}>
        <B p={[-0.78, 1.1, 0]} s={[0.05, 2.2, 0.36]} c={WALNUT_DARK} r={0.55} />
        <B p={[0.78, 1.1, 0]} s={[0.05, 2.2, 0.36]} c={WALNUT_DARK} r={0.55} />
        <B p={[0, 2.22, 0]} s={[1.62, 0.06, 0.38]} c={WALNUT_DARK} r={0.55} />
        <B p={[0, 0.06, 0]} s={[1.62, 0.12, 0.38]} c={WALNUT_DARK} r={0.55} />
        <B p={[0, 1.1, -0.17]} s={[1.56, 2.2, 0.03]} c="#3d2a1c" r={0.7} />
        {[0.62, 1.14, 1.66].map((y) => (
          <B key={y} p={[0, y, 0]} s={[1.52, 0.04, 0.34]} c={WALNUT} r={0.55} />
        ))}
        {shelfBooks(0.12, 1234)}
        {shelfBooks(0.64, 5678)}
        {shelfBooks(1.16, 9012)}
        {/* top shelf: vase, small plant, stacked books */}
        <Cyl p={[-0.45, 1.82, 0]} args={[0.055, 0.075, 0.26, 20]} c="#a9603f" r={0.6} />
        <B p={[0.1, 1.71, 0]} s={[0.34, 0.045, 0.26]} c={TEAL} rot={[0, 0.15, 0]} />
        <B p={[0.1, 1.755, 0]} s={[0.3, 0.04, 0.24]} c="#e8dfca" rot={[0, -0.08, 0]} />
        <Plant p={[0.55, 1.68, 0]} s={0.42} />
        {/* brass ladder rail */}
        <Cyl p={[0, 2.02, 0.24]} args={[0.014, 0.014, 1.5, 10]} c={BRASS} m={0.9} r={0.3} rot={[0, 0, Math.PI / 2]} />
        <GlowRing p={[0, 0.015, 0.55]} radius={0.95} on={ip.hovered === 'projects'} />
      </group>
    </Interactive>
  );
}

/* Gallery wall — experience, as framed pieces on the right wall */
function GalleryWall({ ip }: { ip: InteractiveProps }) {
  const arts = [useMemo(() => artTexture(0), []), useMemo(() => artTexture(1), []), useMemo(() => artTexture(2), [])];
  const frames = [
    { z: -2.45, y: 1.78, w: 0.78, h: 0.98, art: 0 },
    { z: -1.45, y: 1.95, w: 0.62, h: 0.78, art: 1 },
    { z: -1.45, y: 1.08, w: 0.62, h: 0.62, art: 2 },
    { z: -0.55, y: 1.72, w: 0.7, h: 0.9, art: 1 },
  ];
  return (
    <Interactive {...ip} id="experience">
      <group>
        {frames.map((f, i) => (
          <group key={i} position={[4.94, f.y, f.z]} rotation={[0, -Math.PI / 2, 0]}>
            <RB p={[0, 0, 0]} s={[f.w + 0.07, f.h + 0.07, 0.045]} c={WALNUT_DARK} rad={0.012} r={0.5} />
            <B p={[0, 0, 0.026]} s={[f.w + 0.02, f.h + 0.02, 0.01]} c="#f6f0e0" shadow={false} />
            <mesh position={[0, 0, 0.033]}>
              <planeGeometry args={[f.w - 0.08, f.h - 0.08]} />
              <meshStandardMaterial map={arts[f.art]} roughness={0.85} />
            </mesh>
          </group>
        ))}
        {/* picture light */}
        <Cyl p={[4.82, 2.42, -1.5]} args={[0.018, 0.018, 1.9, 12]} c={BRASS} m={0.9} r={0.3} rot={[Math.PI / 2, 0, 0]} />
        <pointLight position={[4.55, 2.3, -1.5]} intensity={2.6} distance={3.4} decay={1.9} color="#ffdca8" />
        <GlowRing p={[4.35, 0.015, -1.5]} radius={0.9} on={ip.hovered === 'experience'} />
      </group>
    </Interactive>
  );
}

/* Socials — brass medallions on a display cabinet, like awards */
function SocialsCabinet({ onSocial }: { onSocial: (href: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const medallions = useMemo(
    () => SOCIALS.map((s) => ({ ...s, tex: medallionTexture(s.name) })),
    [],
  );
  return (
    <group position={[4.68, 0, 1.9]}>
      {/* cabinet */}
      <RB p={[0, 0.5, 0]} s={[0.5, 1.0, 2.3]} c={WALNUT} rad={0.03} r={0.55} />
      <B p={[0, 1.015, 0]} s={[0.54, 0.035, 2.36]} c="#e9e2d2" r={0.3} />
      {[-0.58, 0, 0.58].map((z) => (
        <B key={z} p={[-0.255, 0.5, z]} s={[0.015, 0.82, 0.5]} c="#6b4a34" shadow={false} />
      ))}
      {[-1.02, 1.02].map((z) => (
        <Cyl key={z} p={[-0.14, 0.045, z]} args={[0.02, 0.016, 0.09, 10]} c={BRASS} m={0.9} r={0.3} />
      ))}
      {/* two display shelves on the wall above */}
      {[1.62, 2.18].map((y) => (
        <group key={y}>
          <B p={[0.08, y, 0]} s={[0.34, 0.04, 2.3]} c={WALNUT_DARK} r={0.5} />
          {[-1.0, 1.0].map((z) => (
            <B key={z} p={[0.16, y - 0.09, z]} s={[0.05, 0.16, 0.04]} c={BRASS} m={0.85} r={0.35} />
          ))}
        </group>
      ))}
      {/* medallions on stands */}
      {medallions.map((s, i) => {
        const top = i < 3;
        const z = top ? -0.72 + i * 0.72 : -0.38 + (i - 3) * 0.76;
        const y = top ? 2.2 : 1.64;
        const isHover = hover === s.name;
        return (
          <group
            key={s.name}
            position={[0.02, y, z]}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta < 6) onSocial(s.href);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHover(s.name);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHover(null);
              document.body.style.cursor = '';
            }}
          >
            <Cyl p={[0, 0.02, 0]} args={[0.09, 0.11, 0.04, 20]} c={WALNUT_DARK} r={0.5} />
            <Cyl p={[0.03, 0.12, 0]} args={[0.012, 0.012, 0.18, 10]} c={BRASS} m={0.9} r={0.3} rot={[0, 0, 0.18]} />
            <group position={[-0.02, 0.3, 0]} rotation={[0, -Math.PI / 2, 0]} scale={isHover ? 1.09 : 1}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.19, 0.19, 0.028, 40]} />
                <meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.3}
                  emissive="#8a6a30" emissiveIntensity={isHover ? 0.55 : 0.12} />
              </mesh>
              <mesh position={[0, 0, 0.016]}>
                <circleGeometry args={[0.182, 40]} />
                <meshStandardMaterial map={s.tex} metalness={0.55} roughness={0.38} />
              </mesh>
            </group>
          </group>
        );
      })}
      {/* a vase + books on the cabinet top */}
      <Cyl p={[0, 1.17, -0.92]} args={[0.05, 0.08, 0.28, 20]} c={TEAL} r={0.45} />
      <B p={[0, 1.055, 0.95]} s={[0.3, 0.04, 0.4]} c={RUST} rot={[0, 0.1, 0]} />
      <B p={[0, 1.095, 0.95]} s={[0.26, 0.038, 0.36]} c="#e8dfca" rot={[0, -0.06, 0]} />
    </group>
  );
}

/* Sponsor — his QR, framed on the wall by the door */
function SponsorFrame({ ip }: { ip: InteractiveProps }) {
  const qr = useTexture('payment-qr.png');
  qr.colorSpace = THREE.SRGBColorSpace;
  return (
    <Interactive {...ip} id="sponsor">
      <group position={[4.94, 1.72, 3.35]} rotation={[0, -Math.PI / 2, 0]}>
        <RB p={[0, 0, 0]} s={[0.62, 0.78, 0.045]} c={WALNUT_DARK} rad={0.012} r={0.5} />
        <B p={[0, 0, 0.026]} s={[0.55, 0.71, 0.01]} c="#fbf8f1" shadow={false} />
        <mesh position={[0, 0.02, 0.033]}>
          <planeGeometry args={[0.48, 0.48]} />
          <meshBasicMaterial map={qr} />
        </mesh>
        <GlowRing p={[0, -1.7, 0.55]} radius={0.5} on={ip.hovered === 'sponsor'} />
      </group>
    </Interactive>
  );
}

/* About — framed portrait on a side table by the sofa */
function AboutFrame({ ip, status }: { ip: InteractiveProps; status: string }) {
  const photo = useTexture('avatar.jpg');
  photo.colorSpace = THREE.SRGBColorSpace;
  const dotColor = { online: '#23a55a', idle: '#f0b232', dnd: '#f23f43', offline: '#80848e' }[status] || '#80848e';
  return (
    <group>
      {/* side table */}
      <group position={[-1.78, 0, 1.72]}>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.3, 0.3, 0.035, 32]} />
          <meshStandardMaterial color={WALNUT} roughness={0.45} />
        </mesh>
        <Cyl p={[0, 0.28, 0]} args={[0.028, 0.028, 0.54, 12]} c={BRASS} m={0.9} r={0.3} />
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.2, 0.23, 0.04, 28]} />
          <meshStandardMaterial color={WALNUT_DARK} roughness={0.5} />
        </mesh>
        <B p={[0.1, 0.6, 0.08]} s={[0.24, 0.035, 0.32]} c={TEAL} rot={[0, 0.4, 0]} />
      </group>
      <Interactive {...ip} id="about">
        <group position={[-1.86, 0.78, 1.62]} rotation={[-0.1, 0.85, 0]}>
          <RB p={[0, 0, 0]} s={[0.34, 0.42, 0.03]} c={BRASS} rad={0.01} r={0.35} />
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.29, 0.37]} />
            <meshStandardMaterial map={photo} roughness={0.6} />
          </mesh>
          <mesh position={[0.125, -0.165, 0.024]}>
            <sphereGeometry args={[0.026, 16, 12]} />
            <meshStandardMaterial color={dotColor} emissive={dotColor} emissiveIntensity={0.7} />
          </mesh>
          <B p={[0, -0.14, -0.07]} s={[0.03, 0.3, 0.02]} c={WALNUT_DARK} rot={[0.5, 0, 0]} />
          <GlowRing p={[0, -0.76, 0]} radius={0.4} on={ip.hovered === 'about'} />
        </group>
      </Interactive>
    </group>
  );
}

/* Dust motes drifting in the warm light */
function Dust() {
  const ref = useRef<THREE.Points>(null!);
  const positions = useMemo(() => {
    const arr = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      arr[i * 3] = -4.4 + Math.random() * 8.8;
      arr[i * 3 + 1] = 0.3 + Math.random() * 2.6;
      arr[i * 3 + 2] = -3.6 + Math.random() * 7.2;
    }
    return arr;
  }, []);
  useFrame(({ clock }) => {
    ref.current.rotation.y = clock.elapsedTime * 0.008;
    ref.current.position.y = Math.sin(clock.elapsedTime * 0.16) * 0.05;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffe9c4" size={0.008} transparent opacity={0.2} depthWrite={false} />
    </points>
  );
}

export default function Room({
  presence,
  onSelect,
  onSocial,
  catState,
  kairoWaving,
}: {
  presence: Presence;
  onSelect: (id: RoomObjectId) => void;
  onSocial: (href: string) => void;
  catState: CatState;
  kairoWaving: boolean;
}) {
  const [hovered, setHovered] = useState<RoomObjectId | null>(null);
  const ip: InteractiveProps = { id: 'setup', hovered, setHovered, onSelect, children: null };
  const dim = presence.status === 'offline';
  return (
    <group>
      {/* cinematic warm lighting */}
      <hemisphereLight args={['#fff1dc', '#4a3b2c', dim ? 0.5 : 0.75]} />
      <ambientLight intensity={dim ? 0.16 : 0.24} color="#ffe8cc" />
      <directionalLight
        position={[-1.5, 4.6, -7.5]}
        intensity={dim ? 0.55 : 1.15}
        color="#cfe4ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0004}
      />
      <pointLight position={[0.5, 2.9, 0.6]} intensity={dim ? 5 : 9} distance={11} decay={1.7} color="#ffdfae" />
      <pointLight position={[3.3, 2.5, -2.4]} intensity={3.4} distance={5.5} decay={1.8} color="#ffe2b8" />

      <Architecture />
      <WindowWall />
      <SofaArea {...ip} laptop={<Laptop ip={ip} />} />
      <TvWall presence={presence} ip={ip} />
      <Setup presence={presence} ip={ip} />
      <Bookshelf ip={ip} />
      <GalleryWall ip={ip} />
      <SocialsCabinet onSocial={onSocial} />
      <SponsorFrame ip={ip} />
      <AboutFrame ip={ip} status={presence.status} />
      <Dust />

      <group
        onPointerOver={(e) => { e.stopPropagation(); setHovered('cat'); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHovered(null); document.body.style.cursor = ''; }}
      >
        <Cat state={catState} hovered={hovered === 'cat'} onClick={() => onSelect('cat')} />
      </group>
      <group
        onPointerOver={(e) => { e.stopPropagation(); setHovered('kairo'); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHovered(null); document.body.style.cursor = ''; }}
      >
        <Kairo hovered={hovered === 'kairo'} waving={kairoWaving} onClick={() => onSelect('kairo')} />
      </group>
    </group>
  );
}
