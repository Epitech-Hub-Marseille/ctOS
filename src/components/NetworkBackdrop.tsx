import { useEffect, useRef } from "react";
import { LINE_OPACITY, LINE_RGB } from "@/lib/lineTone";

const AREA_PER_POINT = 14_000;
const LINK_DISTANCE = 140;
const SPEED = 0.25;

/**
 * Drifting points joined when close, the animated background of ctZNOS. Purely decorative. Drawn once
 * and left still for people who asked their system for less motion.
 */
export function NetworkBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d")!;
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let points: { x: number; y: number; vx: number; vy: number }[] = [];
    let frame = 0;

    const draw = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const [index, point] of points.entries()) {
        for (let other = index + 1; other < points.length; other++) {
          const distance = Math.hypot(point.x - points[other]!.x, point.y - points[other]!.y);
          if (distance > LINK_DISTANCE) continue;
          context.strokeStyle = `rgba(${LINE_RGB}, ${LINE_OPACITY * (1 - distance / LINK_DISTANCE)})`;
          context.beginPath();
          context.moveTo(point.x, point.y);
          context.lineTo(points[other]!.x, points[other]!.y);
          context.stroke();
        }
        context.fillStyle = `rgba(${LINE_RGB}, 0.8)`;
        context.fillRect(point.x - 1.5, point.y - 1.5, 3, 3);
      }
    };
    const step = () => {
      for (const point of points) {
        point.x += point.vx;
        point.y += point.vy;
        if (point.x < 0 || point.x > canvas.width) point.vx *= -1;
        if (point.y < 0 || point.y > canvas.height) point.vy *= -1;
      }
      draw();
      frame = requestAnimationFrame(step);
    };
    const resize = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      const count = Math.round((canvas.width * canvas.height) / AREA_PER_POINT);
      points = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * SPEED * 2,
        vy: (Math.random() - 0.5) * SPEED * 2,
      }));
      draw();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    if (!isStill) frame = requestAnimationFrame(step);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
