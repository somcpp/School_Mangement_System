/**
 * @file file-type.ts
 * @description Works out what a file really is from its contents. The name and type sent by the
 * browser can say anything.
 */
export interface FileType {
  mimeType: string;
  extension: string;
}

const type = (mimeType: string, extension: string): FileType => ({ mimeType, extension });

const OFFICE = 'application/vnd.openxmlformats-officedocument';

const startsWith = (buffer: Buffer, bytes: number[], at = 0) =>
  buffer.length >= at + bytes.length && bytes.every((byte, i) => buffer[at + i] === byte);

const isText = (buffer: Buffer) => {
  if (buffer.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return true;
  } catch {
    return false;
  }
};

/** Returns null for anything that is not an allowed kind of file. */
export const detectFileType = (buffer: Buffer, originalName = ''): FileType | null => {
  if (buffer.length === 0) return null;
  const extension = originalName.toLowerCase().split('.').pop();

  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return type('image/jpeg', '.jpg');
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return type('image/png', '.png');
  if (buffer.subarray(0, 4).toString('latin1') === 'GIF8') return type('image/gif', '.gif');
  if (buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP') {
    return type('image/webp', '.webp');
  }
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return type('application/pdf', '.pdf');

  // Word and Excel files are zip archives with known folders inside
  if (startsWith(buffer, [0x50, 0x4b, 0x03, 0x04]) && buffer.includes('[Content_Types].xml')) {
    if (buffer.includes('word/')) return type(`${OFFICE}.wordprocessingml.document`, '.docx');
    if (buffer.includes('xl/')) return type(`${OFFICE}.spreadsheetml.sheet`, '.xlsx');
    return null;
  }
  // The older Word and Excel formats share one container, so the name decides which it is
  if (startsWith(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    if (extension === 'doc') return type('application/msword', '.doc');
    if (extension === 'xls') return type('application/vnd.ms-excel', '.xls');
    return null;
  }
  if (extension === 'txt' && isText(buffer)) return type('text/plain', '.txt');
  return null;
};

export const isImage = (fileType: FileType) => fileType.mimeType.startsWith('image/');
