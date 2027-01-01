/** Picks which child a parent is looking at. Shows nothing to choose when there is only one. */
import React from 'react';
import type { ParentChild } from '../../../services';
import { cn } from '../../../lib/utils';
import { Avatar } from '../../ui';

export const classOf = (child?: ParentChild) =>
  child?.enrollment ? `${child.enrollment.class.name} ${child.enrollment.section.name}` : 'Not in a class yet';

export const ChildSwitcher: React.FC<{ items: ParentChild[]; selected: string; onPick: (id: string) => void }> = ({
  items,
  selected,
  onPick,
}) =>
  items.length < 2 ? null : (
    <div role="group" aria-label="Choose a child" className="mb-4 flex flex-wrap gap-2.5">
      {items.map((child) => {
        const on = child.id === selected;
        return (
          <button
            key={child.id}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(child.id)}
            className={cn(
              'flex items-center gap-2.5 rounded-2xl py-2 pr-4.5 pl-2.5 text-left transition-colors duration-200',
              on ? 'bg-deep text-on-deep' : 'bg-surface hover:bg-second-soft'
            )}
          >
            <Avatar name={`${child.firstName} ${child.lastName ?? ''}`} size={36} />
            <span className="leading-tight">
              <b className="block text-sm">{child.firstName}</b>
              <span className={cn('text-xs', on ? 'text-deep-quiet' : 'text-muted')}>{classOf(child)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
