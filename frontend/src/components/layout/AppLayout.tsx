/**
 * @file AppLayout.tsx
 * @description The frame around every signed-in screen: side menu, top bar and phone menu.
 * Menus: computer 220px at the side, tablet behind a button, phone along the bottom.
 */
import React, { Suspense, useEffect, useState } from 'react';
import * as Radix from '@radix-ui/react-dialog';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Loading, Panel } from '../ui';
import { BottomBar } from './BottomBar';
import { SidebarContent } from './Sidebar';
import { TopBar } from './TopBar';

export const AppLayout: React.FC = () => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  if (!user) return null;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[220px_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-accent px-4 py-2 font-bold text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 h-dvh overflow-y-auto bg-surface max-lg:hidden">
        <SidebarContent />
      </aside>

      <Radix.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Radix.Portal>
          <Radix.Overlay className="fixed inset-0 z-40 bg-backdrop lg:hidden" />
          <Radix.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-50 w-59 overflow-y-auto bg-surface shadow-float focus:outline-none lg:hidden"
          >
            <Radix.Title className="sr-only">Menu</Radix.Title>
            <SidebarContent />
          </Radix.Content>
        </Radix.Portal>
      </Radix.Root>

      <div className="mx-auto w-full max-w-[1500px] min-w-0 px-3 pt-3.5 pb-24 sm:px-6 sm:pt-5.5 sm:pb-6">
        <TopBar onMenu={() => setMenuOpen(true)} />
        <main id="content" tabIndex={-1} className="outline-none">
          <Suspense
            fallback={
              <Panel>
                <Loading rows={6} />
              </Panel>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      <BottomBar role={user.role} onMore={() => setMenuOpen(true)} />
    </div>
  );
};
