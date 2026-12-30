import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';

export type CatState = 'online' | 'dnd' | 'idle' | 'offline';

/**
 * Where the cat lives for each Discord status. Positions are world-space
 * anchors in the apartment; the cat glides between them and re-poses.
 *  online  → sitting awake on the rug by the sofa
 *  dnd     → up on the desk, busy at the keyboard
 *  idle    → on the window seat, looking out at the city
 *  offline → curled asleep on the sofa
 */
export const CAT_SPOTS: Record<CatState, { pos: [number, number, number]; yaw: number }> = {
  online: { pos: [-0.55, 0.02, 0.85], yaw: 2.45 },
  dnd: { pos: [2.88, 0.78, -3.4], yaw: Math.PI },
  idle: { pos: [-1.55, 0.56, -3.62], yaw: Math.PI },
  offline: { pos: [-1.72, 0.52, 0.62], yaw: 1.15 },
};

const FUR = '#d99a5b';
const FUR_DARK = '#b97a3e';
const CREAM = '#f3e4cb';
const PINK = '#e8a7a0';

function Ear({ side }: { side: 1 | -1 }) {
  return (
    <group position={[0.085 * side, 0.13, 0]} rotation={[0, 0, -0.28 * side]}>
      <mesh castShadow>
        <coneGeometry args={[0.055, 0.13, 4]} />
        <meshStandardMaterial color={FUR} roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, -0.012, 0.028]} rotation={[0.1, 0, 0]}>
        <coneGeometry args={[0.03, 0.08, 4]} />
        <meshStandardMaterial color={PINK} roughness={0.9} flatShading />
      </mesh>
    </group>
  );
}

export function Cat({
  state,
  onClick,
  hovered,
}: {
  state: CatState;
  onClick: () => void;
  hovered: boolean;
}) {
  const root = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const tail = useRef<THREE.Group>(null!);
  const pawL = useRef<THREE.Group>(null!);
  const pawR = useRef<THREE.Group>(null!);
  const eyeL = useRef<THREE.Mesh>(null!);
  const eyeR = useRef<THREE.Mesh>(null!);
  const zzz = useRef<THREE.Group>(null!);
  const cur = useRef({
    pos: new THREE.Vector3(...CAT_SPOTS[state].pos),
    yaw: CAT_SPOTS[state].yaw,
    curl: state === 'offline' ? 1 : 0,
    sit: state === 'offline' ? 0 : 1,
  });

  const tailCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.02, -0.16),
        new THREE.Vector3(0.1, 0.03, -0.3),
        new THREE.Vector3(0.24, 0.06, -0.34),
        new THREE.Vector3(0.34, 0.14, -0.26),
      ]),
    [],
  );
  const tailGeo = useMemo(() => new THREE.TubeGeometry(tailCurve, 20, 0.032, 8), [tailCurve]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const c = cur.current;
    const spot = CAT_SPOTS[state];
    const k = 1 - Math.exp(-dt * 2.2);
    c.pos.lerp(new THREE.Vector3(...spot.pos), k);
    let dy = spot.yaw - c.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    c.yaw += dy * k;
    c.curl = THREE.MathUtils.lerp(c.curl, state === 'offline' ? 1 : 0, k);
    c.sit = THREE.MathUtils.lerp(c.sit, state === 'offline' ? 0 : 1, k);

    const breathe = Math.sin(t * (state === 'offline' ? 1.5 : 2.4)) * 0.012;
    root.current.position.copy(c.pos);
    root.current.rotation.y = c.yaw;
    // body: upright sitting loaf → curled sleeping disc
    body.current.scale.set(1 + c.curl * 0.25, (1 - c.curl * 0.42) * (1 + breathe), 1 + c.curl * 0.3);
    body.current.rotation.x = c.curl * 0.12;
    // head: alert / busy nodding at keyboard / gazing out / tucked down
    const nod = state === 'dnd' ? Math.sin(t * 5.2) * 0.07 : 0;
    const gaze = state === 'idle' ? Math.sin(t * 0.4) * 0.16 : state === 'online' ? Math.sin(t * 0.7) * 0.22 : 0;
    head.current.position.set(0, 0.34 - c.curl * 0.17, 0.1 + c.curl * 0.1);
    head.current.rotation.set(c.curl * 0.85 + nod + (state === 'dnd' ? 0.38 : 0), gaze, c.curl * 0.35);
    // paws: typing when busy
    const type = state === 'dnd' ? Math.abs(Math.sin(t * 9)) * 0.05 : 0;
    const type2 = state === 'dnd' ? Math.abs(Math.cos(t * 9)) * 0.05 : 0;
    pawL.current.position.y = type;
    pawR.current.position.y = type2;
    pawL.current.rotation.x = -0.5 - c.curl * 0.9;
    pawR.current.rotation.x = -0.5 - c.curl * 0.9;
    // tail sway (still when asleep except a slow flick)
    tail.current.rotation.y =
      state === 'offline' ? Math.sin(t * 0.9) * 0.08 : Math.sin(t * 1.8) * 0.28;
    tail.current.rotation.z = c.curl * -0.4;
    // blinking / closed eyes
    const blink = state === 'offline' || Math.sin(t * 0.9) > 0.985 ? 0.08 : 1;
    eyeL.current.scale.y = THREE.MathUtils.lerp(eyeL.current.scale.y, blink, 0.5);
    eyeR.current.scale.y = eyeL.current.scale.y;
    // floating zzz
    if (zzz.current) {
      zzz.current.visible = c.curl > 0.6;
      zzz.current.children.forEach((m, i) => {
        const ph = (t * 0.35 + i * 0.33) % 1;
        m.position.set(0.14 + ph * 0.12, 0.3 + ph * 0.34, 0.16);
        const s = 0.5 + ph * 0.9;
        m.scale.setScalar(s);
        (m as THREE.Mesh).rotation.z = Math.sin(t * 2 + i) * 0.2;
      });
    }
  });

  return (
    <group
      ref={root}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta < 6) onClick();
      }}
    >
      <group ref={body}>
        {/* haunches */}
        <mesh position={[0, 0.13, -0.05]} scale={[1, 0.92, 1.08]} castShadow>
          <sphereGeometry args={[0.185, 28, 22]} />
          <meshStandardMaterial color={FUR} roughness={0.95} />
        </mesh>
        {/* chest */}
        <mesh position={[0, 0.2, 0.07]} scale={[0.86, 1.05, 0.82]} castShadow>
          <sphereGeometry args={[0.15, 28, 22]} />
          <meshStandardMaterial color={FUR} roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.17, 0.155]} scale={[0.62, 0.9, 0.5]}>
          <sphereGeometry args={[0.13, 24, 18]} />
          <meshStandardMaterial color={CREAM} roughness={0.95} />
        </mesh>
        {/* back stripes */}
        {[-0.02, -0.1, -0.17].map((z, i) => (
          <mesh key={i} position={[0, 0.285 - i * 0.028, z]} rotation={[0.5 + i * 0.35, 0, 0]}>
            <torusGeometry args={[0.145 - i * 0.012, 0.014, 8, 24, Math.PI * 0.85]} />
            <meshStandardMaterial color={FUR_DARK} roughness={0.95} />
          </mesh>
        ))}
        {/* front legs + paws */}
        {([pawL, pawR] as const).map((ref, i) => (
          <group key={i} ref={ref} position={[i === 0 ? -0.075 : 0.075, 0.02, 0.16]}>
            <mesh position={[0, 0.09, 0]} castShadow>
              <capsuleGeometry args={[0.034, 0.13, 6, 12]} />
              <meshStandardMaterial color={FUR} roughness={0.95} />
            </mesh>
            <mesh position={[0, 0.012, 0.035]} scale={[1, 0.55, 1.35]}>
              <sphereGeometry args={[0.042, 18, 14]} />
              <meshStandardMaterial color={CREAM} roughness={0.95} />
            </mesh>
          </group>
        ))}
        {/* hind paws peeking out */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0.17 * s, 0.03, 0.1]} scale={[0.8, 0.5, 1.5]} castShadow>
            <sphereGeometry args={[0.055, 18, 14]} />
            <meshStandardMaterial color={FUR} roughness={0.95} />
          </mesh>
        ))}
        {/* tail */}
        <group ref={tail} position={[0, 0.05, -0.08]}>
          <mesh geometry={tailGeo} castShadow>
            <meshStandardMaterial color={FUR} roughness={0.95} />
          </mesh>
          <mesh position={[0.34, 0.14, -0.26]}>
            <sphereGeometry args={[0.038, 14, 12]} />
            <meshStandardMaterial color={CREAM} roughness={0.95} />
          </mesh>
        </group>
      </group>

      {/* head */}
      <group ref={head}>
        <mesh scale={[1.04, 0.94, 0.96]} castShadow>
          <sphereGeometry args={[0.145, 32, 24]} />
          <meshStandardMaterial color={FUR} roughness={0.95} />
        </mesh>
        {/* muzzle + nose */}
        <mesh position={[0, -0.045, 0.115]} scale={[1.15, 0.72, 0.8]}>
          <sphereGeometry args={[0.07, 22, 16]} />
          <meshStandardMaterial color={CREAM} roughness={0.95} />
        </mesh>
        <mesh position={[0, -0.02, 0.172]} rotation={[Math.PI / 2.4, 0, 0]}>
          <coneGeometry args={[0.018, 0.02, 3]} />
          <meshStandardMaterial color={PINK} roughness={0.7} />
        </mesh>
        <Ear side={1} />
        <Ear side={-1} />
        {/* forehead stripes */}
        {[-0.045, 0, 0.045].map((x, i) => (
          <mesh key={i} position={[x, 0.125, 0.055]} rotation={[0.7, 0, x * 2]}>
            <boxGeometry args={[0.016, 0.008, 0.07]} />
            <meshStandardMaterial color={FUR_DARK} roughness={0.95} />
          </mesh>
        ))}
        {/* eyes */}
        {([eyeL, eyeR] as const).map((ref, i) => (
          <mesh key={i} ref={ref} position={[i === 0 ? -0.058 : 0.058, 0.025, 0.128]}>
            <sphereGeometry args={[0.021, 16, 12]} />
            <meshStandardMaterial color="#2b1d12" roughness={0.25} />
          </mesh>
        ))}
        {/* whiskers */}
        {[-1, 1].map((s) =>
          [-0.012, 0.008, 0.028].map((dy, i) => (
            <mesh
              key={`${s}-${i}`}
              position={[0.13 * s, -0.035 + dy, 0.13]}
              rotation={[0, s * 0.5, s * (Math.PI / 2 - 0.12 + i * 0.14)]}
            >
              <cylinderGeometry args={[0.0016, 0.0016, 0.17, 4]} />
              <meshStandardMaterial color="#f6efe2" roughness={0.6} transparent opacity={0.75} />
            </mesh>
          )),
        )}
        {/* collar with brass bell */}
        <mesh position={[0, -0.115, 0.01]} rotation={[Math.PI / 2 - 0.25, 0, 0]}>
          <torusGeometry args={[0.105, 0.016, 10, 28]} />
          <meshStandardMaterial color="#274b4a" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.2, 0.085]}>
          <sphereGeometry args={[0.024, 16, 12]} />
          <meshStandardMaterial color="#c9a96a" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>

      {/* zzz — little brass rings drifting up */}
      <group ref={zzz}>
        {[0, 1, 2].map((i) => (
          <mesh key={i}>
            <torusGeometry args={[0.021, 0.0055, 8, 20]} />
            <meshStandardMaterial color="#c9a96a" metalness={0.6} roughness={0.4} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>

      {hovered && (
        <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.3, 0.345, 40]} />
          <meshBasicMaterial color="#e8cf9e" transparent opacity={0.55} />
        </mesh>
      )}
    </group>
  );
}

/** Kairo — the house companion. Rounded ivory shell, brass trim, glowing eyes. */
export function Kairo({
  onClick,
  hovered,
  waving,
}: {
  onClick: () => void;
  hovered: boolean;
  waving: boolean;
}) {
  const root = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!);
  const eyeL = useRef<THREE.Mesh>(null!);
  const eyeR = useRef<THREE.Mesh>(null!);
  const ring = useRef<THREE.Mesh>(null!);

  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    root.current.position.y = 0.06 + Math.sin(t * 1.6) * 0.025;
    // face the visitor, gently
    const toCam = Math.atan2(camera.position.x - 1.35, camera.position.z - 1.8);
    root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, toCam, 0.04);
    head.current.rotation.z = Math.sin(t * 0.9) * 0.06;
    head.current.rotation.x = Math.sin(t * 1.3) * 0.04;
    // wave while greeting, idle sway otherwise
    armR.current.rotation.z = waving
      ? -2.35 + Math.sin(t * 7) * 0.45
      : -0.35 + Math.sin(t * 1.6) * 0.1;
    armL.current.rotation.z = 0.35 + Math.cos(t * 1.6) * 0.1;
    const blink = Math.sin(t * 1.1) > 0.988 ? 0.1 : 1;
    eyeL.current.scale.y = THREE.MathUtils.lerp(eyeL.current.scale.y, blink, 0.5);
    eyeR.current.scale.y = eyeL.current.scale.y;
    ring.current.rotation.z = t * 0.7;
    ring.current.position.y = -0.52 + Math.sin(t * 1.6) * 0.012;
  });

  return (
    <group
      ref={root}
      position={[1.35, 0.06, 1.8]} scale={0.88}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta < 6) onClick();
      }}
    >
      {/* hover base ring */}
      <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.3, 0.012, 10, 48]} />
        <meshStandardMaterial
          color="#c9a96a"
          metalness={0.85}
          roughness={0.3}
          emissive="#8a6a30"
          emissiveIntensity={hovered ? 0.9 : 0.35}
        />
      </mesh>
      {/* body — tapered capsule shell */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <capsuleGeometry args={[0.21, 0.3, 10, 24]} />
        <meshStandardMaterial color="#f1ead9" roughness={0.32} metalness={0.08} />
      </mesh>
      {/* brass belly band + heart light */}
      <mesh position={[0, -0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.205, 0.018, 10, 40]} />
        <meshStandardMaterial color="#c9a96a" metalness={0.9} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.08, 0.2]}>
        <sphereGeometry args={[0.032, 18, 14]} />
        <meshStandardMaterial color="#ffd9a0" emissive="#ffb45e" emissiveIntensity={2.4} />
      </mesh>
      {/* arms */}
      {([armL, armR] as const).map((ref, i) => (
        <group key={i} ref={ref} position={[i === 0 ? -0.22 : 0.22, 0.16, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <capsuleGeometry args={[0.045, 0.17, 8, 14]} />
            <meshStandardMaterial color="#e7ddc8" roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.3, 0]}>
            <sphereGeometry args={[0.052, 16, 12]} />
            <meshStandardMaterial color="#c9a96a" metalness={0.85} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {/* head */}
      <group ref={head} position={[0, 0.52, 0]}>
        <RoundedBox args={[0.46, 0.38, 0.4]} radius={0.13} smoothness={6} castShadow>
          <meshStandardMaterial color="#f4eee0" roughness={0.3} metalness={0.08} />
        </RoundedBox>
        {/* face screen */}
        <RoundedBox args={[0.37, 0.27, 0.03]} radius={0.09} smoothness={5} position={[0, -0.01, 0.19]}>
          <meshStandardMaterial color="#14202b" roughness={0.18} metalness={0.3} />
        </RoundedBox>
        {([eyeL, eyeR] as const).map((ref, i) => (
          <mesh key={i} ref={ref} position={[i === 0 ? -0.085 : 0.085, 0.025, 0.212]}>
            <capsuleGeometry args={[0.02, 0.035, 6, 12]} />
            <meshStandardMaterial color="#bfe9ff" emissive="#7fd4ff" emissiveIntensity={2.6} />
          </mesh>
        ))}
        {/* smile */}
        <mesh position={[0, -0.055, 0.212]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.045, 0.009, 8, 24, Math.PI * 0.85]} />
          <meshStandardMaterial color="#bfe9ff" emissive="#7fd4ff" emissiveIntensity={2.2} />
        </mesh>
        {/* cheeks */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0.135 * s, -0.045, 0.205]} scale={[1, 0.65, 0.4]}>
            <sphereGeometry args={[0.028, 14, 10]} />
            <meshStandardMaterial color="#f2a48f" emissive="#d97a5e" emissiveIntensity={0.7} />
          </mesh>
        ))}
        {/* ear caps + antenna */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0.24 * s, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 0.045, 20]} />
            <meshStandardMaterial color="#c9a96a" metalness={0.9} roughness={0.28} />
          </mesh>
        ))}
        <mesh position={[0, 0.26, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.14, 8]} />
          <meshStandardMaterial color="#8a8378" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.35, 0]}>
          <sphereGeometry args={[0.03, 16, 12]} />
          <meshStandardMaterial color="#ffd9a0" emissive="#ffb45e" emissiveIntensity={2.6} />
        </mesh>
      </group>
    </group>
  );
}
