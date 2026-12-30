import { useEffect, useRef } from "react";

interface LoginParticleIntroProps {
  targetRef: React.RefObject<HTMLImageElement>;
  logoSrc?: string;
  onLogoLanded: () => void;
  onComplete: () => void;
}

interface LogoParticle {
  nx: number;
  ny: number;
  startX: number;
  startY: number;
  swirl: number;
  delay: number;
  trailLag: number;
  sizeFactor: number;
  color: string;
  isWake: boolean;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const LoginParticleIntro = ({
  targetRef,
  logoSrc = "/favicon.ico",
  onLogoLanded,
  onComplete,
}: LoginParticleIntroProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const landedCalledRef = useRef(false);
  const completedCalledRef = useRef(false);

  useEffect(() => {
    let rafId = 0;
    let cancelled = false;

    const finishImmediately = () => {
      if (cancelled) return;
      if (!landedCalledRef.current) {
        landedCalledRef.current = true;
        onLogoLanded();
      }
      if (!completedCalledRef.current) {
        completedCalledRef.current = true;
        onComplete();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finishImmediately();
      }
    };
    const handlePointerDown = () => {
      finishImmediately();
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });

    const img = new Image();
    img.decoding = "async";
    img.src = logoSrc;

    img.onerror = () => {
      finishImmediately();
    };

    img.onload = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) {
        finishImmediately();
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx || !img.naturalWidth || !img.naturalHeight) {
        finishImmediately();
        return;
      }

      const imgAspect = img.naturalWidth / img.naturalHeight;

      // Muestrear píxeles reales del logo (/favicon.ico) en un canvas auxiliar
      const sampleH = 76;
      const sampleW = Math.max(1, Math.round(sampleH * imgAspect));
      const offscreen = document.createElement("canvas");
      offscreen.width = sampleW;
      offscreen.height = sampleH;
      const offCtx = offscreen.getContext("2d");
      if (!offCtx) {
        finishImmediately();
        return;
      }

      offCtx.clearRect(0, 0, sampleW, sampleH);
      offCtx.drawImage(img, 0, 0, sampleW, sampleH);
      const { data } = offCtx.getImageData(0, 0, sampleW, sampleH);

      const vw0 = window.innerWidth;
      const vh0 = window.innerHeight;
      const maxDim = Math.max(vw0, vh0);

      const particles: LogoParticle[] = [];
      for (let y = 0; y < sampleH; y++) {
        for (let x = 0; x < sampleW; x++) {
          const idx = (y * sampleW + x) * 4;
          const a = data[idx + 3];
          if (a <= 44) continue;

          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          const nx = (x + 0.5) / sampleW - 0.5;
          const ny = (y + 0.5) / sampleH - 0.5;

          // Distribución inicial por toda la pantalla completa (100vw x 100vh)
          let startX: number;
          let startY: number;
          if (Math.random() < 0.68) {
            // Dispersión completa en todos los cuadrantes de la pantalla
            startX = Math.random() * vw0;
            startY = Math.random() * vh0;
          } else {
            // Anillo exterior para que entren partículas desde todos los bordes
            const angle = Math.random() * Math.PI * 2;
            const radius = (0.35 + Math.random() * 0.5) * maxDim;
            startX = vw0 / 2 + Math.cos(angle) * radius;
            startY = vh0 / 2 + Math.sin(angle) * radius;
          }

          particles.push({
            nx,
            ny,
            startX,
            startY,
            swirl: (Math.random() - 0.5) * Math.min(vw0, vh0) * 0.26,
            delay: clamp((0.5 - ny) * 0.13 + Math.random() * 0.15, 0, 0.28),
            trailLag: 0.04 + Math.random() * 0.1,
            sizeFactor: 0.88 + Math.random() * 0.36,
            color: `rgba(${r},${g},${b},${(a / 255).toFixed(2)})`,
            isWake: Math.random() < 0.24,
          });
        }
      }

      // Motas ambientales suaves en pantalla completa durante la formación
      const motes: AmbientMote[] = Array.from({ length: 42 }, () => ({
        x: Math.random() * vw0,
        y: Math.random() * vh0,
        vx: (Math.random() - 0.5) * 0.45,
        vy: -0.25 - Math.random() * 0.5,
        r: 1.2 + Math.random() * 2.2,
        alpha: 0.15 + Math.random() * 0.35,
      }));

      // Tiempos de la coreografía (ms)
      const ASSEMBLE_END = 1450;
      const MOVE_START = 1820;
      const MOVE_END = 2800;
      const TOTAL_MS = 2940;

      const startTime = performance.now();

      const syncCanvasSize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
          canvas.style.width = `${w}px`;
          canvas.style.height = `${h}px`;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { w, h };
      };

      const getTargetBox = (vw: number, vh: number) => {
        const el = targetRef.current;
        if (!el) {
          const fallbackH = 190;
          return {
            cx: vw * 0.29,
            cy: vh * 0.45,
            w: fallbackH * imgAspect,
            h: fallbackH,
          };
        }
        const rect = el.getBoundingClientRect();
        const boxAspect = rect.width / Math.max(1, rect.height);
        let renderedW = rect.width;
        let renderedH = rect.height;
        if (boxAspect > imgAspect) {
          renderedW = rect.height * imgAspect;
        } else {
          renderedH = rect.width / imgAspect;
        }
        return {
          cx: rect.left + rect.width / 2,
          cy: rect.top + rect.height / 2,
          w: renderedW,
          h: renderedH,
        };
      };

      const renderFrame = (now: number) => {
        if (cancelled) return;
        const elapsed = now - startTime;
        const { w: vw, h: vh } = syncCanvasSize();

        ctx.clearRect(0, 0, vw, vh);

        // Posición central protagonista en pantalla completa
        const heroH = Math.min(vh * 0.36, 268);
        const heroW = heroH * imgAspect;
        const heroCx = vw / 2;
        const heroCy = vh / 2;

        // Posición final real del logo en el panel izquierdo
        const target = getTargetBox(vw, vh);

        // Progreso de desplazamiento del centro a su posición normal
        const rawMove = clamp(
          (elapsed - MOVE_START) / (MOVE_END - MOVE_START),
          0,
          1
        );
        const eMove = easeInOutCubic(rawMove);

        const curCx = lerp(heroCx, target.cx, eMove);
        const curCy = lerp(heroCy, target.cy, eMove);
        const curW = lerp(heroW, target.w, eMove);
        const curH = lerp(heroH, target.h, eMove);

        // Desvanecer el telón de pantalla completa mientras el logo viaja a su sitio
        const backdropFade =
          1 - easeInOutCubic(clamp((elapsed - 1860) / (2740 - 1860), 0, 1));
        if (backdropRef.current) {
          backdropRef.current.style.opacity = backdropFade.toFixed(3);
        }

        // Mostrar el <img> real justo al aterrizar para un relevo imperceptible
        if (elapsed >= MOVE_END - 20 && !landedCalledRef.current) {
          landedCalledRef.current = true;
          onLogoLanded();
        }

        // Desvanecimiento final del canvas sobre el logo DOM ya visible
        const canvasFade =
          elapsed <= MOVE_END
            ? 1
            : 1 - clamp((elapsed - MOVE_END) / (TOTAL_MS - MOVE_END), 0, 1);

        // 1) Motas ambientales de agua en pantalla completa (solo durante la apertura)
        if (backdropFade > 0.02) {
          for (let i = 0; i < motes.length; i++) {
            const m = motes[i];
            m.x += m.vx;
            m.y += m.vy;
            if (m.y < -10) m.y = vh + 10;
            ctx.beginPath();
            ctx.fillStyle = `rgba(56, 189, 248, ${(
              m.alpha *
              backdropFade *
              canvasFade
            ).toFixed(3)})`;
            ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 2) Ondas de agua al cristalizar el logo en el centro de la pantalla
        if (elapsed > 1180 && elapsed < 2350) {
          for (let ring = 0; ring < 2; ring++) {
            const ringStart = 1180 + ring * 220;
            const rt = clamp((elapsed - ringStart) / 920, 0, 1);
            if (rt > 0 && rt < 1) {
              const ringRadius =
                Math.max(curW, curH) * (0.42 + easeOutCubic(rt) * 0.72);
              const ringAlpha = (1 - rt) * 0.38 * canvasFade;
              ctx.beginPath();
              ctx.strokeStyle = `rgba(14, 165, 233, ${ringAlpha.toFixed(3)})`;
              ctx.lineWidth = 2;
              ctx.arc(curCx, curCy, ringRadius, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }

        // 3) Partículas formando el logo y acompañándolo hasta su posición normal
        const cellSize = Math.max(2.1, (curW / sampleW) * 1.15);
        const crispImgAlpha =
          easeInOutCubic(clamp((elapsed - 1280) / (1780 - 1280), 0, 1)) *
          canvasFade;

        // Cuando la imagen nítida ya está al 100% y viajando, dejamos las partículas de estela
        const bodyParticleAlpha =
          (1 - clamp((elapsed - 1650) / 420, 0, 0.88)) * canvasFade;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          if (elapsed > 2100 && !p.isWake && bodyParticleAlpha < 0.04) {
            continue;
          }

          const assembleProgress = clamp(
            (elapsed / ASSEMBLE_END - p.delay) / (1 - p.delay),
            0,
            1
          );
          const eAssemble = easeOutCubic(assembleProgress);

          // Durante el viaje hacia la izquierda, las partículas de estela llevan un ligero retardo orgánico
          const particleMoveRaw = p.isWake
            ? clamp(rawMove - p.trailLag * Math.sin(rawMove * Math.PI), 0, 1)
            : rawMove;
          const eParticleMove = easeInOutCubic(particleMoveRaw);

          const destCx = lerp(heroCx, target.cx, eParticleMove);
          const destCy = lerp(heroCy, target.cy, eParticleMove);
          const destW = lerp(heroW, target.w, eParticleMove);
          const destH = lerp(heroH, target.h, eParticleMove);

          const targetX = destCx + p.nx * destW;
          const targetY = destCy + p.ny * destH;

          const dx = targetX - p.startX;
          const dy = targetY - p.startY;
          const dist = Math.hypot(dx, dy) || 1;
          const perpX = -dy / dist;
          const perpY = dx / dist;

          const arc =
            Math.sin(assembleProgress * Math.PI) * (1 - eAssemble) * p.swirl;

          const px = lerp(p.startX, targetX, eAssemble) + perpX * arc;
          const py = lerp(p.startY, targetY, eAssemble) + perpY * arc;

          const alphaScale = p.isWake
            ? canvasFade * (1 - eMove * 0.35)
            : bodyParticleAlpha;

          if (alphaScale <= 0.02) continue;

          const radius =
            (cellSize * 0.56 * p.sizeFactor) *
            (0.65 + 0.35 * eAssemble);

          ctx.globalAlpha = alphaScale;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 4) Imagen oficial (/favicon.ico) cristalizada que viaja con nitidez hasta su lugar exacto
        if (crispImgAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = crispImgAlpha;
          ctx.shadowColor = "rgba(0, 112, 192, 0.30)";
          ctx.shadowBlur = 26;
          ctx.shadowOffsetY = 14;
          ctx.drawImage(
            img,
            curCx - curW / 2,
            curCy - curH / 2,
            curW,
            curH
          );
          ctx.restore();
        }

        if (elapsed < TOTAL_MS) {
          rafId = requestAnimationFrame(renderFrame);
        } else {
          finishImmediately();
        }
      };

      rafId = requestAnimationFrame(renderFrame);
    };

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [logoSrc, onComplete, onLogoLanded, targetRef]);

  return (
    <>
      {/* Telón inicial a pantalla completa que se desvanece al viajar el logo a su panel */}
      <div
        ref={backdropRef}
        className="pointer-events-none fixed inset-0 z-40 bg-[#070e1a]"
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,128,192,0.22)_0%,rgba(7,14,26,0)_62%)]" />
      </div>

      {/* Lienzo de partículas a pantalla completa */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-50"
        tabIndex={-1}
        aria-hidden="true"
      />
    </>
  );
};

export default LoginParticleIntro;
