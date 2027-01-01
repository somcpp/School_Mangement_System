/**
 * @file useParent.ts
 * @description TanStack Query hooks for the parent portal. The children list is shared (one
 * request, cached) across the parent home, attendance, fee ledger and timetable views.
 */

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { parentService } from '../services';

export const PARENT_KEYS = {
  all: ['parent'] as const,
  children: () => [...PARENT_KEYS.all, 'children'] as const,
  dashboard: (studentId: string) => [...PARENT_KEYS.all, 'dashboard', studentId] as const,
};

export const useParentChildren = (enabled = true) =>
  useQuery({
    queryKey: PARENT_KEYS.children(),
    queryFn: parentService.getChildren,
    enabled,
    staleTime: 1000 * 60 * 10,
  });

/**
 * Children list + the currently selected child. Falls back to the first child when nothing
 * (or a child that is no longer linked) is selected. The choice is kept while the browser tab is
 * open, so going from one page to the next stays with the same child.
 */
const CHILD_KEY = 'schoolhub-child';
export const useSelectedChild = (enabled = true) => {
  const childrenQuery = useParentChildren(enabled);
  const [picked, setPicked] = useState(() => sessionStorage.getItem(CHILD_KEY) ?? '');
  const setSelectedChildId = (id: string) => {
    sessionStorage.setItem(CHILD_KEY, id);
    setPicked(id);
  };
  const children = childrenQuery.data ?? [];
  const selectedChildId = children.some((c) => c.id === picked) ? picked : (children[0]?.id ?? '');
  return { childrenQuery, children, selectedChildId, setSelectedChildId };
};

export const useParentDashboard = <T>(studentId: string) =>
  useQuery({
    queryKey: PARENT_KEYS.dashboard(studentId),
    queryFn: () => parentService.getDashboard<T>(studentId),
    enabled: Boolean(studentId),
    staleTime: 1000 * 60 * 2,
  });
