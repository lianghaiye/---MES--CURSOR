const { defineConfig } = require('@vue/cli-service')

const isProd = process.env.NODE_ENV === 'production'
// GitHub Pages 默认子路径；阿里云根路径部署：VUE_APP_PUBLIC_PATH=/ npm run build
const publicPath = process.env.VUE_APP_PUBLIC_PATH || (isProd ? '/---MES--CURSOR/' : '/')

module.exports = defineConfig({
  transpileDependencies: true,
  publicPath,
  // 开发启动不跑全量 ESLint，避免 Windows CRLF 触发 prettier 刷屏拖慢 serve
  lintOnSave: false,
  devServer: {
    port: 8080,
    open: true,
    client: {
      overlay: {
        errors: true,
        warnings: false,
        runtimeErrors: (error) => !/ResizeObserver loop/.test(error?.message || ''),
      },
    },
    // 泵小智本地代理（agent-proxy），PAT 不进前端
    proxy: {
      '/agent-api': {
        target: 'http://127.0.0.1:3100',
        changeOrigin: true,
        pathRewrite: { '^/agent-api': '' },
      },
    },
  },
  css: {
    loaderOptions: {
      less: {
        lessOptions: {
          javascriptEnabled: true,
        },
      },
    },
  },
})
