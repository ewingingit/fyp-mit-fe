/* eslint-disable react-hooks/refs -- MagicRings keeps its high-frequency animation state in mutable refs for the requestAnimationFrame loop. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  StyleSheet,
  View,
  type AppStateStatus,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

export type MagicRingsMotion = 'pulse' | 'ripple' | 'breathe';

export interface MagicRingsProps {
  color?: string;
  colorTwo?: string;
  ringCount?: number;
  motion?: MagicRingsMotion;
  speed?: number;
  lineThickness?: number;
  glow?: number;
  baseRadius?: number;
  radiusStep?: number;
  expansion?: number;
  taper?: number;
  rotation?: number;
  spin?: number;
  tilt?: number;
  dispersion?: number;
  grain?: number;
  opacity?: number;
  followMouse?: boolean;
  mouseInfluence?: number;
  hoverScale?: number;
  hoverIntensity?: number;
  parallax?: number;
  clickBurst?: boolean;
  pulseKey?: number;
  intro?: boolean;
  theme?: 'dark' | 'light';
  maxDevicePixelRatio?: number;
  style?: StyleProp<ViewStyle>;
}

interface Burst {
  start: number;
  radius: number;
}

interface RingState {
  radius: number;
  life: number;
  virtual: number;
  mix: number;
  opening: number;
}

interface ArcSegment {
  d: string;
  stroke: string;
  strokeOpacity: number;
  widthFactor: number;
}

const MAX_RINGS = 12;
const MAX_BURSTS = 3;
const MOTIONS: MagicRingsMotion[] = ['pulse', 'ripple', 'breathe'];
const CYCLE = 3.45;
const STAGGER = 0.5;
const DEPTH = 2.6;
const BURST_LIFE = 1.1;
const BURST_SPEED = 0.9;
const ARC_CHUNKS = 10;
const CHUNK_SUBSTEPS = 4;
const HALO_LAYERS = [
  { widthMult: 7.2, alphaMult: 0.09 },
  { widthMult: 3.8, alphaMult: 0.2 },
  { widthMult: 2.0, alphaMult: 0.34 },
] as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

const pulseLife = (t: number) => Math.min(smoothstep(0, 0.7, t), 1 - smoothstep(0.5, 3.25, t));

const parseColor = (value: string): [number, number, number] => {
  const text = String(value || '').trim();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const full = hex[1].length === 3 ? hex[1].replace(/./g, (d) => d + d) : hex[1];
    return [
      parseInt(full.slice(0, 2), 16) / 255,
      parseInt(full.slice(2, 4), 16) / 255,
      parseInt(full.slice(4, 6), 16) / 255,
    ];
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text);
  if (rgb) {
    return [
      clamp(parseFloat(rgb[1]) / 255, 0, 1),
      clamp(parseFloat(rgb[2]) / 255, 0, 1),
      clamp(parseFloat(rgb[3]) / 255, 0, 1),
    ];
  }
  return [0.66, 0.33, 0.97];
};

const toRgbString = (r: number, g: number, b: number) =>
  `rgb(${Math.round(clamp(r, 0, 1) * 255)}, ${Math.round(clamp(g, 0, 1) * 255)}, ${Math.round(clamp(b, 0, 1) * 255)})`;

const mixColor = (
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const prismColor = (c: [number, number, number]): [number, number, number] => {
  const avg = (c[0] + c[1] + c[2]) / 3;
  return [
    (c[0] + (avg - c[0]) * 0.65) * 0.85,
    (c[1] + (avg - c[1]) * 0.65) * 0.85,
    (c[2] + (avg - c[2]) * 0.65) * 0.85,
  ];
};

const angleOf = (vx: number, vy: number) => {
  const ax = Math.abs(vx);
  const ay = Math.abs(vy);
  const t = Math.min(ax, ay) / Math.max(Math.max(ax, ay), 1e-6);
  const r = t * (0.5 + 0.1738 * (1 - t));
  return ay > ax ? 1 - r : r;
};

const makeProjector = (tiltX: number, tiltY: number) => {
  const ax = (tiltX * Math.PI) / 180;
  const ay = (tiltY * Math.PI) / 180;
  const cx = Math.cos(ax);
  const sx = Math.sin(ax);
  const cy = Math.cos(ay);
  const sy = Math.sin(ay);
  const m0 = cy;
  const m1 = sy * sx;
  const m4 = cx;
  const m6 = (sy * cx) / DEPTH;
  const m7 = -sx / DEPTH;

  return (x: number, y: number): [number, number, number] => {
    const w = m6 * x + m7 * y + 1;
    const invW = w > 1e-4 ? 1 / w : 1e4;
    return [(m0 * x + m1 * y) * invW, (m4 * y) * invW, w];
  };
};

const buildArcPath = (
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  cosRot: number,
  sinRot: number,
  project: (x: number, y: number) => [number, number, number],
  halfW: number,
  halfH: number,
  unit: number
) => {
  let d = '';
  for (let i = 0; i <= CHUNK_SUBSTEPS; i++) {
    const theta = startAngle + ((endAngle - startAngle) * i) / CHUNK_SUBSTEPS;
    const lx = Math.cos(theta) * radius;
    const ly = Math.sin(theta) * radius;
    const px = cx + lx * cosRot - ly * sinRot;
    const py = cy + lx * sinRot + ly * cosRot;
    const [sx, sy] = project(px, py);
    const x = halfW + sx * unit;
    const y = halfH - sy * unit;
    d += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : `L${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return d;
};

export function MagicRings({
  color = '#A855F7',
  colorTwo = '#6366F1',
  ringCount = 6,
  motion = 'pulse',
  speed = 1,
  lineThickness = 2,
  glow = 1,
  baseRadius = 0.35,
  radiusStep = 0.1,
  expansion = 0.1,
  taper = 1.5,
  rotation = 0,
  spin = 0,
  tilt = 0,
  dispersion = 0,
  opacity = 1,
  followMouse = false,
  mouseInfluence = 0.2,
  hoverScale = 1.2,
  hoverIntensity = 1,
  parallax = 0.05,
  clickBurst = true,
  pulseKey = 0,
  intro = true,
  theme = 'dark',
  style,
}: MagicRingsProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [, setTick] = useState(0);

  const light = theme === 'light';
  const clampedRingCount = clamp(Math.round(ringCount), 1, MAX_RINGS);
  const safeMotion: MagicRingsMotion = MOTIONS.includes(motion) ? motion : 'pulse';
  const safeSpeed = Math.max(0, speed);
  const safeLineThickness = Math.max(0.25, lineThickness);
  const safeGlow = clamp(glow, 0, 3);
  const safeBaseRadius = Math.max(0.01, baseRadius);
  const safeRadiusStep = Math.max(0, radiusStep);
  const safeTaper = Math.max(0.5, taper);
  const safeRotation = (rotation * Math.PI) / 180;
  const safeTilt = clamp(tilt, -80, 80);
  const safeDispersion = clamp(dispersion, 0, 1);
  const safeOpacity = clamp(opacity, 0, 1);
  const safeHoverScale = Math.max(0.5, hoverScale);
  const safeHoverIntensity = Math.max(0, hoverIntensity);

  const firstColor = useMemo(() => parseColor(color), [color]);
  const secondColor = useMemo(() => parseColor(colorTwo), [colorTwo]);

  const settingsRef = useRef({
    firstColor,
    secondColor,
    ringCount: clampedRingCount,
    motion: safeMotion,
    speed: safeSpeed,
    lineThickness: safeLineThickness,
    glow: safeGlow,
    baseRadius: safeBaseRadius,
    radiusStep: safeRadiusStep,
    expansion,
    taper: safeTaper,
    rotation: safeRotation,
    spin,
    tilt: safeTilt,
    dispersion: safeDispersion,
    opacity: safeOpacity,
    followMouse,
    mouseInfluence,
    hoverScale: safeHoverScale,
    hoverIntensity: safeHoverIntensity,
    parallax,
    clickBurst,
    intro,
    light,
  });

  settingsRef.current = {
    firstColor,
    secondColor,
    ringCount: clampedRingCount,
    motion: safeMotion,
    speed: safeSpeed,
    lineThickness: safeLineThickness,
    glow: safeGlow,
    baseRadius: safeBaseRadius,
    radiusStep: safeRadiusStep,
    expansion,
    taper: safeTaper,
    rotation: safeRotation,
    spin,
    tilt: safeTilt,
    dispersion: safeDispersion,
    opacity: safeOpacity,
    followMouse,
    mouseInfluence,
    hoverScale: safeHoverScale,
    hoverIntensity: safeHoverIntensity,
    parallax,
    clickBurst,
    intro,
    light,
  };

  const sizeRef = useRef(size);
  sizeRef.current = size;

  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  const animRef = useRef({
    time: intro && safeSpeed > 0 ? 0 : 1.6,
    clock: 0,
    last: 0,
    introLive: intro && safeSpeed > 0,
    raf: 0,
    appActive: AppState.currentState === 'active',
    pointerX: 0,
    pointerY: 0,
    inside: false,
    springX: 0,
    springY: 0,
    vx: 0,
    vy: 0,
    hover: 0,
    hoverVelocity: 0,
    bursts: [] as Burst[],
  });

  const wakeRef = useRef<(() => void) | null>(null);
  const pulseKeyRef = useRef(pulseKey);

  useEffect(() => {
    if (pulseKeyRef.current === pulseKey) return;
    pulseKeyRef.current = pulseKey;
    const s = settingsRef.current;
    const state = animRef.current;
    if (!s.clickBurst || reducedRef.current) return;
    state.bursts.push({
      start: state.clock,
      radius: Math.max(0.04, s.baseRadius * 0.45),
    });
    if (state.bursts.length > MAX_BURSTS) state.bursts.shift();
    wakeRef.current?.();
  }, [pulseKey]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!mounted) return;
        setReducedMotion(enabled);
        if (enabled) {
          animRef.current.introLive = false;
          animRef.current.time = 1.6;
        }
        wakeRef.current?.();
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReducedMotion(enabled);
      if (enabled) animRef.current.introLive = false;
      wakeRef.current?.();
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    const state = animRef.current;

    const tick = (now: number) => {
      state.raf = 0;
      if (!state.appActive) return;

      const s = settingsRef.current;
      const reduced = reducedRef.current;
      const dt = clamp((now - state.last) / 1000 || 0, 0, 0.05);
      state.last = Math.max(state.last, now);
      state.clock += dt;
      if (!reduced) state.time += dt * s.speed;

      const { width, height } = sizeRef.current;
      const unit = Math.max(1, Math.min(width || 1, height || 1));
      const targetX = state.inside ? state.pointerX / Math.max(1e-6, (width || unit) / unit) : 0;
      const targetY = state.inside ? state.pointerY / Math.max(1e-6, (height || unit) / unit) : 0;

      const stiffness = 70;
      const damping = 2 * Math.sqrt(stiffness) * 0.9;
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        state.vx += (stiffness * (targetX - state.springX) - damping * state.vx) * h;
        state.vy += (stiffness * (targetY - state.springY) - damping * state.vy) * h;
        state.springX += state.vx * h;
        state.springY += state.vy * h;
        const hoverTarget = state.inside ? 1 : 0;
        state.hoverVelocity +=
          (40 * (hoverTarget - state.hover) - 2 * Math.sqrt(40) * state.hoverVelocity) * h;
        state.hover += state.hoverVelocity * h;
      }

      for (let i = state.bursts.length - 1; i >= 0; i--) {
        if (state.clock - state.bursts[i].start > BURST_LIFE) state.bursts.splice(i, 1);
      }
      if (state.introLive && state.time > (s.ringCount + 2) * STAGGER + CYCLE) {
        state.introLive = false;
      }

      setTick((t) => (t + 1) & 0x3fffffff);

      const settling =
        Math.abs(state.vx) + Math.abs(state.vy) + Math.abs(state.hoverVelocity) > 1e-4 ||
        Math.abs((state.inside ? 1 : 0) - state.hover) > 1e-3;
      const busy = (s.speed > 0 && !reduced) || settling || state.bursts.length > 0 || state.introLive;
      if (busy && state.appActive) {
        state.raf = requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      if (state.raf || !state.appActive) return;
      state.last = performance.now();
      state.raf = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;

    const appSub = AppState.addEventListener('change', (next: AppStateStatus) => {
      state.appActive = next === 'active';
      if (state.appActive) wake();
      else if (state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = 0;
      }
    });

    wake();

    return () => {
      wakeRef.current = null;
      appSub.remove();
      if (state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = 0;
      }
    };
  }, []);

  useEffect(() => {
    wakeRef.current?.();
  });

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);

  const updatePointer = useCallback((event: GestureResponderEvent) => {
    const { width, height } = sizeRef.current;
    if (width <= 0 || height <= 0) return;
    const { locationX, locationY } = event.nativeEvent;
    const unit = Math.max(1, Math.min(width, height));
    const state = animRef.current;
    state.pointerX = (locationX - width / 2) / unit;
    state.pointerY = (height / 2 - locationY) / unit;
    state.inside = locationX >= 0 && locationX <= width && locationY >= 0 && locationY <= height;
  }, []);

  const handleGrant = useCallback(
    (event: GestureResponderEvent) => {
      updatePointer(event);
      const s = settingsRef.current;
      const state = animRef.current;
      if (s.clickBurst && !reducedRef.current) {
        state.bursts.push({
          start: state.clock,
          radius: Math.max(0.04, s.baseRadius * 0.45),
        });
        if (state.bursts.length > MAX_BURSTS) state.bursts.shift();
      }
      wakeRef.current?.();
    },
    [updatePointer]
  );

  const handleMove = useCallback(
    (event: GestureResponderEvent) => {
      updatePointer(event);
      wakeRef.current?.();
    },
    [updatePointer]
  );

  const handleRelease = useCallback(() => {
    animRef.current.inside = false;
    wakeRef.current?.();
  }, []);

  const { width, height } = size;
  const s = settingsRef.current;
  const state = animRef.current;
  const unit = Math.max(1, Math.min(width, height));
  const halfW = width / 2;
  const halfH = height / 2;

  const ringState = (index: number, count: number): RingState => {
    const mix = count > 1 ? index / (count - 1) : 0;
    if (s.motion === 'ripple') {
      const span = count * s.radiusStep + s.expansion;
      const period = CYCLE * Math.max(1, count) * 0.32;
      const phase = state.time / period + index / count;
      const progress = phase - Math.floor(phase);
      const born = state.time - progress * period >= -1e-4 || !state.introLive;
      const life = born ? smoothstep(0, 0.12, progress) * (1 - smoothstep(0.62, 1, progress)) : 0;
      const position = progress * Math.max(1, count - 1);
      return {
        radius: s.baseRadius + progress * span,
        life,
        virtual: position,
        mix: progress,
        opening: 1,
      };
    }
    if (s.motion === 'breathe') {
      const wave = Math.sin((state.time / 4) * Math.PI * 2 - index * 0.55);
      const rise = state.introLive ? smoothstep(index * 0.12, index * 0.12 + 0.9, state.time) : 1;
      return {
        radius: s.baseRadius + index * s.radiusStep + s.expansion * 0.5 * (1 + wave),
        life: (0.78 + 0.22 * wave) * rise,
        virtual: index,
        mix,
        opening: 1,
      };
    }
    const local = state.time - index * STAGGER;
    const t = ((local % CYCLE) + CYCLE) % CYCLE;
    const life = state.introLive && local < 0 ? 0 : pulseLife(t);
    return {
      radius: s.baseRadius + index * s.radiusStep + (1 - Math.pow(1 - t / CYCLE, 2)) * s.expansion,
      life,
      virtual: index,
      mix,
      opening: state.introLive && local < CYCLE ? smoothstep(0, 0.9, local) : 1,
    };
  };

  const haloPaths: ArcSegment[] = [];
  const corePaths: ArcSegment[] = [];

  if (width > 0 && height > 0) {
    const still = reducedMotion ? 0 : 1;
    const scale = 1 + (s.hoverScale - 1) * state.hover * still;
    const mouseX = state.springX * still;
    const mouseY = state.springY * still;
    const leanX = s.tilt - mouseY * s.parallax * 260;
    const leanY = mouseX * s.parallax * 260;
    const project = makeProjector(leanX, leanY);
    const centerX = s.followMouse ? mouseX * s.mouseInfluence : 0;
    const centerY = s.followMouse ? mouseY * s.mouseInfluence : 0;
    const spinBase = s.spin * state.time * 0.6;
    const split = s.dispersion * 0.03;
    const glowScale = (s.light ? 0.35 : 1) * (1 - s.dispersion * 0.4) * s.glow;

    const addRing = (
      radius: number,
      life: number,
      cut: number,
      angle: number,
      shiftX: number,
      shiftY: number,
      mix: number,
      widthMult: number
    ) => {
      if (life <= 0.004 || radius <= 0.002) return;
      const gain = 10 * radius * cut * cut * cut;
      const limit = gain > 6.2 ? Math.cbrt(6.2 / gain) : 2;
      const cosRot = Math.cos(angle);
      const sinRot = Math.sin(angle);
      const baseRgb = mixColor(s.firstColor, s.secondColor, clamp(mix, 0, 1));
      const tintRgb = !s.light && s.dispersion > 0 ? prismColor(baseRgb) : baseRgb;
      const tintStr = toRgbString(tintRgb[0], tintRgb[1], tintRgb[2]);
      const hoverBoost =
        state.hover * s.hoverIntensity * Math.exp(-(shiftX * shiftX + shiftY * shiftY) / 0.03);

      const drawArcs = (r: number, colorStr: string, energyScale: number, widthScale: number) => {
        for (let i = 0; i < ARC_CHUNKS; i++) {
          const midTheta = ((i + 0.5) / ARC_CHUNKS) * Math.PI * 2;
          const a = angleOf(Math.cos(midTheta), Math.sin(midTheta));
          if (a > limit) continue;
          const falloff = Math.max(Math.exp(-gain * a * a * a) - 0.002, 0);
          const energy = life * falloff * (1 + 1.2 * hoverBoost) * energyScale;
          if (energy <= 0.01) continue;

          const startTheta = (i / ARC_CHUNKS) * Math.PI * 2;
          const endTheta = ((i + 1) / ARC_CHUNKS) * Math.PI * 2;
          const d = buildArcPath(
            centerX + shiftX,
            centerY + shiftY,
            r,
            startTheta,
            endTheta,
            cosRot,
            sinRot,
            project,
            halfW,
            halfH,
            unit
          );
          const widthFactor = widthMult * widthScale * Math.max(1 - a, 0.5) * (1 + 0.35 * hoverBoost);
          corePaths.push({
            d,
            stroke: colorStr,
            strokeOpacity: clamp(energy * s.opacity, 0, 1),
            widthFactor,
          });
          if (glowScale > 0.01) {
            haloPaths.push({
              d,
              stroke: colorStr,
              strokeOpacity: clamp(energy * glowScale * s.opacity, 0, 1),
              widthFactor,
            });
          }
        }
      };

      if (s.dispersion > 0) {
        const offset = split * radius;
        drawArcs(Math.max(0.002, radius - offset), 'rgb(255, 110, 110)', 0.65, 0.9);
        drawArcs(radius, tintStr, 0.95, 1.0);
        drawArcs(radius + offset, 'rgb(110, 165, 255)', 0.65, 0.9);
      } else {
        drawArcs(radius, tintStr, 1.0, 1.0);
      }
    };

    for (let i = 0; i < s.ringCount; i++) {
      const rState = ringState(i, s.ringCount);
      let radius = rState.radius * scale;
      let life = rState.life;
      for (const burst of state.bursts) {
        const age = state.clock - burst.start;
        const wave = (burst.radius + age * BURST_SPEED) * scale;
        const fade = Math.pow(Math.max(0, 1 - age / BURST_LIFE), 1.5);
        const gap = (wave - radius) / 0.08;
        radius += 0.04 * Math.exp(-gap * gap) * fade;
        life = Math.min(1.6, life + 0.9 * Math.exp(-gap * gap * 1.6) * fade);
      }
      const cut = Math.pow(s.taper, rState.virtual) / Math.max(0.08, rState.opening);
      const angle = s.rotation + spinBase * (i % 2 ? -1 : 1) * (1 + i * 0.15);
      addRing(
        radius,
        life,
        cut,
        angle,
        i * s.parallax * mouseX,
        i * s.parallax * mouseY,
        rState.mix,
        1
      );
    }

    for (const burst of state.bursts) {
      const age = state.clock - burst.start;
      const fade = Math.pow(Math.max(0, 1 - age / BURST_LIFE), 1.5);
      const radius = (burst.radius + age * BURST_SPEED) * scale;
      addRing(radius, 1.5 * fade, 0.85, s.rotation, 0, 0, clamp(age / BURST_LIFE, 0, 1), 1.15);
    }
  }

  return (
    <View
      style={[styles.container, style]}
      onLayout={handleLayout}
      onStartShouldSetResponder={() => clickBurst || followMouse || parallax !== 0}
      onMoveShouldSetResponder={() => followMouse || parallax !== 0}
      onResponderGrant={handleGrant}
      onResponderMove={handleMove}
      onResponderRelease={handleRelease}
      onResponderTerminate={handleRelease}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {width > 0 && height > 0 && (
        <Svg width={width} height={height} style={[styles.canvas, { pointerEvents: 'none' }]}>
          <G>
            {haloPaths.map((seg, i) =>
              HALO_LAYERS.map((layer, l) => (
                <Path
                  key={`h-${i}-${l}`}
                  d={seg.d}
                  fill="none"
                  stroke={seg.stroke}
                  strokeWidth={s.lineThickness * seg.widthFactor * layer.widthMult}
                  strokeOpacity={clamp(seg.strokeOpacity * layer.alphaMult, 0, 1)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))
            )}
            {corePaths.map((seg, i) => (
              <Path
                key={`c-${i}`}
                d={seg.d}
                fill="none"
                stroke={seg.stroke}
                strokeWidth={s.lineThickness * seg.widthFactor}
                strokeOpacity={seg.strokeOpacity}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </G>
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  canvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

export default MagicRings;
