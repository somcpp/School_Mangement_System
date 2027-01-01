/**
 * @file AvatarUploader.tsx
 * @description Reusable Avatar / Profile Picture uploader with a live preview.
 */

import React, { useState, useRef } from 'react';
import { Camera, Trash2, RefreshCw, Upload, Check, AlertCircle } from 'lucide-react';
import { uploadService } from '../../services/upload.service';

interface AvatarUploaderProps {
  currentAvatarUrl?: string | null;
  onAvatarChange: (newUrl: string | null) => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  fallbackName?: string;
  allowDelete?: boolean;
  /** The photo is for a new person, not for the one signed in. */
  forSomeoneElse?: boolean;
}

export const AvatarUploader: React.FC<AvatarUploaderProps> = ({
  currentAvatarUrl,
  onAvatarChange,
  size = 'md',
  fallbackName = 'User',
  allowDelete = true,
  forSomeoneElse = false,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Size configurations
  const sizeClasses = {
    sm: 'w-12 h-12 text-sm',
    md: 'w-20 h-20 text-xl',
    lg: 'w-28 h-28 text-2xl',
    xl: 'w-36 h-36 text-2xl',
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate image MIME type
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (PNG, JPG, WEBP).');
      return;
    }

    // Validate size (max 5 MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be under 5 MB.');
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const res = await (forSomeoneElse ? uploadService.uploadFile(file, 'avatars') : uploadService.uploadAvatar(file));
      onAvatarChange(res.url);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      console.error('Avatar upload failed:', err);
      setError(err?.response?.data?.error?.message || 'Failed to upload photo.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!currentAvatarUrl) return;

    setIsDeleting(true);
    setError(null);

    try {
      if (currentAvatarUrl.includes('/uploads/files/')) await uploadService.deleteFile(currentAvatarUrl);
      onAvatarChange(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      console.error('Failed to remove avatar:', err);
      setError(err?.response?.data?.error?.message || 'Could not remove the photo.');
    } finally {
      setIsDeleting(false);
    }
  };

  const initialLetter = (fallbackName || 'U').charAt(0).toUpperCase();

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative group">
        {/* Avatar Container */}
        <div
          className={`${sizeClasses[size]} rounded-3xl overflow-hidden bg-second p-1 flex items-center justify-center relative`}
        >
          {currentAvatarUrl ? (
            <img
              src={uploadService.getFileUrl(currentAvatarUrl)}
              alt={fallbackName}
              className="w-full h-full rounded-2xl object-cover bg-surface"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = 'none';
              }}
            />
          ) : (
            <div className="w-full h-full rounded-2xl bg-accent text-on-accent flex items-center justify-center font-bold">
              {initialLetter}
            </div>
          )}

          {/* Loading Overlay */}
          {(isUploading || isDeleting) && (
            <div className="absolute inset-0 bg-backdrop rounded-3xl flex items-center justify-center z-10">
              <RefreshCw className="w-6 h-6 text-on-second animate-spin" />
            </div>
          )}

          {/* Hover Camera Overlay */}
          {!isUploading && !isDeleting && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 bg-backdrop rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-on-second cursor-pointer z-10"
              title="Upload new photo"
            >
              <Camera className="w-5 h-5 mb-0.5" />
              <span className="text-xs font-bold">Change</span>
            </button>
          )}
        </div>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFileSelect}
          className="hidden"
        />

        {/* Floating Quick Action Badge */}
        {!isUploading && !isDeleting && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-accent hover:brightness-95 text-on-accent border-2 border-surface transition cursor-pointer"
            title="Upload photo"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Auxiliary Action Buttons */}
      <div className="flex items-center gap-2 mt-1">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading || isDeleting}
          className="text-xs font-bold text-link hover:underline cursor-pointer flex items-center gap-1 disabled:opacity-50"
        >
          {currentAvatarUrl ? 'Change Photo' : 'Upload Photo'}
        </button>

        {allowDelete && currentAvatarUrl && (
          <>
            <span className="text-muted text-xs">•</span>
            <button
              type="button"
              onClick={handleDelete}
              disabled={isUploading || isDeleting}
              className="text-xs font-bold text-risk hover:underline cursor-pointer flex items-center gap-0.5 disabled:opacity-50"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          </>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-center gap-1 text-xs text-risk font-medium mt-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
