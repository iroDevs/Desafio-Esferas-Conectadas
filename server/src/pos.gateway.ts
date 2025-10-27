import {
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

type PosPayload = { id?: string; x: number; y: number; absX?: number; absY?: number; width?: number; height?: number };

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/' })
export class PosGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  // track positions by socket id
  private clients: Record<string, { x: number; y: number; absX: number; absY: number; width: number; height: number }> = {};

  handleConnection(client: Socket) {
    console.log('client connected', client.id);
  // send current active clients to the newcomer
  client.emit('clientes_ativos', this.clients);
  }

  handleDisconnect(client: Socket) {
    console.log('client disconnected', client.id);
  delete this.clients[client.id];
  this.server.emit('cliente_desconectado', { id: client.id });
  this.server.emit('clientes_ativos', this.clients);
  }

  @SubscribeMessage('mover_esfera')
  handleMoverSphere(client: Socket, payload: PosPayload) {
    // store/update position
    const id = client.id;
    const pos = {
      x: payload.x ?? 0,
      y: payload.y ?? 0,
      absX: payload.absX ?? (windowLikeScreenXFallback()),
      absY: payload.absY ?? (windowLikeScreenYFallback()),
      width: payload.width ?? 0,
      height: payload.height ?? 0,
    };
    this.clients[id] = pos;

    // broadcast to others the full position info
    client.broadcast.emit('esfera_movida', { id, ...pos });
    // also send updated list optionally
    this.server.emit('clientes_ativos', this.clients);
  }
}

// In a Node environment there's no window.screenX; provide fallbacks
function windowLikeScreenXFallback() {
  return 0;
}

function windowLikeScreenYFallback() {
  return 0;
}
