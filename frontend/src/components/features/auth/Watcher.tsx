'use client';
// @path frontend/src/components/features/auth/Watcher.tsx
// @owner frontend
// @responsibility O olho do Fofoqueiro na tela de login: segue o cursor e desvia enquanto a senha é digitada
import { useEffect, useRef } from 'react';

const REACH = 34;

export function Watcher({ className }: { className?: string }) {
  const eyeRef = useRef<SVGCircleElement>(null);
  const pupilRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const look = (x: number, y: number) => {
      if (pupilRef.current) pupilRef.current.style.transform = `translate(${x}px, ${y}px)`;
    };
    const typingPassword = () => (document.activeElement as HTMLInputElement | null)?.name === 'password';
    const onMove = (event: PointerEvent) => {
      if (!eyeRef.current || typingPassword()) return;
      const box = eyeRef.current.getBoundingClientRect();
      const [dx, dy] = [event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2)];
      const pull = Math.min(1, Math.hypot(dx, dy) / box.width) * REACH;
      const angle = Math.atan2(dy, dx);
      look(Math.cos(angle) * pull, Math.sin(angle) * pull);
    };
    const onFocus = () => typingPassword() && look(REACH * 0.7, -REACH * 0.7);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('focusin', onFocus);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('focusin', onFocus);
    };
  }, []);

  return (
    <svg viewBox="0 0 320 320" aria-hidden className={className}>
      <path className="fill-primary" d="M80 30h160a60 60 0 0 1 60 60v100a60 60 0 0 1-60 60H140l-70 50v-51A60 60 0 0 1 20 190V90a60 60 0 0 1 60-60Z" />
      <circle ref={eyeRef} cx="160" cy="140" r="72" className="fill-bar" />
      <g ref={pupilRef} className="transition-transform duration-200 ease-out">
        <circle cx="160" cy="140" r="29" className="fill-primary" />
      </g>
    </svg>
  );
}
