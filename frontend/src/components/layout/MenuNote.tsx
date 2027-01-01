/** The card at the foot of the menu: the one thing waiting for this person. Nothing waiting, no card. */
import React from 'react';
import type { UserRole } from '../../context/AuthContext';

export const MenuNote: React.FC<{ role: UserRole }> = () => <div className="mt-auto" />;
