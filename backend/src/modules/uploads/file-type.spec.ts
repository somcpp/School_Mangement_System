import { describe, expect, it } from 'vitest';
import { fileLinkSchema } from './file-link.js';
import { detectFileType } from './file-type.js';

const zip = (...names: string[]) =>
  Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from(['[Content_Types].xml', ...names].join('\0'))]);
const oldOffice = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0]);

describe('detectFileType', () => {
  it.each([
    ['a JPEG', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'x', '.jpg'],
    ['a WEBP', Buffer.from('RIFF0000WEBPVP8 '), 'x', '.webp'],
    ['a PDF with a wrong name', Buffer.from('%PDF-1.7'), 'photo.png', '.pdf'],
    ['a Word file', zip('word/document.xml'), 'x', '.docx'],
    ['an Excel file', zip('xl/workbook.xml'), 'x', '.xlsx'],
    ['an older Word file', oldOffice, 'notes.DOC', '.doc'],
    ['plain text', Buffer.from('गणित'), 'notes.txt', '.txt'],
  ])('recognises %s', (_, contents, name, extension) => {
    expect(detectFileType(contents, name)?.extension).toBe(extension);
  });

  it.each([
    ['an empty file', Buffer.alloc(0), 'a.txt'],
    ['a web page', Buffer.from('<html>'), 'a.html'],
    ['a drawing that can run scripts', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">'), 'a.svg'],
    ['a program', Buffer.from('MZ\0\0'), 'a.txt'],
    ['an ordinary zip', Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2]), 'a.docx'],
  ])('refuses %s', (_, contents, name) => {
    expect(detectFileType(contents, name)).toBeNull();
  });
});

describe('fileLinkSchema', () => {
  it('accepts our files and web addresses, and nothing else', () => {
    const ok = (link: string) => fileLinkSchema.safeParse(link).success;
    expect(ok('/api/v1/uploads/files/3f0e8b9e-2f53-4c8e-9a39-1b1c5f0f9a11')).toBe(true);
    expect(ok('https://example.com/sheet.pdf')).toBe(true);
    for (const link of ['javascript:alert(1)', 'data:text/html,x', '/api/v1/uploads/files/../../auth/me', '//example.com']) {
      expect(ok(link)).toBe(false);
    }
  });
});
