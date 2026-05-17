import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** Serves /api/* routes during local dev via Vite SSR module loading. */
function apiRoutesPlugin(): Plugin {
  return {
    name: "api-routes-dev",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();

        const routeName = req.url.slice(5).split("?")[0];

        let body: unknown = {};
        if (req.method === "POST") {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
          try { body = JSON.parse(Buffer.concat(chunks).toString()); } catch { body = {}; }
        }

        let statusCode = 200;
        let responseBody: unknown = null;

        const fakeRes = {
          setHeader: (n: string, v: string) => { res.setHeader(n, v); return fakeRes; },
          status: (code: number) => { statusCode = code; return fakeRes; },
          json: (data: unknown) => { responseBody = data; return fakeRes; },
          end: (data?: string) => { res.end(data); return fakeRes; },
        };

        try {
          const modulePath = path.resolve(__dirname, `api/${routeName}.ts`);
          const mod = await server.ssrLoadModule(modulePath);
          const handler = mod.default as Function;
          if (!handler) { res.statusCode = 404; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ error: "Not found" })); return; }
          await handler({ method: req.method, body, headers: req.headers }, fakeRes);
          if (responseBody !== null) {
            res.statusCode = statusCode;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(responseBody));
          }
        } catch (err: unknown) {
          console.error(`[api] /api/${routeName} error:`, err);
          if (!res.headersSent) { res.statusCode = 500; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) })); }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), apiRoutesPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
