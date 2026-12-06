'use client';

import { useRef, useState } from 'react';
import { Camera, Paperclip, X, FileText, ExternalLink, Loader2 } from 'lucide-react';
import { resolveReceiptUrl, uploadReceiptFile } from '@/lib/api';

interface ReceiptUploadProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.size <= 900 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '') || 'receipt';
          resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function ReceiptUpload({
  value,
  onChange,
  label = 'Receipt / Bill Photo',
}: ReceiptUploadProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setUploading(true);
    try {
      const prepared = await compressImageIfNeeded(file);
      if (prepared.size > 4 * 1024 * 1024) {
        throw new Error('File is too large (max 4 MB for upload).');
      }
      const uploaded = await uploadReceiptFile(prepared);
      onChange(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload receipt');
    } finally {
      setUploading(false);
    }
  };

  const resolvedUrl = resolveReceiptUrl(value);
  const isPdf = value.toLowerCase().endsWith('.pdf');

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-neutral-600">
        {label}
      </label>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        onChange={handleFileSelected}
        className="hidden"
      />

      {value ? (
        <div className="flex items-center justify-between gap-3 p-2.5 border border-neutral-200 rounded-lg bg-neutral-50/70">
          <div className="flex items-center gap-3 min-w-0">
            {isPdf ? (
              <div className="w-11 h-11 rounded-md bg-neutral-200/70 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-neutral-600" />
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={resolvedUrl}
                alt="Receipt preview"
                className="w-11 h-11 rounded-md object-cover border border-neutral-200 shrink-0 bg-white"
              />
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-neutral-800 truncate">
                {isPdf ? 'PDF Receipt Attached' : 'Receipt Photo Attached'}
              </p>
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-900 underline mt-0.5"
              >
                View full size <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Remove receipt"
            className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-md shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-200 rounded-lg bg-white text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Camera className="w-3.5 h-3.5" />
            )}
            Snap Photo
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-200 rounded-lg bg-white text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            <Paperclip className="w-3.5 h-3.5" />
            Attach Bill / Screenshot
          </button>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
