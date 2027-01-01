/**
 * @file Sidebar.tsx
 * @description The side menu. Always there on a computer; a drawer on a tablet or phone.
 */
import React from 'react';
import { NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { menuFor } from '../../lib/navigation';
import { cn } from '../../lib/utils';
import { Logo } from '../ui';
import { MenuNote } from './MenuNote';

const item =
  'flex h-10 w-full items-center gap-2.5 rounded-xl px-4 text-sm font-semibold text-deep-quiet transition-colors duration-200 hover:bg-deep-raised hover:text-on-deep [&_svg]:size-4.5 [&_svg]:shrink-0';

export const SidebarContent: React.FC = () => {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="flex h-full flex-col px-4 pt-6 pb-5">
      <div className="px-3.5 pb-6">
        <Logo onDeep />
      </div>
      <nav aria-label="Main menu" className="grid gap-0.5">
        {menuFor(user.role).map(({ to, name, icon: Icon }) => (
          <NavLink key={to} to={to} className="group rounded-xl">
            {({ isActive }) => (
              <span className={cn(item, isActive && 'bg-accent text-on-accent hover:bg-accent hover:text-on-accent')}>
                <Icon aria-hidden />
                {name}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <MenuNote role={user.role} />
      <button type="button" onClick={logout} className={cn(item, 'mt-3 shrink-0')}>
        <LogOut aria-hidden />
        Sign out
      </button>
    </div>
  );
};
