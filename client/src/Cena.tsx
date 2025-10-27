import React from 'react';

type Pos = { x: number; y: number };
type ClientInfo = { x: number; y: number; absX: number; absY: number; width: number; height: number };

export default function Cena({ localId, localPos, clients }: { localId: string | null; localPos: Pos; clients: Record<string, ClientInfo> }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8; // padding from edges so the line doesn't overlap the browser chrome

  // Project remote absolute coords into local viewport coordinates (may be outside)
  function projected(remote: ClientInfo) {
    return { x: remote.absX - window.screenX, y: remote.absY - window.screenY };
  }

  // Given line from (cx,cy) toward (tx,ty), find intersection point with viewport rect [0..vw]x[0..vh]
  function lineToEdge(cx: number, cy: number, tx: number, ty: number) {
    const dx = tx - cx;
    const dy = ty - cy;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
      // identical points -> return center
      return { x: cx, y: cy };
    }

    const candidates: { x: number; y: number; t: number }[] = [];

    // vertical sides
    if (Math.abs(dx) > 1e-6) {
      const tLeft = (0 + pad - cx) / dx;
      const yLeft = cy + tLeft * dy;
      if (tLeft > 0 && yLeft >= 0 + pad && yLeft <= vh - pad) candidates.push({ x: 0 + pad, y: yLeft, t: tLeft });

      const tRight = (vw - pad - cx) / dx;
      const yRight = cy + tRight * dy;
      if (tRight > 0 && yRight >= 0 + pad && yRight <= vh - pad) candidates.push({ x: vw - pad, y: yRight, t: tRight });
    }

    // horizontal sides
    if (Math.abs(dy) > 1e-6) {
      const tTop = (0 + pad - cy) / dy;
      const xTop = cx + tTop * dx;
      if (tTop > 0 && xTop >= 0 + pad && xTop <= vw - pad) candidates.push({ x: xTop, y: 0 + pad, t: tTop });

      const tBottom = (vh - pad - cy) / dy;
      const xBottom = cx + tBottom * dx;
      if (tBottom > 0 && xBottom >= 0 + pad && xBottom <= vw - pad) candidates.push({ x: xBottom, y: vh - pad, t: tBottom });
    }

    if (candidates.length === 0) {
      // fallback: clamp target to viewport
      return { x: Math.max(pad, Math.min(vw - pad, tx)), y: Math.max(pad, Math.min(vh - pad, ty)) };
    }

    // pick candidate with smallest positive t
    candidates.sort((a, b) => a.t - b.t);
    return { x: candidates[0].x, y: candidates[0].y };
  }

  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id="lineGrad" x1="0" x2="1">
          <stop offset="0%" stopColor="#e67e22" />
          <stop offset="100%" stopColor="#c0392b" />
        </linearGradient>
        <radialGradient id="sphereGrad" cx="30%" cy="30%">
          <stop offset="0%" stopColor="#5fb0ff" />
          <stop offset="100%" stopColor="#0b74de" />
        </radialGradient>
        <filter id="dropshadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#1b63a7" floodOpacity="0.25" />
        </filter>
      </defs>

      {/* lines to all remotes, ending at viewport edge in the direction of each remote */}
      {Object.entries(clients).map(([id, info]) => {
        if (id === localId) return null;
        const proj = projected(info);
        const edge = lineToEdge(localPos.x, localPos.y, proj.x, proj.y);
        return (
          <line
            key={id}
            x1={localPos.x}
            y1={localPos.y}
            x2={edge.x}
            y2={edge.y}
            stroke="url(#lineGrad)"
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.95}
          />
        );
      })}

      {/* local sphere (centered by App) */}
      <g filter="url(#dropshadow)">
        <circle cx={localPos.x} cy={localPos.y} r={28} fill="url(#sphereGrad)" stroke="#063f6a" strokeWidth={3} />
        <circle cx={localPos.x - 6} cy={localPos.y - 8} r={6} fill="#ffffff" opacity={0.18} />
      </g>
    </svg>
  );
}
