import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db/prisma.js';
import { as, createSchool, type TestSchool } from './fixtures.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const PDF = Buffer.from('%PDF-1.4\n%%EOF');
const HTML = Buffer.from('<html><script>alert(1)</script></html>');

type Person = { api: TestSchool['admin']['api'] };
let school: TestSchool;
let other: TestSchool;
beforeAll(async () => {
  [school, other] = await Promise.all([createSchool(), createSchool()]);
});

const upload = (person: Person, contents: Buffer, name: string, category = 'homework') =>
  person.api.post('/uploads').field('category', category).attach('file', contents, name);
const pathOf = (url: string) => url.replace('/api/v1', '');
const canOpen = async (person: Person, url: string) => (await person.api.get(pathOf(url))).status === 200;

describe('opening files', () => {
  it('work a student hands in opens for them, their parent, their teacher and the admin only', async () => {
    const { url } = (await upload(school.asha, PDF, 'answers.pdf')).body.data;
    for (const person of [school.asha, school.ashaParent, school.teacher, school.admin]) {
      expect(await canOpen(person, url)).toBe(true);
    }
    for (const person of [school.ravi, school.raviParent, school.otherTeacher, other.admin]) {
      expect((await person.api.get(pathOf(url))).status).toBe(404);
    }
    expect((await as().get(pathOf(url))).status).toBe(401);
  });

  it('a worksheet from a teacher opens for everyone in the school, and no one outside', async () => {
    const { url } = (await upload(school.teacher, PDF, 'worksheet.pdf')).body.data;
    expect(await canOpen(school.ravi, url)).toBe(true);
    expect(await canOpen(school.ashaParent, url)).toBe(true);
    expect(await canOpen(other.asha, url)).toBe(false);
  });

  it('comes back unchanged, with its real type and name', async () => {
    const { url } = (await upload(school.teacher, PDF, 'पाठ 1.pdf')).body.data;
    const res = await school.asha.api.get(pathOf(url));
    expect(res.body).toEqual(PDF);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toMatch(/^inline; .*filename\*=UTF-8''%E0/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('uploading', () => {
  it('goes by what is inside the file, not its name', async () => {
    expect((await upload(school.asha, HTML, 'photo.png')).status).toBe(400);
    expect((await upload(school.asha, HTML, 'page.html')).status).toBe(400);
    const renamed = await upload(school.asha, PNG, 'notes.txt');
    expect(renamed.body.data.mimetype).toBe('image/png');
    expect(renamed.body.data.filename).toMatch(/\.png$/);
  });

  it('needs a sign-in and a sensible size', async () => {
    expect((await as().post('/uploads').attach('file', PNG, 'a.png')).status).toBe(401);
    const big = await upload(school.asha, Buffer.concat([PNG, Buffer.alloc(10 * 1024 * 1024)]), 'big.png');
    expect(big.status).toBe(400);
    expect(big.body.error.message).toBe('This file is too large');
    expect((await school.asha.api.post('/uploads')).status).toBe(400);
  });
});

describe('profile photos', () => {
  it('must be images, show across the school, and are cleared when deleted', async () => {
    const send = (contents: Buffer, name: string) => school.asha.api.post('/uploads/avatar').attach('avatar', contents, name);
    expect((await send(PDF, 'me.png')).status).toBe(400);
    const { url } = (await send(PNG, 'me.png')).body.data;
    expect((await school.asha.api.get('/auth/me')).body.data.avatarUrl).toBe(url);
    expect(await canOpen(school.ravi, url)).toBe(true);
    expect(await canOpen(other.ravi, url)).toBe(false);

    expect((await school.asha.api.delete(pathOf(url))).status).toBe(200);
    expect((await school.asha.api.get('/auth/me')).body.data.avatarUrl).toBeNull();
    expect((await school.asha.api.get(pathOf(url))).status).toBe(404);
  });
});

describe('deleting', () => {
  it('is for the owner or the school admin', async () => {
    const mine = (await upload(school.asha, PNG, 'a.png')).body.data;
    for (const person of [school.ravi, school.teacher, school.ashaParent, other.admin]) {
      expect((await person.api.delete(pathOf(mine.url))).status).toBe(404);
    }
    expect(await prisma.storedFile.count({ where: { id: mine.id } })).toBe(1);
    expect((await school.admin.api.delete(pathOf(mine.url))).status).toBe(200);
    expect(await prisma.storedFile.count({ where: { id: mine.id } })).toBe(0);
  });
});
