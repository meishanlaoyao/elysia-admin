<!-- 登录页伪装组件：通过 iframe 渲染原生 nginx 404 页面 -->
<!-- iframe 为独立文档，不受应用全局样式（Tailwind preflight / 字体等）影响，保证浏览器默认渲染效果 -->
<template>
  <iframe class="stealth-disguise" :srcdoc="NGINX_404_HTML" title="404 Not Found" />
</template>

<script setup lang="ts">
defineOptions({ name: 'StealthDisguise' })

/** 模仿 nginx 默认 404 页面的原始 HTML（无任何 CSS，纯浏览器默认样式） */
const NGINX_404_HTML =
  '<html><head><title>404 Not Found</title></head><body><center><h1>404 Not Found</h1></center><hr><center>nginx/1.24.0</center></body></html>'
</script>

<style scoped>
.stealth-disguise {
  display: block;
  width: 100%;
  height: 100vh;
  border: none;
}
</style>