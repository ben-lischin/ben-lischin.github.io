import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from "path"
import { readdirSync, copyFileSync } from "fs"


// every notes/<slug>/index.html becomes its own page at /notes/<slug>
const classSlugs = readdirSync(resolve(__dirname, "notes"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
const classPages = Object.fromEntries(
  classSlugs.map((slug) => [`notes-${slug}`, resolve(__dirname, "notes", slug, "index.html")])
);

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      // build only: GitHub Pages redirects /notes to /notes/ when it's a folder, but
      // serves notes.html at /notes with no redirect. So next to each notes/.../index.html,
      // also write a .html copy: dist/notes.html and dist/notes/<slug>.html.
      name: "notes-no-trailing-slash",
      apply: "build",
      closeBundle() {
        const dist = resolve(__dirname, "dist");
        copyFileSync(resolve(dist, "notes/index.html"), resolve(dist, "notes.html"));
        for (const slug of classSlugs) {
          copyFileSync(resolve(dist, "notes", slug, "index.html"), resolve(dist, "notes", `${slug}.html`));
        }
      },
    },
    {
      // dev only: serve /notes and /notes/<slug> without a trailing slash, like GitHub Pages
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
