import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PageGuard } from './App';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api } from './lib/api';
import { SESSION_ENDED, session } from './lib/session';

let signOut: () => Promise<void>;
const Page = ({ name }: { name: string }) => {
  signOut = useAuth().logout;
  return <p>{name}</p>;
};
const client = new QueryClient();
const openAt = (path: string) =>
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/login" element={<p>Sign-in page</p>} />
            <Route element={<PageGuard />}>
              <Route path="/dashboard" element={<Page name="Home page" />} />
              <Route path="/students" element={<Page name="Students page" />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );

const signedInAs = (role: string) => {
  const person = { id: 'u1', name: 'Asha', email: 'a@b.c', role };
  session.token = 'token';
  session.saveUser(person);
  vi.spyOn(api, 'get').mockResolvedValue({ data: { data: person } });
};

describe('opening a page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    session.clear();
    client.clear();
  });

  it('asks a visitor to sign in', () => {
    openAt('/students');
    expect(screen.getByText('Sign-in page')).toBeDefined();
  });

  it('lets a role open its own page', async () => {
    signedInAs('TEACHER');
    openAt('/students');
    expect(await screen.findByText('Students page')).toBeDefined();
  });

  it('sends a student who types the address of the student list home', async () => {
    signedInAs('STUDENT');
    openAt('/students');
    expect(await screen.findByText('Home page')).toBeDefined();
  });

  it('forgets everything on sign-out', async () => {
    signedInAs('SCHOOL_ADMIN');
    vi.spyOn(api, 'post').mockResolvedValue({});
    client.setQueryData(['students'], ['private']);
    openAt('/students');
    await screen.findByText('Students page');
    await act(() => signOut());
    expect(screen.getByText('Sign-in page')).toBeDefined();
    expect(client.getQueryData(['students'])).toBeUndefined();
    expect(session.token).toBeNull();
    expect(session.readUser()).toBeNull();
  });

  it('goes to sign-in when the session ends', async () => {
    signedInAs('PARENT');
    openAt('/dashboard');
    await screen.findByText('Home page');
    act(() => void window.dispatchEvent(new Event(SESSION_ENDED)));
    expect(screen.getByText('Sign-in page')).toBeDefined();
  });
});
