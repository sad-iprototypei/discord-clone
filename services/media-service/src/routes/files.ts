import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import * as Minio from 'minio';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';
import sharp from 'sharp';

const router = Router();

// MinIO client
const minioClient = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000'),
  useSSL: false,
  accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin'
});

const bucketName = process.env.MINIO_BUCKET || 'discord-uploads';

// Ensure bucket exists
async function ensureBucket() {
  const exists = await minioClient.bucketExists(bucketName);
  if (!exists) {
    await minioClient.makeBucket(bucketName, 'us-east-1');
  }
}
ensureBucket().catch(console.error);

// Multer configuration
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow images, videos, and common document types
    const allowedTypes = [
      'image/', 'video/', 'audio/',
      'application/pdf',
      'text/plain',
      'application/zip'
    ];
    
    if (allowedTypes.some(type => file.mimetype.startsWith(type) || file.mimetype === type)) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed'));
    }
  }
});

router.use(authenticate);

// Upload file
router.post('/upload', upload.single('file'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      throw new AppError(400, 'No file uploaded');
    }

    const { channelId } = req.body;
    const file = req.file;
    const fileId = uuidv4();
    const extension = file.originalname.split('.').pop();
    const objectName = `${channelId || 'general'}/${fileId}.${extension}`;

    // Process image thumbnails
    let thumbnailUrl = null;
    let dimensions = null;

    if (file.mimetype.startsWith('image/')) {
      try {
        const thumbnailBuffer = await sharp(file.buffer)
          .resize(320, 240, { fit: 'inside', withoutEnlargement: true })
          .toBuffer();
        
        const thumbnailName = `${channelId || 'general'}/${fileId}_thumb.jpg`;
        await minioClient.putObject(bucketName, thumbnailName, thumbnailBuffer, thumbnailBuffer.length, {
          'Content-Type': 'image/jpeg'
        });
        
        thumbnailUrl = `/api/v1/files/${thumbnailName}`;

        // Get dimensions
        const metadata = await sharp(file.buffer).metadata();
        dimensions = { width: metadata.width, height: metadata.height };
      } catch (err) {
        console.error('Thumbnail generation failed:', err);
      }
    }

    // Upload original file
    await minioClient.putObject(bucketName, objectName, file.buffer, file.size, {
      'Content-Type': file.mimetype,
      'Original-Filename': file.originalname
    });

    const fileUrl = `/api/v1/files/${objectName}`;

    res.json({
      id: fileId,
      url: fileUrl,
      thumbnailUrl,
      filename: file.originalname,
      size: file.size,
      contentType: file.mimetype,
      dimensions,
      uploadedAt: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
});

// Get file
router.get('/:channelId/:fileId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId, fileId } = req.params;
    const objectName = `${channelId}/${fileId}`;

    const stat = await minioClient.statObject(bucketName, objectName);
    
    res.setHeader('Content-Type', stat.metaData['content-type'] || 'application/octet-stream');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Disposition', `inline; filename="${stat.metaData['original-filename'] || fileId}"`);

    const stream = await minioClient.getObject(bucketName, objectName);
    stream.pipe(res);
  } catch (error) {
    next(new AppError(404, 'File not found'));
  }
});

// Delete file
router.delete('/:channelId/:fileId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { channelId, fileId } = req.params;
    const objectName = `${channelId}/${fileId}`;

    await minioClient.removeObject(bucketName, objectName);
    
    // Also remove thumbnail if exists
    try {
      await minioClient.removeObject(bucketName, `${channelId}/${fileId}_thumb.jpg`);
    } catch (e) {
      // Thumbnail might not exist
    }

    res.json({ message: 'File deleted' });
  } catch (error) {
    next(new AppError(404, 'File not found'));
  }
});

// Get presigned URL for upload (direct to S3)
router.post('/presigned-url', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { filename, contentType } = req.body;
    const fileId = uuidv4();
    const objectName = `uploads/${fileId}/${filename}`;

    const presignedUrl = await minioClient.presignedPutObject(bucketName, objectName, 3600);

    res.json({
      uploadUrl: presignedUrl,
      fileUrl: `/api/v1/files/${objectName}`,
      fileId
    });
  } catch (error) {
    next(error);
  }
});

export { router as fileRouter };