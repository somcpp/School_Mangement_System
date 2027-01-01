import { describe, expect, it } from 'vitest';
import { homeFor, menuFor, pageFor } from './navigation';

describe('which pages each role can open', () => {
  it.each([
    ['STUDENT', '/students'],
    ['STUDENT', '/teachers'],
    ['STUDENT', '/reports'],
    ['STUDENT', '/admin/schools'],
    ['PARENT', '/students'],
    ['PARENT', '/my-subjects'],
    ['TEACHER', '/finance'],
    ['TEACHER', '/teachers'],
    ['TEACHER', '/reports'],
    ['SCHOOL_ADMIN', '/admin/dashboard'],
    ['SCHOOL_ADMIN', '/my-subjects'],
    ['SCHOOL_ADMIN', '/homework'],
    ['SUPER_ADMIN', '/students'],
  ] as const)('keeps %s out of %s', (role, path) => {
    expect(pageFor(role, path)).toBeUndefined();
  });

  it('allows a page and the pages inside it, by the name that role uses', () => {
    expect(pageFor('STUDENT', '/my-subjects/abc')?.name).toBe('Subjects');
    expect(pageFor('PARENT', '/exams')?.name).toBe('Results');
    expect(pageFor('PARENT', '/homework')?.name).toBe('Homework');
    expect(pageFor('TEACHER', '/academics')?.name).toBe('My classes');
  });

  it('does not confuse pages that start the same way', () => {
    expect(pageFor('SCHOOL_ADMIN', '/students-old')).toBeUndefined();
  });

  it('leaves out features that are not built', () => {
    for (const role of ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT', 'PARENT', 'SUPER_ADMIN'] as const) {
      const paths = menuFor(role).map((p) => p.to);
      expect(paths).not.toContain('/library');
      expect(paths).not.toContain('/messages');
      expect(paths).not.toContain('/settings');
      expect(paths[0]).toBe(homeFor(role));
    }
  });
});
