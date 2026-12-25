import { useEffect, useRef } from "react";

const N = 120;

function build() {
  const pts: { x: number; y: number; z: number }[] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const k = 0.9 + (((i * 7919) % 17) / 17) * 0.18;
    pts.push({ x: Math.cos(g * i) * r * k, y: y * k, z: Math.sin(g * i) * r * k });
  }
  const edges: [number, number][] = [];
  const adj: number[][] = pts.map(() => []);
  const seen = new Set<string>();
  pts.forEach((a, i) => {
    pts
      .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 }))
      .filter((o) => o.j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 3)
      .forEach((o) => {
        const key = i < o.j ? `${i}-${o.j}` : `${o.j}-${i}`;
        if (seen.has(key)) return;
        seen.add(key);
        edges.push([i, o.j]);
        adj[i].push(edges.length - 1);
        adj[o.j].push(edges.length - 1);
      });
  });
  return { pts, edges, adj };
}
const MODEL = build();

const rgb = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

interface Pulse {
  e: number;
  from: number;
  t: number;
}

export function Orb3D({ color, busy, className = "" }: { color: string; busy: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const [cr, cg, cb] = rgb(color);
    const col = (a: number) => `rgba(${cr},${cg},${cb},${a})`;
    const { pts, edges, adj } = MODEL;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lit = new Float32Array(N);
    const proj = pts.map(() => ({ x: 0, y: 0, s: 0, z: 0 }));
    const pulses: Pulse[] = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let time = 0;
    let yaw = 0.6;
    let speed = 0.22;
    let tx = 0;
    let ty = 0;
    let mx = 0;
    let my = 0;

    const resize = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      cv.width = Math.max(1, w * dpr);
      cv.height = Math.max(1, h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const spawn = (edge: number, from: number) => pulses.push({ e: edge, from, t: 0 });

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const fast = busyRef.current;
      speed += ((fast ? 1.2 : 0.22) - speed) * Math.min(1, dt * 3);
      yaw += dt * speed;
      mx += (tx - mx) * Math.min(1, dt * 4);
      my += (ty - my) * Math.min(1, dt * 4);

      const yw = yaw + mx * 0.45;
      const pitch = 0.3 + my * 0.25;
      const cy = Math.cos(yw);
      const sy = Math.sin(yw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const R = Math.min(w, h) * 0.34 * (1 + Math.sin(time * 1.3) * 0.015);
      const cx = w / 2;
      const cyy = h / 2;
      const F = 3.2;
      const P = (x: number, y: number, z: number) => {
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y2 = y * cp - z1 * sp;
        const z2 = y * sp + z1 * cp;
        const s = F / (F + z2);
        return { x: cx + x1 * R * s, y: cyy + y2 * R * s, s, z: z2 };
      };
      pts.forEach((p, i) => (proj[i] = P(p.x, p.y, p.z)));

      ctx.clearRect(0, 0, w, h);

      const fl = ctx.createRadialGradient(cx, cyy + R * 1.35, 0, cx, cyy + R * 1.35, R * 1.1);
      fl.addColorStop(0, col(0.22));
      fl.addColorStop(1, col(0));
      ctx.save();
      ctx.translate(0, cyy + R * 1.35);
      ctx.scale(1, 0.16);
      ctx.translate(0, -(cyy + R * 1.35));
      ctx.fillStyle = fl;
      ctx.beginPath();
      ctx.arc(cx, cyy + R * 1.35, R * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const g = ctx.createRadialGradient(cx, cyy, 0, cx, cyy, R * 1.6);
      g.addColorStop(0, col(fast ? 0.34 : 0.2));
      g.addColorStop(0.45, col(0.07));
      g.addColorStop(1, col(0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      const ring = (radius: number, tilt: number, off: number, speedMul: number) => {
        const ct = Math.cos(tilt);
        const st = Math.sin(tilt);
        const at = (a: number) => {
          const x = Math.cos(a) * radius;
          const z = Math.sin(a) * radius;
          return P(x * ct, x * st, z);
        };
        const steps = 72;
        let prev = at(off);
        ctx.lineWidth = 1;
        for (let k = 1; k <= steps; k++) {
          const cur = at(off + (k / steps) * Math.PI * 2);
          const depth = (1 - (cur.z + prev.z) / 2 / radius) / 2;
          ctx.strokeStyle = col(0.05 + depth * 0.2);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(cur.x, cur.y);
          ctx.stroke();
          prev = cur;
        }
        const sat = at(off + time * speedMul * (fast ? 2.2 : 1));
        const depth = (1 - sat.z / radius) / 2;
        ctx.fillStyle = col(0.5 + depth * 0.5);
        ctx.shadowColor = col(1);
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(sat.x, sat.y, (2 + depth * 1.8) * sat.s, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      };
      ring(1.55, 0.5, 0, 0.9);
      ring(1.32, -0.75, 2, -0.65);

      edges.forEach(([a, b], idx) => {
        const pa = proj[a];
        const pb = proj[b];
        const depth = (1 - (pa.z + pb.z) / 2) / 2;
        ctx.strokeStyle = col(Math.min(0.85, 0.04 + depth * 0.26 + (lit[a] + lit[b]) * 0.22));
        ctx.lineWidth = 0.6 + depth * 0.7;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        void idx;
      });

      const cap = fast ? 34 : 12;
      if (pulses.length < cap && Math.random() < (fast ? 0.9 : 0.1)) {
        const from = Math.floor(Math.random() * N);
        const list = adj[from];
        spawn(list[Math.floor(Math.random() * list.length)], from);
        lit[from] = 1;
      }
      for (let k = pulses.length - 1; k >= 0; k--) {
        const p = pulses[k];
        p.t += dt * (fast ? 2.6 : 1.1);
        const [a, b] = edges[p.e];
        const from = p.from === a ? a : b;
        const to = from === a ? b : a;
        const t = Math.min(1, p.t);
        const x = proj[from].x + (proj[to].x - proj[from].x) * t;
        const y = proj[from].y + (proj[to].y - proj[from].y) * t;
        const depth = (1 - (proj[from].z + proj[to].z) / 2) / 2;
        ctx.fillStyle = "#fff";
        ctx.shadowColor = col(1);
        ctx.shadowBlur = 12;
        ctx.globalAlpha = 0.5 + depth * 0.5;
        ctx.beginPath();
        ctx.arc(x, y, 1.8 + depth * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        if (p.t >= 1) {
          lit[to] = 1;
          pulses.splice(k, 1);
          if (Math.random() < 0.8) {
            const list = adj[to].filter((e2) => e2 !== p.e);
            if (list.length) spawn(list[Math.floor(Math.random() * list.length)], to);
          }
        }
      }

      const order = proj.map((_, i) => i).sort((i, j) => proj[j].z - proj[i].z);
      const base = Math.max(0.6, R / 105);
      for (const i of order) {
        lit[i] = Math.max(0, lit[i] - dt * 1.3);
        const p = proj[i];
        const depth = (1 - p.z) / 2;
        const l = lit[i];
        const r = (1.1 + depth * 1.3 + l * 2.4) * p.s * base;
        ctx.fillStyle = l > 0.05 ? col(1) : col(0.25 + depth * 0.6);
        if (l > 0.05) {
          ctx.shadowColor = col(1);
          ctx.shadowBlur = 14 * l;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      if (!reduce) raf = requestAnimationFrame(frame);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reduce) frame(performance.now());
    });
    ro.observe(cv);
    window.addEventListener("pointermove", onMove);
    frame(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [color]);

  return <canvas ref={ref} className={className} />;
}
