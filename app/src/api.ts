import { SERVER_URL } from './config';
import type { ClientMsg, ServerMsg } from './types';

const TIMEOUT_MS = 8000;

type Reply<T extends ServerMsg['t']> = Extract<ServerMsg, { t: T }>;

/**
 * One request to the game server over a short-lived connection: sends `msg`, waits for the
 * reply of type `expect`, then closes. Rejects with the server's message on an error.
 * Used for everything outside a live game (sign-up, leaderboards, the live games list).
 */
export function request<T extends ServerMsg['t']>(msg: ClientMsg, expect: T): Promise<Reply<T>> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(SERVER_URL);
    const done = (fn: () => void) => {
      clearTimeout(timer);
      socket.onclose = null;
      socket.close();
      fn();
    };
    const timer = setTimeout(() => done(() => reject(new Error("The game server isn't answering."))), TIMEOUT_MS);

    socket.onopen = () => socket.send(JSON.stringify(msg));
    socket.onmessage = (e) => {
      const reply = JSON.parse(e.data) as ServerMsg;
      if (reply.t === expect) done(() => resolve(reply as Reply<T>));
      else if (reply.t === 'error') done(() => reject(new ServerError(reply.message, reply.field)));
      else if (reply.t === 'auth-failed' && expect === 'me') done(() => reject(new AuthFailed()));
    };
    socket.onclose = () => done(() => reject(new Error("Can't reach the game server.")));
  });
}

/** An error from the server; `field` says which input it's about, when it's about one. */
export class ServerError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

/** The server doesn't recognise this phone's player (e.g. the database was reset). */
export class AuthFailed extends Error {
  constructor() {
    super('This player no longer exists.');
  }
}
