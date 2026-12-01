import {
  BadRequestException,
  Controller,
  InternalServerErrorException,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { createHash } from 'node:crypto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

interface UploadedReceiptFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

@Controller('uploads')
@UseGuards(JwtAuthGuard)
export class UploadsController {
  @Post('receipt')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_FILE_SIZE_BYTES },
    }),
  )
  async uploadReceipt(@UploadedFile() file?: UploadedReceiptFile) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Receipt file is required');
    }

    if (!ALLOWED_MIMES.has(file.mimetype?.toLowerCase())) {
      throw new BadRequestException(
        'Unsupported file type. Allowed: JPG, PNG, WEBP, HEIC, PDF',
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException('File size exceeds 5 MB limit');
    }

    let cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    let apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    let apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

    if ((!cloudName || !apiKey || !apiSecret) && process.env.CLOUDINARY_URL) {
      try {
        const parsed = new URL(process.env.CLOUDINARY_URL.trim());
        cloudName = cloudName || parsed.hostname;
        apiKey = apiKey || decodeURIComponent(parsed.username);
        apiSecret = apiSecret || decodeURIComponent(parsed.password);
      } catch {
        // Ignore malformed CLOUDINARY_URL
      }
    }

    if (!cloudName || !apiKey || !apiSecret) {
      throw new InternalServerErrorException(
        'Cloudinary is not configured (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET)',
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'motocruze/receipts';
    const stringToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = createHash('sha1').update(stringToSign).digest('hex');

    const formData = new FormData();
    formData.append(
      'file',
      new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
      file.originalname || 'receipt',
    );
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('signature', signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`,
      {
        method: 'POST',
        body: formData,
      },
    );

    const payload = (await response.json().catch(() => null)) as
      | { secure_url?: string; public_id?: string; error?: { message?: string } }
      | null;

    if (!response.ok || !payload?.secure_url) {
      throw new InternalServerErrorException(
        payload?.error?.message || 'Failed to upload receipt to Cloudinary',
      );
    }

    return {
      filename: payload.public_id ?? 'receipt',
      url: payload.secure_url,
      mimetype: file.mimetype,
      size: file.size,
    };
  }
}
