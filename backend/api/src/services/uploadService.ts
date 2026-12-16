import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../middleware/errorHandler';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function getUploadsDir(): string {
  return path.resolve(process.cwd(), 'uploads');
}

function hasValidImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const normalized = file.mimetype.toLowerCase();
    if (!ALLOWED_MIME_TO_EXT[normalized]) {
      cb(
        new AppError(
          400,
          'INVALID_FILE_TYPE',
          'Only JPEG, PNG, and WebP images are supported.'
        )
      );
      return;
    }
    cb(null, true);
  },
});

export function parseSingleImageUpload(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const mw = uploader.any();
  mw(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(
            new AppError(
              400,
              'FILE_TOO_LARGE',
              'Image size cannot exceed 5 MB.'
            )
          );
          return;
        }
        next(new AppError(400, 'UPLOAD_ERROR', err.message));
        return;
      }
      next(err);
      return;
    }
    next();
  });
}

export interface SavedImageResult {
  filename: string;
  path: string;
  url: string;
  mimeType: string;
  size: number;
}

export async function saveUploadedImage(req: Request): Promise<SavedImageResult> {
  const files = Array.isArray(req.files) ? req.files : [];
  const file = files[0];

  if (!file) {
    throw new AppError(400, 'FILE_REQUIRED', 'Please select an image file to upload.');
  }

  const mimeType = file.mimetype.toLowerCase();
  const ext = ALLOWED_MIME_TO_EXT[mimeType];
  if (!ext || !hasValidImageMagicBytes(file.buffer, mimeType)) {
    throw new AppError(
      400,
      'INVALID_FILE_TYPE',
      'Uploaded file is not a valid JPEG, PNG, or WebP image.'
    );
  }

  const uploadsDir = getUploadsDir();
  await fs.mkdir(uploadsDir, { recursive: true });

  const filename = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(uploadsDir, filename);
  await fs.writeFile(fullPath, file.buffer);

  const relativePath = `/uploads/${filename}`;
  const host = req.get('host');
  const url = host ? `${req.protocol}://${host}${relativePath}` : relativePath;

  return {
    filename,
    path: relativePath,
    url,
    mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
    size: file.size,
  };
}
