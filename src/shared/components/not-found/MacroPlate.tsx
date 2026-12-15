'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import styles from './MacroPlate.module.css';

// Startwinkel: so steht die Nadel im Logo (helle Spitze nach rechts oben)
const START_ANGLE = 50;

// 404 mit dem Kompass aus dem Logo als Null – die Nadel zeigt auf den Mauszeiger
export function MacroPlate() {
  const compassRef = useRef<SVGSVGElement>(null);
  const needleRef = useRef<SVGGElement>(null);
  const current = useRef(START_ANGLE);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    function point(e: PointerEvent) {
      const compass = compassRef.current;
      const needle = needleRef.current;
      if (!compass || !needle) return;
      const box = compass.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height / 2);
      // 0° = Spitze nach oben, im Uhrzeigersinn
      const target = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      // Kürzesten Weg drehen, damit die Nadel beim Überqueren von 180° nicht rückwärts rotiert
      const diff = ((((target - current.current) % 360) + 540) % 360) - 180;
      current.current += diff;
      needle.style.setProperty('--needle-angle', `${current.current}deg`);
    }

    window.addEventListener('pointermove', point);
    return () => window.removeEventListener('pointermove', point);
  }, []);

  return (
    <main className={styles.page} data-area="landing">
      <Link href="/" aria-label="makroklar – zur Startseite" className={styles.logo}>
        <Image src="/images/logo.png" alt="" width={188} height={33} priority />
      </Link>

      <div className={styles.text}>
        <h1 className={styles.title}>Diese Seite steht nicht auf der Karte.</h1>
        <p className={styles.lead}>Die Seite, die du suchst, gibt es nicht (mehr).</p>
        <div className={styles.actions}>
          <Link href="/" className={styles.primary}>
            Zur Startseite
            <ArrowRight aria-hidden className={styles.arrow} />
          </Link>
        </div>
      </div>

      <div className={styles.digits} role="img" aria-label="404">
        <span>4</span>
        <svg ref={compassRef} className={styles.compass} viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="70" fill="var(--color-primary)" />
          <g
            ref={needleRef}
            className={styles.needle}
            style={{ '--needle-angle': `${START_ANGLE}deg` } as React.CSSProperties}
          >
            {/* Helle Zeigespitze (Norden) und olivfarbene Gegenhälfte, wie im Logo */}
            <polygon points="100,-25 128,100 72,100" fill="#d0d533" />
            <polygon points="100,225 128,100 72,100" fill="#a0ac2d" />
            <circle cx="100" cy="100" r="17" fill="var(--color-primary)" stroke="#d0d533" strokeWidth="3" />
          </g>
        </svg>
        <span>4</span>
      </div>
    </main>
  );
}
