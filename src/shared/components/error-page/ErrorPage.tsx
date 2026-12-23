'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import Image from 'next/image';
import { LANDING_HOME, type ErrorPageHome } from './home';
import styles from './ErrorPage.module.css';

// Startwinkel: so steht die Nadel im Logo (helle Spitze nach rechts oben)
const START_ANGLE = 50;

// Der Kompass aus dem Logo als Null – die Nadel zeigt auf den Mauszeiger
function Compass() {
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
  );
}

type Props = {
  /** Fehlercode, jede 0 wird zum Kompass, z. B. "404" oder "500" */
  code: string;
  title: string;
  lead: string;
  /** Fehler-ID aus Next.js; findet den Fehler in den Server-Logs wieder, verrät nichts Internes */
  digest?: string;
  /** Ziel des Logos, z. B. das Dashboard; Standard ist die Startseite */
  home?: ErrorPageHome;
  /** Buttons/Links unter dem Text, siehe ErrorActions */
  children: ReactNode;
};

// Gemeinsame Fehlerseite (404, 500, …) im Stil der Startseite. Nutzt bewusst nur <a>,
// weil sie auch in global-error.tsx ohne Router-Kontext laufen muss.
export function ErrorPage({ code, title, lead, digest, home = LANDING_HOME, children }: Props) {
  return (
    <main className={styles.page} data-area="landing">
      <a href={home.href} aria-label={`makroklar – ${home.label}`} className={styles.logo}>
        <Image src="/images/logo.png" alt="" width={188} height={33} priority />
      </a>

      <div className={styles.text}>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.lead}>{lead}</p>
        <div className={styles.actions}>{children}</div>
        {digest && <p className={styles.digest}>Fehler-ID: {digest}</p>}
      </div>

      <div className={styles.digits} role="img" aria-label={code}>
        {[...code].map((char, i) => (char === '0' ? <Compass key={i} /> : <span key={i}>{char}</span>))}
      </div>
    </main>
  );
}
