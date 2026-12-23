<!-- 代码生成向导：步骤「生成模式」 -->
<template>
  <div class="codegen-body codegen-body--center">
    <div class="mode-cards">
      <div v-for="item in MODE_OPTIONS" :key="item.value" class="mode-card"
        :class="{ 'is-active': form.mode === item.value }" @click="form.mode = item.value">
        <div class="mode-card__icon">
          <ArtSvgIcon :icon="item.icon" />
        </div>
        <div class="mode-card__title">{{ item.title }}</div>
        <div class="mode-card__desc">{{ item.desc }}</div>
        <ul class="mode-card__list">
          <li v-for="line in item.outputs" :key="line">{{ line }}</li>
        </ul>
        <div class="mode-card__check">
          <ArtSvgIcon icon="ri:check-line" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
import { MODE_OPTIONS, type CodegenWizardForm } from './codegen-shared'

defineProps<{ form: CodegenWizardForm }>()
</script>

<style scoped>
.codegen-body--center {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 420px;
}

.mode-cards {
  display: flex;
  gap: 24px;
  width: 100%;
  max-width: 860px;
}

.mode-card {
  position: relative;
  flex: 1;
  padding: 26px 24px;
  text-align: left;
  cursor: pointer;
  background: var(--el-bg-color);
  border: 1.5px solid var(--el-border-color-lighter);
  border-radius: 14px;
  transition: all 0.25s ease;
}

.mode-card:hover {
  border-color: var(--el-color-primary-light-5);
  box-shadow: var(--el-box-shadow-light);
  transform: translateY(-2px);
}

.mode-card.is-active {
  background: color-mix(in srgb, var(--el-color-primary) 4%, var(--el-bg-color));
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--el-color-primary) 12%, transparent);
}

.mode-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 14px;
  font-size: 26px;
  color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-color-primary) 10%, transparent);
  border-radius: 12px;
  transition: all 0.25s ease;
}

.mode-card.is-active .mode-card__icon {
  color: #fff;
  background: var(--el-color-primary);
}

.mode-card__title {
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.mode-card__desc {
  margin-top: 6px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.mode-card__list {
  margin: 14px 0 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 2;
  color: var(--el-text-color-regular);
}

.mode-card__check {
  position: absolute;
  top: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  font-size: 12px;
  color: #fff;
  background: var(--el-color-primary);
  border-radius: 50%;
  opacity: 0;
  transform: scale(0.5);
  transition: all 0.25s ease;
}

.mode-card.is-active .mode-card__check {
  opacity: 1;
  transform: scale(1);
}
</style>