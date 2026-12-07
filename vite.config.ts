import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

const resolve = (p: string) => fileURLToPath(new URL(p, import.meta.url)).replace(/\\/g, '/')

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return {
    // 相对 base：产物用 ./assets/... 引用，可部署到任意子目录（如 https://h5.xfyyhly.com/staff/）
    // 配合 HashRouter 使用：子路由走 #/xxx，无需服务器为前端路由做 index.html 回退
    base: './',
    plugins: [react()],
    resolve: {
      alias: {
        '@': resolve('src'),
      },
    },
    css: {
      preprocessorOptions: {
        less: {
          javascriptEnabled: true,
          // 为项目内所有 less 文件自动注入设计变量与混入（reference 模式，不产生多余 CSS）
          additionalData: (source: string, filename: string) => {
            if (filename.includes('node_modules')) return source
            if (filename.endsWith('variables.less') || filename.endsWith('mixins.less')) {
              return source
            }
            return `@import (reference) "${resolve('src/styles/variables.less')}";\n@import (reference) "${resolve('src/styles/mixins.less')}";\n${source}`
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      open: false,
      proxy: {
        // 开发环境代理：/api -> 后端服务
        [env.VITE_API_BASE_URL || '/api']: {
          target: 'http://121.40.29.162:9090',
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          // Vite 8（Rolldown）不支持对象形式的 manualChunks，改用函数形式
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return
            if (/node_modules[\\/](react|react-dom|react-router-dom)[\\/]/.test(id)) return 'react'
            if (/node_modules[\\/](antd|@ant-design)[\\/]/.test(id)) return 'antd'
          },
        },
      },
    },
  }
})
