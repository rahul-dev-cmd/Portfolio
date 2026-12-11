import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

export function CustomCursor() {
  const [visible, setVisible] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [pressed, setPressed] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const ringX = useSpring(mouseX, { stiffness: 320, damping: 28, mass: 0.55 });
  const ringY = useSpring(mouseY, { stiffness: 320, damping: 28, mass: 0.55 });

  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia('(pointer: coarse)').matches) {
      return;
    }

    const onMove = (e: PointerEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setVisible(true);

      const target = e.target as HTMLElement | null;
      const isControl = Boolean(target && target.closest('a, button, [role="button"]'));
      setInteractive(isControl);
    };

    const onLeave = () => setVisible(false);
    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [mouseX, mouseY]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 hidden lg:block"
    >
      {/* Smooth spring-damped outer reticle ring */}
      <motion.div
        style={{ x: ringX, y: ringY }}
        animate={{
          scale: pressed ? 0.78 : interactive ? 1.45 : 1,
          borderColor: interactive ? '#FF4D00' : 'rgba(244, 244, 245, 0.42)',
        }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="fixed top-0 left-0 -mt-5 -ml-5 h-10 w-10 rounded-full border"
      />
      {/* Instant precision center pip */}
      <motion.div
        style={{ x: mouseX, y: mouseY }}
        animate={{
          scale: interactive ? 1.35 : 1,
          backgroundColor: interactive ? '#FF4D00' : '#F4F4F5',
        }}
        transition={{ duration: 0.12 }}
        className="fixed top-0 left-0 -mt-0.5 -ml-0.5 h-1 w-1 rounded-full"
      />
    </div>
  );
}
