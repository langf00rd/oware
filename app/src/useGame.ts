import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { SERVER_URL } from './config';
import type { ClientMsg, Room, ServerMsg } from './types';

type Status = 'idle' | 'connecting' | 'online' | 'reconnecting';
type Session = { code: string; token: string } | { code: string; watch: true };
export type Identity = { token: string };

const MAX_RETRY_MS = 5000;

/** A friend game (or a watched game) through the game server. `identity` signs the player in. */
export function useGame(identity: Identity | null, onAuthFailed: () => void) {
  const [status, setStatus] = useState<Status>('idle');
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ws = useRef<WebSocket | null>(null);
  const session = useRef<Session | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retries = useRef(0);
  const pending = useRef<ClientMsg[]>([]); // moves made while the connection was down
  const latest = useRef({ identity, onAuthFailed });
  latest.current = { identity, onAuthFailed };

  const resumeMsg = (s: Session): ClientMsg => ('watch' in s ? { t: 'watch', code: s.code } : { t: 'resume', ...s });

  const trySend = (msg: ClientMsg) => {
    if (ws.current?.readyState !== WebSocket.OPEN) return false;
    ws.current.send(JSON.stringify(msg));
    return true;
  };

  // Never drop a move silently: if we're offline mid-game, reconnect and send it once we're back.
  const send = (msg: ClientMsg) => {
    if (trySend(msg) || !session.current) return;
    pending.current.push(msg);
    if (!ws.current) connect(resumeMsg(session.current));
  };

  const disconnect = () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    const socket = ws.current;
    ws.current = null; // mark as intentional so onclose doesn't reconnect
    socket?.close();
  };

  const handle = (msg: ServerMsg) => {
    switch (msg.t) {
      case 'welcome':
        session.current = { code: msg.code, token: msg.token };
        return;
      case 'watching':
        session.current = { code: msg.code, watch: true };
        return;
      case 'state':
        setRoom({
          code: msg.code,
          seat: msg.seat,
          game: msg.state,
          legal: msg.legal,
          opponent: msg.opponent,
          presence: msg.presence ?? ['connected', 'connected'],
          players: msg.players,
          spectators: msg.spectators,
          isPublic: msg.isPublic,
          ratings: msg.ratings,
          vsBot: false,
        });
        setError(null);
        return;
      case 'auth-failed':
        latest.current.onAuthFailed();
        return;
      case 'error':
        setError(msg.message);
        return;
      case 'gone':
        session.current = null;
        pending.current = [];
        setRoom(null);
        setError(msg.message);
        setStatus('idle');
        disconnect();
    }
  };

  const connect = useCallback((hello: ClientMsg) => {
    disconnect();
    const socket = new WebSocket(SERVER_URL);
    let opened = false;
    ws.current = socket;
    setStatus(session.current ? 'reconnecting' : 'connecting');

    socket.onopen = () => {
      opened = true;
      retries.current = 0;
      setStatus('online');
      const { identity: me } = latest.current;
      const auth: ClientMsg[] = me ? [{ t: 'auth', ...me }] : [];
      [...auth, hello, ...pending.current.splice(0)].forEach((msg) => socket.send(JSON.stringify(msg)));
    };
    socket.onmessage = (e) => handle(JSON.parse(e.data));
    socket.onclose = () => {
      if (ws.current !== socket) return; // closed on purpose
      ws.current = null;
      if (session.current) {
        // Mid-game: keep trying to get back in.
        setStatus('reconnecting');
        const delay = Math.min(1000 * 2 ** retries.current++, MAX_RETRY_MS);
        retryTimer.current = setTimeout(() => connect(resumeMsg(session.current!)), delay);
      } else {
        setStatus('idle');
        if (!opened) setError(`Can't reach the game server (${SERVER_URL}).`);
      }
    };
  }, []);

  // Phones drop sockets when backgrounded; reconnect as soon as we're back.
  // (Also rejoins after a hot reload in development, which re-runs this effect.)
  useEffect(() => {
    if (session.current && !ws.current) connect(resumeMsg(session.current));
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && session.current && !ws.current) connect(resumeMsg(session.current));
    });
    return () => {
      sub.remove();
      disconnect();
    };
  }, [connect]);

  return {
    status,
    room,
    error,
    create: (isPublic: boolean) => {
      setError(null);
      connect({ t: 'create', isPublic });
    },
    join: (code: string) => {
      setError(null);
      connect({ t: 'join', code: code.trim().toUpperCase() });
    },
    watch: (code: string) => {
      setError(null);
      connect({ t: 'watch', code: code.trim().toUpperCase() });
    },
    clearError: () => setError(null),
    move: (pit: number) => send({ t: 'move', pit }),
    rematch: () => send({ t: 'rematch' }),
    leave: () => {
      trySend({ t: 'leave' });
      session.current = null;
      disconnect();
      setRoom(null);
      setStatus('idle');
    },
  };
}
