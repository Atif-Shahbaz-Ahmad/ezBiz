import { Router, type Response } from 'express';
import type { ApiResponse, UploadedImageResponse } from '@ezbiz/types';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { parseSingleImageUpload, saveUploadedImage } from '../services/uploadService';
import { logger } from '../utils/logger';

const router = Router();

router.post(
  '/image',
  requireAuth,
  parseSingleImageUpload,
  async (
    req: AuthenticatedRequest,
    res: Response<ApiResponse<UploadedImageResponse>>,
    next
  ) => {
    try {
      const saved = await saveUploadedImage(req);
      logger.info('Image uploaded', {
        userId: req.user?.id || req.userId,
        path: saved.path,
        size: saved.size,
      });

      res.status(201).json({
        success: true,
        data: {
          url: saved.url,
          path: saved.path,
          mimeType: saved.mimeType,
          size: saved.size,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
