// Selbst erstellte, schematische Illustrationen (keine fremden Bilder, keine Hotlinks).
// Grau = Gerät/Körper, Neongrün = Bewegungsrichtung.
import type { ReactNode } from 'react';
import type { Illustration as Kind } from '../data/exercises';

const M = 'var(--app-muted)';
const A = 'var(--app-accent)';
const L = 'var(--app-line)';

function Person({ x, y, children }: { x: number; y: number; children?: ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={M} strokeWidth={5} strokeLinecap="round" fill="none">
      {children}
    </g>
  );
}

const Head = ({ cx, cy }: { cx: number; cy: number }) => (
  <circle cx={cx} cy={cy} r={9} fill={M} stroke="none" />
);

function Arrow({ d }: { d: string }) {
  return (
    <g>
      <path d={d} stroke={A} strokeWidth={3.5} fill="none" strokeLinecap="round" markerEnd="url(#ah)" />
    </g>
  );
}

function Seat() {
  return (
    <g fill={L} stroke="none">
      <rect x="54" y="118" width="58" height="9" rx="4" />
      <rect x="62" y="127" width="8" height="38" />
      <rect x="40" y="160" width="120" height="7" rx="3" />
      <rect x="54" y="52" width="9" height="70" rx="4" />
    </g>
  );
}

const scenes: Record<Kind, ReactNode> = {
  press: (
    <>
      <Seat />
      <rect x="150" y="40" width="10" height="125" rx="4" fill={L} />
      <Person x={0} y={0}>
        <Head cx={74} cy={50} />
        <path d="M72 62 L76 118 L112 120 L112 158" />
        <path d="M74 80 L104 86 L130 84" />
      </Person>
      <rect x="128" y="76" width="8" height="18" rx="3" fill={M} />
      <Arrow d="M118 100 L146 100" />
    </>
  ),
  incline: (
    <>
      <g fill={L}>
        <rect x="40" y="160" width="120" height="7" rx="3" />
        <rect x="58" y="120" width="54" height="9" rx="4" />
        <rect x="44" y="52" width="9" height="74" rx="4" transform="rotate(-18 48 120)" />
        <rect x="150" y="30" width="10" height="135" rx="4" />
      </g>
      <Person x={0} y={0}>
        <Head cx={56} cy={52} />
        <path d="M60 64 L76 118 L112 122 L112 158" />
        <path d="M64 80 L96 72 L124 56" />
      </Person>
      <Arrow d="M110 86 L140 58" />
    </>
  ),
  fly: (
    <>
      <rect x="40" y="160" width="120" height="7" rx="3" fill={L} />
      <rect x="20" y="30" width="8" height="130" rx="3" fill={L} />
      <rect x="172" y="30" width="8" height="130" rx="3" fill={L} />
      <Person x={0} y={0}>
        <Head cx={100} cy={46} />
        <path d="M100 58 L100 112 L88 158 M100 112 L112 158" />
        <path d="M100 74 L72 82 L44 70 M100 74 L128 82 L156 70" />
      </Person>
      <Arrow d="M46 90 Q70 104 88 96" />
      <Arrow d="M154 90 Q130 104 112 96" />
    </>
  ),
  reverseFly: (
    <>
      <rect x="40" y="160" width="120" height="7" rx="3" fill={L} />
      <rect x="120" y="60" width="10" height="70" rx="4" fill={L} />
      <Person x={0} y={0}>
        <Head cx={108} cy={52} />
        <path d="M104 64 L96 116 L70 120 L70 158" />
        <path d="M104 80 L134 84" />
      </Person>
      <Arrow d="M140 96 Q160 76 150 54" />
      <Arrow d="M88 92 Q60 80 62 54" />
    </>
  ),
  pulldown: (
    <>
      <Seat />
      <rect x="140" y="14" width="10" height="150" rx="4" fill={L} />
      <rect x="44" y="18" width="104" height="6" rx="3" fill={M} />
      <Person x={0} y={0}>
        <Head cx={84} cy={60} />
        <path d="M80 72 L76 118 L112 120 L112 158" />
        <path d="M82 80 L60 52 L58 24 M82 80 L106 52 L110 24" />
      </Person>
      <line x1="96" y1="22" x2="140" y2="22" stroke={M} strokeWidth="2" />
      <Arrow d="M124 34 L124 62" />
    </>
  ),
  row: (
    <>
      <rect x="40" y="160" width="140" height="7" rx="3" fill={L} />
      <rect x="40" y="118" width="54" height="9" rx="4" fill={L} />
      <rect x="120" y="70" width="10" height="50" rx="4" fill={L} />
      <rect x="168" y="40" width="10" height="125" rx="4" fill={L} />
      <Person x={0} y={0}>
        <Head cx={98} cy={58} />
        <path d="M94 70 L72 118 L106 128 L120 158" />
        <path d="M92 84 L120 92 L150 88" />
      </Person>
      <Arrow d="M150 108 L112 108" />
    </>
  ),
  cableHigh: (
    <>
      <rect x="150" y="14" width="12" height="150" rx="4" fill={L} />
      <rect x="40" y="160" width="130" height="7" rx="3" fill={L} />
      <line x1="150" y1="22" x2="112" y2="78" stroke={M} strokeWidth="2" />
      <Person x={0} y={0}>
        <Head cx={88} cy={44} />
        <path d="M88 56 L92 112 L82 158 M92 112 L104 158" />
        <path d="M90 66 L100 92 L112 80" />
      </Person>
      <Arrow d="M124 86 L124 120" />
    </>
  ),
  facePull: (
    <>
      <rect x="160" y="14" width="12" height="150" rx="4" fill={L} />
      <rect x="40" y="160" width="140" height="7" rx="3" fill={L} />
      <line x1="160" y1="48" x2="114" y2="48" stroke={M} strokeWidth="2" />
      <Person x={0} y={0}>
        <Head cx={80} cy={46} />
        <path d="M80 58 L82 112 L70 158 M82 112 L96 158" />
        <path d="M82 66 L102 44 L114 48" />
      </Person>
      <Arrow d="M150 66 L104 66" />
    </>
  ),
  cableLow: (
    <>
      <rect x="150" y="14" width="12" height="150" rx="4" fill={L} />
      <rect x="40" y="160" width="130" height="7" rx="3" fill={L} />
      <line x1="150" y1="156" x2="110" y2="104" stroke={M} strokeWidth="2" />
      <Person x={0} y={0}>
        <Head cx={86} cy={44} />
        <path d="M86 56 L88 112 L78 158 M88 112 L100 158" />
        <path d="M88 66 L92 96 L110 102" />
      </Person>
      <Arrow d="M122 104 Q124 80 106 72" />
    </>
  ),
  curlMachine: (
    <>
      <Seat />
      <rect x="96" y="84" width="50" height="10" rx="5" fill={L} transform="rotate(-20 96 90)" />
      <Person x={0} y={0}>
        <Head cx={74} cy={50} />
        <path d="M72 62 L76 118 L112 120 L112 158" />
        <path d="M74 76 L110 84 L126 60" />
      </Person>
      <Arrow d="M140 78 Q140 54 124 46" />
    </>
  ),
  legPress: (
    <>
      <rect x="30" y="160" width="150" height="7" rx="3" fill={L} />
      <rect x="40" y="96" width="60" height="9" rx="4" fill={L} transform="rotate(-30 70 100)" />
      <rect x="146" y="40" width="10" height="70" rx="4" fill={M} transform="rotate(-35 150 75)" />
      <Person x={0} y={0}>
        <Head cx={52} cy={84} />
        <path d="M60 96 L96 116 L118 86 L140 70" />
      </Person>
      <Arrow d="M150 100 L172 84" />
    </>
  ),
  legExt: (
    <>
      <Seat />
      <Person x={0} y={0}>
        <Head cx={74} cy={50} />
        <path d="M72 62 L76 118 L112 120 L140 112" />
      </Person>
      <rect x="138" y="104" width="10" height="16" rx="4" fill={M} />
      <Arrow d="M118 150 Q150 148 156 118" />
    </>
  ),
  legCurl: (
    <>
      <Seat />
      <Person x={0} y={0}>
        <Head cx={74} cy={50} />
        <path d="M72 62 L76 118 L118 118 L136 124" />
      </Person>
      <rect x="132" y="116" width="10" height="16" rx="4" fill={M} />
      <Arrow d="M150 122 Q150 150 124 156" />
    </>
  ),
  calf: (
    <>
      <rect x="40" y="160" width="120" height="7" rx="3" fill={L} />
      <rect x="78" y="146" width="44" height="8" rx="3" fill={M} />
      <rect x="66" y="40" width="68" height="8" rx="4" fill={L} />
      <Person x={0} y={0}>
        <Head cx={100} cy={30} />
        <path d="M100 50 L100 104 L94 146 M100 104 L106 146" />
      </Person>
      <Arrow d="M136 140 L136 110" />
    </>
  ),
  shoulderPress: (
    <>
      <Seat />
      <Person x={0} y={0}>
        <Head cx={74} cy={50} />
        <path d="M72 62 L76 118 L112 120 L112 158" />
        <path d="M76 72 L100 66 L104 36" />
      </Person>
      <rect x="98" y="28" width="16" height="8" rx="3" fill={M} />
      <Arrow d="M124 62 L124 28" />
    </>
  ),
  lateral: (
    <>
      <rect x="40" y="160" width="120" height="7" rx="3" fill={L} />
      <Person x={0} y={0}>
        <Head cx={100} cy={44} />
        <path d="M100 56 L100 112 L88 158 M100 112 L112 158" />
        <path d="M100 70 L70 74 M100 70 L130 74" />
      </Person>
      <Arrow d="M64 100 Q56 84 62 70" />
      <Arrow d="M136 100 Q144 84 138 70" />
    </>
  ),
  ab: (
    <>
      <Seat />
      <Person x={0} y={0}>
        <Head cx={86} cy={62} />
        <path d="M80 72 Q72 96 76 118 L112 120 L112 158" />
        <path d="M84 76 L100 70" />
      </Person>
      <Arrow d="M110 56 Q124 84 112 104" />
    </>
  ),
  backExt: (
    <>
      <Seat />
      <Person x={0} y={0}>
        <Head cx={92} cy={52} />
        <path d="M88 62 L76 118 L112 120 L112 158" />
      </Person>
      <Arrow d="M110 82 Q90 50 66 46" />
    </>
  ),
  mobility: (
    <>
      <rect x="20" y="160" width="160" height="7" rx="3" fill={L} />
      <Person x={0} y={0}>
        <Head cx={100} cy={40} />
        <path d="M100 52 L100 108 L86 158 M100 108 L114 158" />
        <path d="M100 66 L70 54 L64 30 M100 66 L130 54 L136 30" />
      </Person>
      <Arrow d="M50 90 Q36 64 52 36" />
      <Arrow d="M150 90 Q164 64 148 36" />
    </>
  ),
};

export function ExerciseIllustration({ kind, className }: { kind: Kind; className?: string }) {
  return (
    <svg
      viewBox="0 0 200 180"
      className={className}
      role="img"
      aria-label="Schematische Darstellung der Übung"
    >
      <defs>
        <marker id="ah" markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto">
          <path d="M0 0 L8 4 L0 8 Z" fill={A} />
        </marker>
      </defs>
      {scenes[kind]}
    </svg>
  );
}
