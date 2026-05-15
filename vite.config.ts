import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Vite plugin that serves /api/* routes during local development
 * by loading the TypeScript handlers via Vite's SSR module system.
 */
function apiRoutesPlugin(): Plugin {
  return {
    name: "api-routes-dev",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) {
          return next();
        }

        const routeName = req.url.slice(5).split("?")[0]; // e.g. "fetch-reviews"

        // Read request body for POST
        let body: unknown = {};
        if (req.method === "POST") {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
          try {
            body = JSON.parse(Buffer.concat(chunks).toString());
          } catch {
            body = {};
          }
        }

        // Build Express-like req/res adapters
        const fakeReq = {
          method: req.method,
          body,
          headers: req.headers,
        };

        let statusCode = 200;
        let responseBody: unknown = null;

        const fakeRes = {
          setHeader: (name: string, value: string) => {
            res.setHeader(name, value);
            return fakeRes;
          },
          status: (code: number) => {
            statusCode = code;
            return fakeRes;
          },
          json: (data: unknown) => {
            responseBody = data;
            return fakeRes;
          },
          end: (data?: string) => {
            res.end(data);
            return fakeRes;
          },
        };

        try {
          const modulePath = path.resolve(__dirname, `api/${routeName}.ts`);
          const handlerModule = await server.ssrLoadModule(modulePath);
          const handler = handlerModule.default as Function | undefined;

          if (!handler) {
            res.statusCode = 404;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: `Route /api/${routeName} not found` }));
            return;
          }

          await handler(fakeReq, fakeRes);

          // If handler used .json(), send the stored response
          if (responseBody !== null) {
            res.statusCode = statusCode;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(responseBody));
          }
        } catch (err: unknown) {
          console.error(`[api-routes] Error in /api/${routeName}:`, err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
          }
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), apiRoutesPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
