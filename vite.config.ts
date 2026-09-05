import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { fileURLToPath, URL } from "url";


// https://vitejs.dev/config/
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: './index.html',
        projet: './projet.html',
        blog: './blog.html',
        admin: './admin-blog.html',
        article: './article.html',
        chouquiz: './chouquiz.html',
        monochromes: './monochromes.html',
        dassetix: './dassetix.html',
        weezdraw: './weezdraw.html',
        macite: './macite.html',
        actual: './actual.html',
        jarvis: './jarvis.html',
        gendevis: './gen-devis.html',
        julie: './julie.html',
        thanksgod: './thanksgod.html'
      }
    },
    copyPublicDir: true
  },
  publicDir: 'public',
  plugins: [svelte()],
  resolve: {
    alias: [
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      { find: '@Components', replacement: fileURLToPath(new URL('./src/Components', import.meta.url)) },
      { find: '@routes', replacement: fileURLToPath(new URL('./src/routes', import.meta.url)) },
      { find: '@stores', replacement: fileURLToPath(new URL('./src/stores', import.meta.url)) },
      { find: '@assets', replacement: fileURLToPath(new URL('./src/assets', import.meta.url)) },
      { find: '@Services', replacement: fileURLToPath(new URL('./src/Services', import.meta.url)) },
      { find: '@hooks', replacement: fileURLToPath(new URL('./src/hooks', import.meta.url)) },
      { find: '@utils', replacement: fileURLToPath(new URL('./src/utils', import.meta.url)) },

    ],
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false
      }
    }
  },
  preview: {
    host: "0.0.0.0",
    port: 80
  }

})
