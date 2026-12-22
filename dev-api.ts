import { Readable } from 'node:stream';
import { loadEnv, type Plugin } from 'vite';

type Handler = (request: Request) => Promise<Response>;

/** Runs the functions in `/api` during `npm run dev`, so Vercel is not needed on your computer. */
export const devApi = (): Plugin => ({
  name: 'dev-api',
  apply: 'serve',
  configureServer(server) {
    // Server settings stay in this process. Vite only gives VITE_ values to the browser.
    const env = loadEnv(server.config.mode, server.config.envDir || process.cwd(), '');
    for (const [key, value] of Object.entries(env)) process.env[key] ??= value;

    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (!/^\/api\/[a-z]+\/[a-z-]+$/.test(url.pathname)) return next();
      try {
        const module = (await server.ssrLoadModule(`${url.pathname}.ts`)) as Record<string, Handler>;
        const handler = module[req.method ?? 'GET'];
        if (!handler) {
          res.statusCode = 405;
          res.end();
          return;
        }
        const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
        const response = await handler(
          new Request(url, {
            method: req.method,
            headers: Object.entries(req.headers).flatMap(([k, v]): [string, string][] => (v ? [[k, String(v)]] : [])),
            ...(hasBody && { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' }),
          } as RequestInit),
        );
        res.statusCode = response.status;
        response.headers.forEach((value, key) => res.setHeader(key, value));
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch (e) {
        next(e);
      }
    });
  },
});
