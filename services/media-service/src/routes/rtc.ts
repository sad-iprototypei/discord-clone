import { Router, Request, Response, NextFunction } from 'express';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import { getMediaServer } from '../media/mediasoup';

const router = Router();

router.use(authenticate);

// Get router RTP capabilities
router.get('/capabilities/:roomId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { roomId } = req.params;
    const mediaServer = getMediaServer();
    
    const rtpCapabilities = mediaServer.getRouterRtpCapabilities(roomId);
    
    res.json({ rtpCapabilities });
  } catch (error) {
    next(error);
  }
});

// Create WebRTC transport
router.post('/transport/:roomId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { roomId } = req.params;
    const { direction } = req.body; // 'send' or 'recv'
    const userId = req.user!.userId;
    
    const mediaServer = getMediaServer();
    const transport = await mediaServer.createWebRtcTransport(roomId, userId);
    
    res.json({
      id: transport.id,
      iceParameters: transport.iceParameters,
      iceCandidates: transport.iceCandidates,
      dtlsParameters: transport.dtlsParameters
    });
  } catch (error) {
    next(error);
  }
});

// Connect transport (DTLS)
router.post('/transport/:transportId/connect', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { transportId } = req.params;
    const { dtlsParameters, roomId } = req.body;
    const userId = req.user!.userId;
    
    const mediaServer = getMediaServer();
    // This would need to be implemented to store and retrieve transports
    // Simplified for this example
    
    res.json({ connected: true });
  } catch (error) {
    next(error);
  }
});

// Produce (send media)
router.post('/produce/:roomId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { roomId } = req.params;
    const { transportId, kind, rtpParameters, appData } = req.body;
    const userId = req.user!.userId;
    
    const mediaServer = getMediaServer();
    const producer = await mediaServer.createProducer(
      roomId,
      userId,
      transportId,
      kind,
      rtpParameters,
      appData
    );
    
    res.json({
      id: producer.id,
      kind: producer.kind
    });
  } catch (error) {
    next(error);
  }
});

// Consume (receive media)
router.post('/consume/:roomId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { roomId } = req.params;
    const { transportId, producerId, rtpCapabilities } = req.body;
    const userId = req.user!.userId;
    
    const mediaServer = getMediaServer();
    const consumer = await mediaServer.createConsumer(
      roomId,
      userId,
      transportId,
      producerId,
      rtpCapabilities
    );
    
    if (!consumer) {
      throw new AppError(400, 'Cannot consume');
    }
    
    res.json({
      id: consumer.id,
      producerId: consumer.producerId,
      kind: consumer.kind,
      rtpParameters: consumer.rtpParameters
    });
  } catch (error) {
    next(error);
  }
});

// Get room producers
router.get('/producers/:roomId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { roomId } = req.params;
    const userId = req.user!.userId;
    
    const mediaServer = getMediaServer();
    const producers = mediaServer.getRoomProducers(roomId, userId);
    
    res.json({ producers });
  } catch (error) {
    next(error);
  }
});

// Get TURN server credentials (for NAT traversal)
router.get('/turn-credentials', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // In production, generate temporary credentials from your TURN server
    // For development, return static credentials or use a service like Twilio
    res.json({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
        // Add TURN servers in production
      ]
    });
  } catch (error) {
    next(error);
  }
});

export { router as rtcRouter };