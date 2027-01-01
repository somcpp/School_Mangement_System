/**
 * @file HomeworkPage.tsx
 * @description /homework. Teachers set and mark it, students hand it in, parents follow it.
 * ?open=<id> opens one piece, ?new=1 the form to set homework, ?note=1 the form to share a note.
 */
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useSelectedChild } from '../hooks';
import { FamilyHomework, TeacherHomework, useHomeworkParams } from '../components/features/homework';
import { Empty, ErrorNote, Loading, PageHeader, Panel, Tabs } from '../components/ui';

const ParentHomework: React.FC = () => {
  const params = useHomeworkParams();
  const { childrenQuery, children, selectedChildId, setSelectedChildId } = useSelectedChild();
  const child = children.find((c) => c.id === selectedChildId);

  if (childrenQuery.isLoading) return <Panel><Loading rows={8} /></Panel>;
  if (childrenQuery.isError) return <ErrorNote error={childrenQuery.error} what="your children" onRetry={() => void childrenQuery.refetch()} />;
  if (!child) return <Panel><Empty title="No child is linked to your account">Ask the school office to link your child.</Empty></Panel>;
  return (
    <>
      {children.length > 1 && (
        <Tabs label="Child" value={selectedChildId} onChange={setSelectedChildId} className="mb-3 bg-surface" options={children.map((c) => ({ value: c.id, label: c.firstName }))} />
      )}
      <PageHeader>What {child.firstName} has to do, and how it went.</PageHeader>
      <FamilyHomework key={child.id} params={params} studentId={child.id} childName={child.firstName} />
    </>
  );
};

export const HomeworkPage: React.FC = () => {
  const { user } = useAuth();
  const params = useHomeworkParams();
  if (user?.role === 'PARENT') return <ParentHomework />;
  return user?.role === 'STUDENT' ? <FamilyHomework params={params} /> : <TeacherHomework params={params} />;
};

export default HomeworkPage;
