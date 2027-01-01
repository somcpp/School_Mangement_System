/** The phone menu: the four most used pages, and More for the rest. */
import React from 'react';
import { NavLink } from 'react-router-dom';
import { Ellipsis } from 'lucide-react';
import type { UserRole } from '../../context/AuthContext';
import { menuFor } from '../../lib/navigation';

const tab =
  'flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1.5 text-xs font-semibold text-deep-quiet [&_svg]:box-content [&_svg]:size-4.5 [&_svg]:rounded-full [&_svg]:px-3.5 [&_svg]:py-1 [&_svg]:transition-colors';

export const BottomBar: React.FC<{ role: UserRole; onMore: () => void }> = ({ role, onMore }) => {
  const menu = menuFor(role);
  return (
    <nav
      aria-label="Phone menu"
      className="fixed inset-x-0 bottom-0 z-30 flex bg-deep px-1 pb-[env(safe-area-inset-bottom)] shadow-float sm:hidden"
    >
      {menu.slice(0, 4).map(({ to, name, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={`${tab} aria-[current=page]:text-on-deep aria-[current=page]:[&_svg]:bg-accent aria-[current=page]:[&_svg]:text-on-accent`}
        >
          <Icon aria-hidden />
          <span className="max-w-full truncate">{name}</span>
        </NavLink>
      ))}
      {menu.length > 4 && (
        <button type="button" onClick={onMore} className={tab}>
          <Ellipsis aria-hidden />
          More
        </button>
      )}
    </nav>
  );
};
