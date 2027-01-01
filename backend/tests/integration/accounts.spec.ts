import { createServer } from 'http';
import type { AddressInfo } from 'net';
import request from 'supertest';
import { io } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db/prisma.js';
import { initSocketServer } from '../../src/socket/socket.server.js';
import { app, as, createPerson, createSchool, PASSWORD, type TestSchool } from './fixtures.js';

let school: TestSchool;
beforeAll(async () => {
  school = await createSchool();
});

const signIn = (email: string, password = PASSWORD) => as().post('/auth/login').send({ email, password });

describe('signing in', () => {
  it('works twice in the same second', async () => {
    const results = await Promise.all([signIn(school.admin.email), signIn(school.admin.email)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
  });

  it('is paused after ten wrong passwords for one account, and only that account', async () => {
    const attempts = await Promise.all(Array.from({ length: 10 }, () => signIn(school.ravi.email, 'wrong-password')));
    expect(new Set(attempts.map((r) => r.status))).toEqual(new Set([401]));
    expect((await signIn(school.ravi.email)).status).toBe(429);
    expect((await signIn(school.asha.email)).status).toBe(200);
  });

  it('says the same for an unknown email and a wrong password', async () => {
    const [unknown, wrong] = await Promise.all([signIn('nobody@example.test'), signIn(school.teacher.email, 'wrong-password')]);
    expect(unknown.status).toBe(wrong.status);
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });
});

describe('sessions', () => {
  const refresh = (cookies: string[]) => request(app).post('/api/v1/auth/refresh-token').set('Cookie', cookies);
  const cookiesFrom = (res: request.Response) => res.headers['set-cookie'] as unknown as string[];

  it('a refresh token works once', async () => {
    const cookies = cookiesFrom(await signIn(school.otherTeacher.email));
    expect((await refresh(cookies)).status).toBe(200);
    expect((await refresh(cookies)).status).toBe(401);
  });

  it('suspending a student ends their session and stops them signing in', async () => {
    const { asha, admin } = await createSchool();
    const cookies = cookiesFrom(await signIn(asha.email));
    expect((await admin.api.patch(`/students/${asha.id}`).send({ status: 'SUSPENDED' })).status).toBe(200);
    expect((await asha.api.get('/auth/me')).status).toBe(401);
    expect((await refresh(cookies)).status).toBe(401);
    expect((await signIn(asha.email)).status).toBe(403);

    await admin.api.patch(`/students/${asha.id}`).send({ status: 'ACTIVE' });
    expect((await signIn(asha.email)).status).toBe(200);
  });

  it('suspending a teacher or a whole school does the same', async () => {
    const { schoolId, teacher, admin } = await createSchool();
    expect((await admin.api.patch(`/teachers/${teacher.id}`).send({ status: 'SUSPENDED' })).status).toBe(200);
    expect((await signIn(teacher.email)).status).toBe(403);

    const platform = await createPerson('SUPER_ADMIN', null, 'platform');
    expect((await platform.api.patch(`/schools/${schoolId}`).send({ status: 'SUSPENDED' })).status).toBe(200);
    expect((await admin.api.get('/students')).status).toBe(403);
    expect((await signIn(admin.email)).status).toBe(403);
  });
});

describe('requests from other websites', () => {
  const post = (headers: Record<string, string>) =>
    request(app).post('/api/v1/auth/login').set(headers).send({ email: school.asha.email, password: PASSWORD });

  it('are refused, and our own site is accepted', async () => {
    expect((await post({ Origin: 'https://evil.example' })).status).toBe(403);
    expect((await post({ Origin: 'null' })).status).toBe(403);
    expect((await post({ 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);
    expect((await post({ Origin: 'http://localhost:5173' })).status).toBe(200);
  });
});

describe('password data', () => {
  it('is never in an answer', async () => {
    const paths = ['/auth/me', '/students', `/students/${school.asha.id}`, '/teachers', `/teachers/${school.teacher.id}`, '/assignments'];
    const answers = await Promise.all(paths.map((path) => school.admin.api.get(path)));
    answers.push(await school.ashaParent.api.get('/auth/me'), await signIn(school.otherTeacher.email));
    for (const answer of answers) {
      expect(answer.status).toBe(200);
      expect(answer.text).not.toMatch(/passwordHash|\$2[aby]\$/);
    }
  });
});

describe('live connection', () => {
  const server = createServer(app);
  let address: string;
  beforeAll(async () => {
    initSocketServer(server);
    await new Promise<void>((done) => server.listen(0, done));
    address = `http://localhost:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise((done) => server.close(done)));

  const connect = (auth: object) => io(address, { auth, transports: ['websocket'], reconnection: false, forceNew: true });
  const until = <T>(socket: ReturnType<typeof connect>, event: string) =>
    new Promise<T>((done) => socket.once(event, (value: T) => done(value)));

  it('refuses anyone without a valid sign-in', async () => {
    const claims = { userId: school.admin.userId, schoolId: school.schoolId, role: 'SCHOOL_ADMIN' };
    for (const auth of [{}, claims, { ...claims, token: 'made-up' }]) {
      const socket = connect(auth);
      expect((await until<Error>(socket, 'connect_error')).message).toBe('Sign in to connect');
      socket.close();
    }
  });

  it('shows who is online only inside the school, and closes when a person is suspended', async () => {
    const [mine, theirs] = await Promise.all([createSchool(), createSchool()]);
    const stranger = connect({ token: theirs.admin.token });
    expect(await until(stranger, 'online_users')).toEqual([theirs.admin.userId]);

    const admin = connect({ token: mine.admin.token });
    await until(admin, 'online_users');
    const joined = until(admin, 'user_status_change');
    const strangerSaw: unknown[] = [];
    stranger.onAny((...event) => strangerSaw.push(event));

    const student = connect({ token: mine.asha.token });
    expect((await until<string[]>(student, 'online_users')).sort()).toEqual([mine.admin.userId, mine.asha.userId].sort());
    expect(await joined).toEqual({ userId: mine.asha.userId, status: 'Online' });

    const closed = until(student, 'disconnect');
    await mine.admin.api.patch(`/students/${mine.asha.id}`).send({ status: 'SUSPENDED' });
    await closed;
    const again = connect({ token: mine.asha.token });
    await until(again, 'connect_error');
    expect(strangerSaw).toEqual([]);
    for (const socket of [stranger, admin, student, again]) socket.close();
  });
});
