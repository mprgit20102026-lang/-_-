import { useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import type { MotionLevel } from '../types/erp';

interface TiltSurfaceProps {
  children: ReactNode;
  className?: string;
  motionLevel?: MotionLevel;
  maxTiltDeg?: number;
  style?: CSSProperties;
}

export function TiltSurface({
  children,
  className = '',
  motionLevel = 'rich',
  maxTiltDeg = 4.5,
  style,
}: TiltSurfaceProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const enabled = motionLevel !== 'calm';
  const tiltRange = motionLevel === 'rich' ? maxTiltDeg : maxTiltDeg * 0.45;

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (!enabled || !ref.current) {
      return;
    }
    const rect = ref.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * tiltRange * 2;
    const rotateX = (0.5 - py) * tiltRange * 2;

    ref.current.style.transform = `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(6px)`;
    ref.current.style.setProperty('--sheen-x', `${(px * 100).toFixed(1)}%`);
    ref.current.style.setProperty('--sheen-y', `${(py * 100).toFixed(1)}%`);
  };

  const handleMouseLeave = () => {
    if (!ref.current) {
      return;
    }
    ref.current.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`tilt-card ${className}`}
      style={style}
    >
      {children}
      {enabled && <div className="tilt-card-sheen" aria-hidden="true" />}
    </div>
  );
}
