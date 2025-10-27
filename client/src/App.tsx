import React, { useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import Cena from './Cena';

type Pos = { x: number; y: number };
type ClientInfo = { x: number; y: number; absX: number; absY: number; width: number; height: number };

export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [clients, setClients] = useState<Record<string, ClientInfo>>({});

  // local relative position (percentages)
  const localPercent = useRef({ px: 0.5, py: 0.5 });

  // last sent absolute position to avoid chattiness
  const lastSentRef = useRef<{ absX: number; absY: number } | null>(null);

  useEffect(() => {
    const s = io('http://localhost:3001');
    setSocket(s);

    s.on('connect', () => {
      setSocketId(s.id ?? null);
      // send initial position (with absolute coords)
      const x = window.innerWidth * localPercent.current.px;
      const y = window.innerHeight * localPercent.current.py;
      const absX = window.screenX + x;
      const absY = window.screenY + y;
      const width = window.innerWidth;
      const height = window.innerHeight;
      s.emit('mover_esfera', { x, y, absX, absY, width, height });
      lastSentRef.current = { absX, absY };
    });

    s.on('clientes_ativos', (payload: Record<string, ClientInfo>) => {
      setClients(payload);
    });

    s.on('esfera_movida', (data: { id: string; x: number; y: number; absX: number; absY: number; width: number; height: number }) => {
      setClients(prev => ({ ...prev, [data.id]: { x: data.x, y: data.y, absX: data.absX, absY: data.absY, width: data.width, height: data.height } }));
    });

    s.on('cliente_desconectado', (data: { id: string }) => {
      setClients(prev => {
        const copy = { ...prev };
        delete copy[data.id];
        return copy;
      });
    });

    return () => {
      s.disconnect();
    };
  }, []);

  // debounce resize + poll for window move (detect changes in screenX/screenY)
  useEffect(() => {
    let resizeTimer: number | null = null;

    function sendPosition() {
      if (!socket || !socket.connected) return;
      const x = window.innerWidth * localPercent.current.px;
      const y = window.innerHeight * localPercent.current.py;
      const absX = window.screenX + x;
      const absY = window.screenY + y;
      const width = window.innerWidth;
      const height = window.innerHeight;

      const last = lastSentRef.current;
      // send if first time or moved more than 2px or size changed
      if (!last || Math.hypot(absX - last.absX, absY - last.absY) > 2 || width !== (socket as any).__lastWidth || height !== (socket as any).__lastHeight) {
        socket.emit('mover_esfera', { x, y, absX, absY, width, height });
        lastSentRef.current = { absX, absY };
        (socket as any).__lastWidth = width;
        (socket as any).__lastHeight = height;
      }
    }

    function onResize() {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        sendPosition();
      }, 100);
    }

    // poll for window movements (no native event when dragging the window)
    const pollInterval = window.setInterval(() => {
      sendPosition();
    }, 120);

    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      clearInterval(pollInterval);
    };
  }, [socket]);

  // compute local position from last known clients map if available
  const localPos: Pos = useMemo(() => {
    // try to read last stored pos for this socket id
    if (socketId && clients[socketId]) return { x: clients[socketId].x, y: clients[socketId].y };
    return { x: window.innerWidth * localPercent.current.px, y: window.innerHeight * localPercent.current.py };
  }, [clients, socketId]);

  return (
    <div>
      <Cena localId={socketId} localPos={localPos} clients={clients} />
    </div>
  );
}
