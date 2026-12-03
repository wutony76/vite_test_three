import { defineConfig } from 'vite'

/**
 * 介紹站（react_happyfat_introduce）的 dev server 位址。它設定了 base: '/happyfat/'，
 * 所有網址（含 /happyfat/@vite/client、/happyfat/src/...）都在這個前綴底下，不會跟本站撞路徑。
 * 換 port 時用環境變數覆寫：HAPPYFAT_DEV_ORIGIN=http://localhost:5190 npm run dev
 */
const HAPPYFAT_DEV_ORIGIN = process.env.HAPPYFAT_DEV_ORIGIN || 'http://localhost:5191'

export default defineConfig({
  server: {
    proxy: {
      /**
       * 同來源代理：瀏覽器看到的 /happyfat/about 其實由介紹站回應。
       * 為什麼要同來源：editorial／cyber 燒光後要「切換」到 about 頁——
       * 不同來源只能整頁跳轉（重新載入 → 先閃一幀白、再一幀底色）；
       * 同來源就能用 pushState 只換網址，畫面上本來就在顯示的 iframe 直接接手，完全不閃。
       * ws: true 讓介紹站的熱更新（WebSocket）也能通過代理。
       */
      '/happyfat': { target: HAPPYFAT_DEV_ORIGIN, ws: true },
    },
  },
  build: {
    rolldownOptions: {
      // 多頁面：build 時每個 HTML 都要列出來，否則只會打包 index.html
      // （dev 模式不需要，直接開 /cinema.html 就能用）
      input: {
        main: 'index.html',
        cinema: 'cinema.html',
        product: 'product.html',
        diorama: 'diorama.html',
        house: 'house.html',
        web: 'web.html',
        lights: 'lights.html',
        market: 'market.html',
        drive: 'drive.html',
        world: 'world.html',
        denpa: 'denpa.html',
        photo: 'photo.html',
        editorial: 'editorial.html',
        cyber: 'cyber.html',
      },
    },
  },
})
