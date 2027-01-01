/**
 * @file SocketContext.tsx
 * @description The live connection to the server, open only while someone is signed in.
 * Messages use it from step 9 of the plan.
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { session } from '../lib/session';

interface SocketContextType {
  isConnected: boolean;
  onlineUserIds: string[];
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id;
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);

  useEffect(() => {
    if (!userId) return;

    const socket = io(SOCKET_URL, {
      // Read again on every attempt, so a renewed token is used
      auth: (send) => send({ token: session.token ?? undefined }),
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });
    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));
    socket.on('online_users', setOnlineUserIds);
    socket.on('user_status_change', (change: { userId: string; status: 'Online' | 'Offline' }) => {
      setOnlineUserIds((ids) => {
        const others = ids.filter((id) => id !== change.userId);
        return change.status === 'Online' ? [...others, change.userId] : others;
      });
    });

    return () => {
      socket.disconnect();
      setIsConnected(false);
      setOnlineUserIds([]);
    };
  }, [userId]);

  const value = useMemo(() => ({ isConnected, onlineUserIds }), [isConnected, onlineUserIds]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};

export const useSocket = (): SocketContextType => {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used within a SocketProvider');
  return context;
};
