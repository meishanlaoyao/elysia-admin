<template>
  <iframe ref="iframeRef" class="stealth-disguise" :srcdoc="NGINX_404_HTML" title="404 Not Found" @load="handleLoad" />
</template>

<script setup lang="ts">
defineOptions({ name: 'StealthDisguise' })

const iframeRef = ref<HTMLIFrameElement>()

/** 模仿 nginx 默认 404 页面的原始 HTML */
const NGINX_404_HTML = '<html><head><title>404 Not Found</title></head><body><center><h1>404 Not Found</h1></center><hr><center>nginx/1.24.0</center></body></html>'

const handleLoad = () => {
  iframeRef.value?.contentDocument?.addEventListener('keydown', (e) => {
    window.dispatchEvent(new KeyboardEvent('keydown', e))
  })
}
</script>

<style scoped>
.stealth-disguise {
  display: block;
  width: 100%;
  height: 100vh;
  border: none;
}
</style>