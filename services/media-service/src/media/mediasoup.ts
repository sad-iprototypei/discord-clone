import * as mediasoup from 'mediasoup';
import { Worker, Router, WebRtcTransport, Producer, Consumer, RtpCodecCapability } from 'mediasoup/node/lib/types';
import { logger } from '../utils/logger';

// Media server configuration
const mediaCodecs: RtpCodecCapability[] = [
  {
    kind: 'audio',
    mimeType: 'audio/opus',
    clockRate: 48000,
    channels: 2
  },
  {
    kind: 'video',
    mimeType: 'video/VP8',
    clockRate: 90000,
    parameters: {
      'x-google-start-bitrate': 1000
    }
  },
  {
    kind: 'video',
    mimeType: 'video/VP9',
    clockRate: 90000,
    parameters: {
      'profile-id': 2
    }
  },
  {
    kind: 'video',
    mimeType: 'video/h264',
    clockRate: 90000,
    parameters: {
      'packetization-mode': 1,
      'profile-level-id': '4d0032',
      'level-asymmetry-allowed': 1
    }
  }
];

interface Room {
  router: Router;
  peers: Map<string, Peer>;
}

interface Peer {
  id: string;
  transports: Map<string, WebRtcTransport>;
  producers: Map<string, Producer>;
  consumers: Map<string, Consumer>;
}

class MediaServer {
  private worker: Worker | null = null;
  private rooms: Map<string, Room> = new Map();

  async initialize() {
    this.worker = await mediasoup.createWorker({
      logLevel: 'warn',
      rtcMinPort: 40000,
      rtcMaxPort: 40100
    });

    this.worker.on('died', () => {
      logger.error('Mediasoup worker died');
      process.exit(1);
    });

    logger.info('Mediasoup worker created');
  }

  async createRoom(roomId: string): Promise<Room> {
    if (this.rooms.has(roomId)) {
      return this.rooms.get(roomId)!;
    }

    if (!this.worker) {
      throw new Error('Worker not initialized');
    }

    const router = await this.worker.createRouter({ mediaCodecs });
    const room: Room = {
      router,
      peers: new Map()
    };

    this.rooms.set(roomId, room);
    logger.info(`Room created: ${roomId}`);
    return room;
  }

  async createWebRtcTransport(roomId: string, peerId: string): Promise<WebRtcTransport> {
    const room = await this.createRoom(roomId);
    
    const transport = await room.router.createWebRtcTransport({
      listenIps: [
        {
          ip: '0.0.0.0',
          announcedIp: process.env.MEDIASOUP_ANNOUNCED_IP || '127.0.0.1'
        }
      ],
      enableUdp: true,
      enableTcp: true,
      preferUdp: true,
      initialAvailableOutgoingBitrate: 1000000
    });

    transport.on('dtlsstatechange', (dtlsState) => {
      if (dtlsState === 'closed') {
        transport.close();
      }
    });

    transport.on('@close', () => {
      logger.debug(`Transport closed for peer ${peerId}`);
    });

    // Add to peer
    let peer = room.peers.get(peerId);
    if (!peer) {
      peer = {
        id: peerId,
        transports: new Map(),
        producers: new Map(),
        consumers: new Map()
      };
      room.peers.set(peerId, peer);
    }
    peer.transports.set(transport.id, transport);

    return transport;
  }

  async createProducer(
    roomId: string, 
    peerId: string, 
    transportId: string, 
    kind: 'audio' | 'video',
    rtpParameters: any,
    appData: any = {}
  ): Promise<Producer> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error('Room not found');

    const peer = room.peers.get(peerId);
    if (!peer) throw new Error('Peer not found');

    const transport = peer.transports.get(transportId);
    if (!transport) throw new Error('Transport not found');

    const producer = await transport.produce({
      kind,
      rtpParameters,
      appData
    });

    peer.producers.set(producer.id, producer);

    producer.on('transportclose', () => {
      producer.close();
      peer.producers.delete(producer.id);
    });

    logger.debug(`Producer created: ${producer.id} (${kind}) for peer ${peerId}`);
    return producer;
  }

  async createConsumer(
    roomId: string,
    peerId: string,
    transportId: string,
    producerId: string,
    rtpCapabilities: any
  ): Promise<Consumer | null> {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error('Room not found');

    const peer = room.peers.get(peerId);
    if (!peer) throw new Error('Peer not found');

    const transport = peer.transports.get(transportId);
    if (!transport) throw new Error('Transport not found');

    // Check if router can consume
    if (!room.router.canConsume({ producerId, rtpCapabilities })) {
      logger.warn(`Cannot consume producer ${producerId}`);
      return null;
    }

    const consumer = await transport.consume({
      producerId,
      rtpCapabilities,
      paused: false
    });

    peer.consumers.set(consumer.id, consumer);

    consumer.on('transportclose', () => {
      consumer.close();
      peer.consumers.delete(consumer.id);
    });

    consumer.on('producerclose', () => {
      consumer.close();
      peer.consumers.delete(consumer.id);
    });

    return consumer;
  }

  getRoomProducers(roomId: string, excludePeerId?: string): Array<{ peerId: string; producerId: string; kind: string }> {
    const room = this.rooms.get(roomId);
    if (!room) return [];

    const producers: Array<{ peerId: string; producerId: string; kind: string }> = [];

    for (const [peerId, peer] of room.peers) {
      if (excludePeerId && peerId === excludePeerId) continue;

      for (const [producerId, producer] of peer.producers) {
        producers.push({
          peerId,
          producerId,
          kind: producer.kind
        });
      }
    }

    return producers;
  }

  removePeer(roomId: string, peerId: string) {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const peer = room.peers.get(peerId);
    if (!peer) return;

    // Close all resources
    peer.consumers.forEach(consumer => consumer.close());
    peer.producers.forEach(producer => producer.close());
    peer.transports.forEach(transport => transport.close());

    room.peers.delete(peerId);
    logger.debug(`Peer removed: ${peerId} from room ${roomId}`);

    // Clean up empty rooms
    if (room.peers.size === 0) {
      room.router.close();
      this.rooms.delete(roomId);
      logger.info(`Room closed: ${roomId}`);
    }
  }

  getRouterRtpCapabilities(roomId: string): any {
    const room = this.rooms.get(roomId);
    if (!room) throw new Error('Room not found');
    return room.router.rtpCapabilities;
  }

  async close() {
    // Close all rooms
    for (const [roomId, room] of this.rooms) {
      for (const [peerId, peer] of room.peers) {
        peer.consumers.forEach(consumer => consumer.close());
        peer.producers.forEach(producer => producer.close());
        peer.transports.forEach(transport => transport.close());
      }
      room.router.close();
    }
    this.rooms.clear();

    if (this.worker) {
      this.worker.close();
    }

    logger.info('Media server closed');
  }
}

let mediaServer: MediaServer;

export async function setupMediaServer(): Promise<MediaServer> {
  mediaServer = new MediaServer();
  await mediaServer.initialize();
  return mediaServer;
}

export function getMediaServer(): MediaServer {
  if (!mediaServer) {
    throw new Error('Media server not initialized');
  }
  return mediaServer;
}