import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from "path"
import { readdirSync } from "fs"


// every notes/<slug>/index.html becomes its own page at /notes/<slug>
const classPages = Object.fromEntries(
  readdirSync(resolve(__dirname, "notes"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => [`notes-${d.name}`, resolve(__dirname, "notes", d.name, "index.html")])
);

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      // dev only: serve /notes and /notes/<slug> without a trailing slash
      name: "notes-dir-index",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && /^\/notes(\/[\w-]+)*\/?$/.test(req.url)) {
            req.url = req.url.replace(/\/?$/, "/index.html");
          }
          next();
        });
      },
    },
  ],
  base: "",
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        notes: resolve(__dirname, "notes/index.html"),
        ...classPages,
      },
    },
  },
  define: {
    __BUILD_DATE__: JSON.stringify(
      new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })
    ),
  },
})
