import type { Server } from 'node:http';
export declare function fakeLlm(options?: { status?: number; reply?: string; counted?: boolean; message?: string }): {
  server: Server;
  seen: { url: string; auth: string | undefined; body: Record<string, unknown> }[];
  listen(port?: number): Promise<string>;
};
