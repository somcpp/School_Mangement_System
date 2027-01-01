/**
 * @file TopBar.tsx
 * @description Page title, search, colours, notifications and the signed-in person.
 */
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CircleUser, LogOut, Menu, Search as SearchIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { pageFor, ROLE_NAMES } from '../../lib/navigation';
import { uploadService } from '../../services/upload.service';
import { NotificationDropdown } from '../notifications/NotificationDropdown';
import { Avatar } from '../ui';
import { Popover, squareButton } from './Popover';
import { Search } from './Search';
import { ColourChoices, DarkButton, ThemePicker } from './ThemePicker';

const row = 'flex h-10 w-full items-center gap-2.5 rounded-lg px-3 font-semibold hover:bg-surface-raised [&_svg]:size-4.5';

export const TopBar: React.FC<{ onMenu: () => void }> = ({ onMenu }) => {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [searching, setSearching] = useState(false);
  const title = user ? pageFor(user.role, pathname)?.name : undefined;

  useEffect(() => {
    document.title = title ? `${title} | SchoolHub` : 'SchoolHub';
  }, [title]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!user) return null;
  return (
    <header className="relative z-20 mb-5 flex items-center gap-2 sm:gap-2.5">
      <button type="button" aria-label="Open menu" onClick={onMenu} className={`${squareButton} max-sm:hidden lg:hidden`}>
        <Menu className="size-4.5" aria-hidden />
      </button>
      <div className="mr-auto min-w-0">
        <h1 className="truncate text-2xl font-bold tracking-[-0.02em]">{title}</h1>
        <p className="truncate text-xs text-muted">{user.school?.name ?? 'All schools on SchoolHub'}</p>
      </div>

      <button
        type="button"
        onClick={() => setSearching(true)}
        className="hidden h-10 w-60 items-center gap-2.5 rounded-[10px] bg-surface px-3.5 text-sm text-muted md:flex"
      >
        <SearchIcon className="size-4.5" aria-hidden />
        Search
        <kbd className="ml-auto font-sans text-xs">Ctrl K</kbd>
      </button>
      <button type="button" aria-label="Search" onClick={() => setSearching(true)} className={`${squareButton} md:hidden`}>
        <SearchIcon className="size-4.5" aria-hidden />
      </button>

      <DarkButton />
      <div className="max-sm:hidden">
        <ThemePicker />
      </div>
      <NotificationDropdown />

      <Popover
        label="Your account"
        buttonClass="flex items-center gap-2.5 rounded-full text-left xl:pr-2"
        button={
          <>
            <Avatar name={user.name} src={uploadService.getFileUrl(user.avatarUrl)} size={40} />
            <span className="hidden min-w-0 xl:block">
              <b className="block max-w-40 truncate text-sm leading-tight">{user.name}</b>
              <span className="text-xs text-muted">{ROLE_NAMES[user.role]}</span>
            </span>
          </>
        }
        className="p-2 sm:w-60"
      >
        {() => (
          <>
            <p className="px-3 pt-1.5 pb-2">
              <b className="block truncate">{user.name}</b>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </p>
            <Link to="/profile" className={row}>
              <CircleUser aria-hidden /> Profile
            </Link>
            <div className="border-y border-border px-1.5 py-2.5 sm:hidden">
              <ColourChoices />
            </div>
            <button type="button" onClick={logout} className={row}>
              <LogOut aria-hidden /> Sign out
            </button>
          </>
        )}
      </Popover>

      <Search open={searching} onClose={() => setSearching(false)} />
    </header>
  );
};
