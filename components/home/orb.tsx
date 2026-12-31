"use client";

import Image from "next/image";
import { Icon } from "@/components/icons";
import { useHome } from "./use-home";

const INNER = 99, OUTER = 198, GAP = 1.5;
const point = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  // Rounded so the server and browser print the same path.
  return `${(200 + r * Math.cos(a)).toFixed(2)} ${(200 + r * Math.sin(a)).toFixed(2)}`;
};

/** One curved button. Gaps stay parallel by using a wider angle on the inner edge. */
const segment = (i: number) => {
  const from = i * 60, to = from + 60, o = GAP, n = GAP * (OUTER / INNER);
  return `M${point(OUTER, from + o)}A${OUTER} ${OUTER} 0 0 1 ${point(OUTER, to - o)}L${point(INNER, to - n)}A${INNER} ${INNER} 0 0 0 ${point(INNER, from + n)}Z`;
};

export function Orb({ onTalk }: { onTalk: () => void }) {
  const { home, act, asking } = useHome();
  const working = !!asking || home.agent.status === "working";
  return (
    <div className="pg-orb" data-working={working}>
      <svg viewBox="0 0 400 400" role="group" aria-label="Most used actions">
        {home.layout.ring.map((button, i) => {
          const [x, y] = point((INNER + OUTER) / 2, i * 60 + 30).split(" ").map(Number);
          const run = () => act(button.action, button.label);
          return (
            <g key={`${i}-${button.label}`} className="pg-seg" role="button" tabIndex={0} aria-label={button.label} onClick={run}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); run(); } }}>
              <path d={segment(i)} />
              <Icon name={button.icon} x={x - 13} y={y - 22} width={26} height={26} />
              <text x={x} y={y + 22} textAnchor="middle">{button.label}</text>
            </g>
          );
        })}
      </svg>
      <button className="pg-core" onClick={onTalk} aria-label="Talk to Pigeon">
        <span className="pg-sheen" aria-hidden />
        <Image src="/pigeon-mascot.png" alt="" width={256} height={256} unoptimized priority />
      </button>
    </div>
  );
}
