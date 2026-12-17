import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'

// Serves the API handlers in src/api during `npm run dev` and `vite preview`, so the "Request CV" form and
// the AI chat work locally with the settings from .env.local.
const API_ROUTES = ['request-cv', 'chat']
function localApi(env) {
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, env)
      for (const name of API_ROUTES) {
        server.middlewares.use(`/api/${name}`, async (req, res) => {
          const { default: handler } = await server.ssrLoadModule(`/src/api/${name}.js`)
          return handler(req, res)
        })
      }
    },
    configurePreviewServer(server) {
      Object.assign(process.env, env)
      for (const name of API_ROUTES) {
        server.middlewares.use(`/api/${name}`, async (req, res) => {
          const { default: handler } = await import(pathToFileURL(resolve(`src/api/${name}.js`)).href)
          return handler(req, res)
        })
      }
    },
  }
}

// CesiumJS (the Interstellar theme's close-up Earth) loads its workers and data files at run time from /cesium/
function cesiumFiles() {
  const from = resolve('node_modules/@cesium/engine/Build')
  return {
    name: 'cesium-files',
    configureServer(server) {
      server.middlewares.use('/cesium', (req, res, next) => {
        const file = join(from, normalize(decodeURIComponent(req.url.split('?')[0])))
        if (!file.startsWith(from) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next()
        res.setHeader('Content-Type', { '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' }[extname(file)] || 'application/octet-stream')
        fs.createReadStream(file).pipe(res)
      })
    },
    writeBundle({ dir }) {
      for (const d of ['Workers', 'ThirdParty', 'Assets/IAU2006_XYS', 'Assets/approximateTerrainHeights.json']) {
        fs.cpSync(join(from, d), join(dir, 'cesium', d), { recursive: true, filter: (f) => !f.endsWith('.map') })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [
      // <lg-*> tags are the liquid-glass web components (src/vendor/liquidglass), not Vue components
      vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('lg-') } } }),
      localApi(env),
      cesiumFiles(),
    ],
  }
})
