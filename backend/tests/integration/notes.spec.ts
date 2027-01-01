/** Study notes: who may share them, who may read them and who may remove them. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createSchool, type TestSchool } from './fixtures.js';
import { prisma } from '../../src/db/prisma.js';

let school: TestSchool;
let other: TestSchool;
beforeAll(async () => {
  [school, other] = await Promise.all([createSchool(), createSchool()]);
});

type Person = Pick<TestSchool['admin'], 'api'>;
const note = (place: TestSchool['six'], more: object = {}) => ({
  classId: place.id, subjectId: place.subjectId, title: 'Fractions', content: 'Halves and quarters.', ...more,
});
const share = (person: Person, place: TestSchool['six'], more?: object) =>
  person.api.post('/materials').send(note(place, more));
const ids = async (person: Person, query = '') =>
  (await person.api.get(`/materials${query}`)).body.data.map((n: { id: string }) => n.id);

describe('sharing a note', () => {
  it('is for the teacher of that subject in that class, and for admins', async () => {
    expect((await share(school.teacher, school.six)).status).toBe(201);
    expect((await share(school.teacher, school.seven)).status).toBe(403);
    expect((await share(school.teacher, { ...school.six, subjectId: school.seven.subjectId })).status).toBe(403);
    for (const person of [school.asha, school.ashaParent]) expect((await share(person, school.six)).status).toBe(403);

    const byAdmin = await share(school.admin, school.seven);
    expect(byAdmin.status).toBe(201);
    expect(byAdmin.body.data.teacher.id).toBe(school.otherTeacher.id);
  });

  it('refuses ids from another school, a section of another class, and unsafe links', async () => {
    expect((await share(school.admin, other.six)).status).toBe(400);
    expect((await share(school.teacher, school.six, { sectionId: school.seven.sectionId })).status).toBe(400);
    expect((await share(school.teacher, school.six, { attachmentUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await share(school.teacher, school.six, { title: ' ' })).status).toBe(400);
  });
});

describe('reading notes', () => {
  it('is for the students of the class, their parents, and staff who take it', async () => {
    const six = (await share(school.teacher, school.six)).body.data.id;
    const seven = (await share(school.otherTeacher, school.seven)).body.data.id;

    for (const person of [school.asha, school.ashaParent, school.teacher]) {
      const seen = await ids(person);
      expect(seen).toContain(six);
      expect(seen).not.toContain(seven);
      expect(await ids(person, `?classId=${school.seven.id}`)).toEqual([]);
      expect(await ids(person, `?sectionId=${school.seven.sectionId}`)).toEqual([]);
    }
    expect(await ids(school.ashaParent, `?studentId=${school.asha.id}`)).toContain(six);
    expect(await ids(school.ashaParent, `?studentId=${school.ravi.id}`)).toEqual([]);
    expect(await ids(school.admin)).toEqual(expect.arrayContaining([six, seven]));
    for (const person of [other.admin, other.teacher, other.asha]) expect(await ids(person)).not.toContain(six);
  });

  it('keeps a note for one section away from the others', async () => {
    const { id: sectionId } = await prisma.section.create({
      data: { schoolId: school.schoolId, classId: school.six.id, name: 'B' },
    });
    const onlyB = (await share(school.teacher, school.six, { sectionId })).body.data.id;
    expect(await ids(school.asha)).not.toContain(onlyB);
    expect(await ids(school.teacher, `?sectionId=${sectionId}`)).toContain(onlyB);
  });
});

describe('removing a note', () => {
  it('is for its teacher or an admin of the same school', async () => {
    const { id } = (await share(school.teacher, school.six)).body.data;
    expect((await school.otherTeacher.api.delete(`/materials/${id}`)).status).toBe(404);
    expect((await other.admin.api.delete(`/materials/${id}`)).status).toBe(404);
    expect((await school.asha.api.delete(`/materials/${id}`)).status).toBe(403);
    expect((await school.teacher.api.delete(`/materials/${id}`)).status).toBe(200);
    expect(await ids(school.admin)).not.toContain(id);
  });
});
