/** Loads a parent's children, shows the switcher, and hands the chosen child to the page. */
import React from 'react';
import { useSelectedChild } from '../../../hooks';
import type { ParentChild } from '../../../services';
import { Empty, ErrorNote, Loading, Panel } from '../../ui';
import { ChildSwitcher } from './ChildSwitcher';

export const WithChild: React.FC<{ children: (child: ParentChild) => React.ReactNode }> = ({ children }) => {
  const { childrenQuery, children: items, selectedChildId, setSelectedChildId } = useSelectedChild();
  const child = items.find((c) => c.id === selectedChildId);

  if (childrenQuery.isLoading) return <Panel><Loading rows={6} label="Loading your children" /></Panel>;
  if (childrenQuery.error) return <ErrorNote error={childrenQuery.error} what="your children" onRetry={() => void childrenQuery.refetch()} />;
  if (!child) {
    return (
      <Panel>
        <Empty title="No child is linked to your account">Ask the school office to link your child, using the phone number you gave them.</Empty>
      </Panel>
    );
  }
  return (
    <>
      <ChildSwitcher items={items} selected={selectedChildId} onPick={setSelectedChildId} />
      <React.Fragment key={child.id}>{children(child)}</React.Fragment>
    </>
  );
};
