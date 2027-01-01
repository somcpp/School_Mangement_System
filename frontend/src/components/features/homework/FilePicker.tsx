/**
 * @file FilePicker.tsx
 * @description Adds one file: uploads it, shows its name, and lets it be taken off again. And the
 * link that opens a file or a web page somebody attached.
 */
import React, { useId, useState } from 'react';
import { ExternalLink, FileText, LoaderCircle, Paperclip, Trash2 } from 'lucide-react';
import { uploadService } from '../../../services/upload.service';
import { errorMessage } from '../../../lib/api';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui';

export interface PickedFile {
  url: string;
  name: string;
}

interface FilePickerProps {
  label: string;
  hint?: string;
  value: PickedFile | null;
  onChange: (file: PickedFile | null) => void;
  onBusy?: (busy: boolean) => void;
}

export const FilePicker: React.FC<FilePickerProps> = ({ label, hint = 'PDF, photo or Word file, up to 10 MB', value, onChange, onBusy }) => {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Uploaded here and not sent yet, so taking it off may delete it. */
  const [fresh, setFresh] = useState<string | null>(null);

  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    onBusy?.(true);
    setError(null);
    try {
      const saved = await uploadService.uploadFile(file, 'homework');
      setFresh(saved.url);
      onChange({ url: saved.url, name: saved.originalName });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  };

  return (
    <div>
      <p className="mb-1 text-xs text-muted">{label}</p>
      {value ? (
        <div className="flex items-center gap-3 rounded-lg bg-surface-raised px-3 py-2">
          <FileText className="size-4.5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{value.name}</span>
          <Button
            variant="quiet"
            size="sm"
            aria-label={`Take off ${value.name}`}
            onClick={() => {
              if (value.url === fresh) void uploadService.deleteFile(value.url).catch(() => undefined);
              onChange(null);
            }}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ) : (
        <label
          htmlFor={id}
          className={cn(
            'flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-border-dark px-3 py-2.5 text-sm hover:bg-surface-raised',
            'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-strong'
          )}
        >
          {busy ? <LoaderCircle className="size-4.5 animate-spin" aria-hidden /> : <Paperclip className="size-4.5" aria-hidden />}
          <span>
            <b className="block font-semibold text-heading">{busy ? 'Uploading' : 'Choose a file'}</b>
            <span className="text-xs text-muted">{hint}</span>
          </span>
          <input
            id={id}
            type="file"
            className="sr-only"
            disabled={busy}
            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
            onChange={(e) => void upload(e.target.files?.[0])}
          />
        </label>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-risk">
          {error}
        </p>
      )}
    </div>
  );
};

export const AttachedFile: React.FC<{ url?: string | null; name?: string | null }> = ({ url, name }) =>
  url ? (
    <a
      href={uploadService.getFileUrl(url)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-2 rounded-lg bg-surface-raised px-3 py-2 text-sm font-semibold text-heading hover:brightness-95"
    >
      <ExternalLink className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{name || 'Open the file'}</span>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  ) : null;
