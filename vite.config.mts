import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "url";

// Placeholder coins exist only in preview builds (VITE_SAMPLE=1). Production builds get an empty stub.
export default defineConfig(({ mode }) => {
  const sample = loadEnv(mode, process.cwd(), "").VITE_SAMPLE === "1" || process.env.VITE_SAMPLE === "1";
  const stub = fileURLToPath(new URL("./src/lib/sample.stub.ts", import.meta.url));
  return {
    plugins: [
      react(),
      {
        name: "undo-sample-stub",
        enforce: "pre" as const,
        resolveId(id: string) {
          if (!sample && /\/lib\/sample$/.test(id)) return stub;
          return null;
        },
      },
    ],
    define: { global: "globalThis" },
    resolve: { alias: { buffer: "buffer/" } },
    build: { target: "es2020", chunkSizeWarningLimit: 1500 },
  };
});
