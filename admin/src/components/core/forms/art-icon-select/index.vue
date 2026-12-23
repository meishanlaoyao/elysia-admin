<!-- 全局图标选择器：搜索 + 分类下拉 + 网格选择（Iconify 图标名，Remix Icon） -->
<template>
  <div class="art-icon-select">
    <ElPopover v-model:visible="popoverVisible" trigger="click" :width="440" placement="bottom-start"
      :disabled="disabled" popper-class="art-icon-select-popper">
      <template #reference>
        <div class="icon-trigger" :class="{
          'is-open': popoverVisible,
          'is-disabled': disabled,
          'has-value': !!modelValue
        }">
          <ArtSvgIcon v-if="modelValue" :icon="modelValue" class="icon-trigger__preview" />
          <span class="icon-trigger__text" :class="{ 'is-placeholder': !modelValue }">
            {{ modelValue || placeholder }}
          </span>
          <span v-if="clearable && modelValue && !disabled" class="icon-trigger__clear" title="清空"
            @click.stop="handleClear">
            <ArtSvgIcon icon="ri:close-circle-fill" />
          </span>
          <ArtSvgIcon icon="ri:arrow-down-s-line" class="icon-trigger__arrow" :class="{ 'is-open': popoverVisible }" />
        </div>
      </template>

      <div class="icon-picker">
        <!-- 一体化工具条：搜索 + 分类 -->
        <div class="icon-picker__toolbar">
          <ArtSvgIcon icon="ri:search-line" class="icon-picker__search-icon" />
          <ElInput v-model="keyword" placeholder="搜索图标名称" clearable size="small" class="icon-picker__search" />
          <span class="icon-picker__divider" />
          <ElSelect v-model="activeCategory" size="small" class="icon-picker__cat" :teleported="false"
            popper-class="art-icon-cat-popper">
            <ElOption v-for="cat in categoryOptions" :key="cat" :label="cat" :value="cat" />
          </ElSelect>
        </div>

        <!-- 图标网格（滚动分页加载） -->
        <div v-loading="loadingIcons" class="icon-picker__grid" @scroll.passive="handleGridScroll">
          <div v-for="name in visibleIconList" :key="name" class="icon-cell"
            :class="{ 'is-active': modelValue === name }" :title="name" @click="selectIcon(name)">
            <ArtSvgIcon :icon="name" />
          </div>
          <ElEmpty v-if="!loadingIcons && filteredIcons.length === 0" description="未找到匹配的图标" :image-size="56" />
          <div v-if="visibleIconList.length < filteredIcons.length" class="icon-picker__more">
            下拉加载更多（{{ visibleIconList.length }} / {{ filteredIcons.length }}）
          </div>
        </div>

        <div class="icon-picker__footer">
          <span class="icon-picker__current">
            当前：
            <template v-if="modelValue">
              <ArtSvgIcon :icon="modelValue" />
              <em>{{ modelValue }}</em>
            </template>
            <template v-else>未选择</template>
          </span>
          <span class="icon-picker__count">共 {{ filteredIcons.length }} 个</span>
        </div>
      </div>
    </ElPopover>
  </div>
</template>

<script setup lang="ts">
import ArtSvgIcon from '@/components/core/base/art-svg-icon/index.vue'
import { ICON_CATEGORIES, type IconCategory } from './icon-data'

defineOptions({ name: 'ArtIconSelect' })

interface Props {
  /** 选中的图标名（Iconify 格式，如 ri:home-5-line） */
  modelValue?: string
  placeholder?: string
  clearable?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '请选择图标',
  clearable: true,
  disabled: false
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
}>()

const popoverVisible = ref(false)
const keyword = ref('')
const activeCategory = ref('全部')
const remoteCategories = ref<IconCategory[] | null>(null)
const loadingIcons = ref(false)

/** 每次渲染的图标数量（滚动到底部追加） */
const PAGE_SIZE = 80
const visibleCount = ref(PAGE_SIZE)

/** 当前生效的图标库：远程完整库优先，失败回退内置列表 */
const categories = computed<IconCategory[]>(() => remoteCategories.value ?? ICON_CATEGORIES)

const categoryOptions = computed(() => ['全部', ...categories.value.map((c) => c.label)])

/** 按当前分类 + 关键词过滤图标列表 */
const filteredIcons = computed(() => {
  let list =
    activeCategory.value === '全部'
      ? categories.value.flatMap((c) => c.icons)
      : (categories.value.find((c) => c.label === activeCategory.value)?.icons ?? [])
  const kw = keyword.value.trim().toLowerCase()
  if (kw) {
    list = list.filter((name) => name.toLowerCase().includes(kw))
  }
  return list
})

/** 当前实际渲染的图标（分页切片） */
const visibleIconList = computed(() => filteredIcons.value.slice(0, visibleCount.value))

watch([keyword, activeCategory], () => {
  visibleCount.value = PAGE_SIZE
})

/** 网格滚动到底部时追加下一页 */
function handleGridScroll(e: Event) {
  const el = e.target as HTMLElement
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 60) {
    if (visibleCount.value < filteredIcons.value.length) {
      visibleCount.value += PAGE_SIZE
    }
  }
}

/** Iconify Remix Icon 分类名 → 中文（键名以 api.iconify.design 实际返回为准） */
const CATEGORY_ZH: Record<string, string> = {
  'System': '系统',
  'System & Web': '系统',
  'User & Faces': '用户',
  'Media': '媒体',
  'Communication': '通信',
  'Document': '文档',
  'Editor': '编辑',
  'Design': '设计',
  'Development': '开发',
  'Device': '设备',
  'Business': '商务',
  'Finance': '财务',
  'Buildings': '建筑',
  'Map': '地图',
  'Weather': '天气',
  'Arrows': '箭头',
  'Others': '其它',
  'Logos': '品牌',
  'Food': '餐饮',
  'Game & Sports': '游戏运动',
  'Health & Medical': '医疗健康'
}

let remoteLoaded = false

/**
 * 首次打开时从 Iconify API 拉取完整 Remix Icon 线性图标库
 * 1. 请求 collection 数据，仅保留 -line 线性风格图标
 * 2. 分类名映射为中文，未归类图标归入「未分类」
 * 3. 网络失败时静默回退到内置图标列表
 */
async function loadRemoteIcons() {
  if (remoteLoaded) return
  remoteLoaded = true
  loadingIcons.value = true
  try {
    const res = await fetch('https://api.iconify.design/collection?prefix=ri')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const cats: IconCategory[] = []
    for (const [name, icons] of Object.entries(data.categories ?? {}) as [string, string[]][]) {
      const lineIcons = icons.filter((n) => n.endsWith('-line')).map((n) => `ri:${n}`)
      if (lineIcons.length > 0) cats.push({ label: CATEGORY_ZH[name] ?? name, icons: lineIcons })
    }
    const uncategorized = ((data.uncategorized ?? []) as string[])
      .filter((n) => n.endsWith('-line'))
      .map((n) => `ri:${n}`)
    if (uncategorized.length > 0) cats.push({ label: '未分类', icons: uncategorized })
    if (cats.length > 0) {
      remoteCategories.value = cats
      activeCategory.value = '全部'
    }
  } catch {
    /* 网络失败时保留内置图标库 */
  } finally {
    loadingIcons.value = false
  }
}

watch(popoverVisible, (v) => {
  if (v) loadRemoteIcons()
})

function selectIcon(name: string) {
  emit('update:modelValue', name)
  emit('change', name)
  popoverVisible.value = false
}

function handleClear() {
  emit('update:modelValue', '')
  emit('change', '')
}
</script>

<style scoped lang="scss">
.art-icon-select {
  width: 100%;
}

/* ===== 触发器（模拟 ElInput 外观） ===== */
.icon-trigger {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 32px;
  padding: 0 28px 0 10px;
  cursor: pointer;
  user-select: none;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  box-sizing: border-box;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    border-color: var(--el-border-color-hover);
  }

  &.is-open {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 1px var(--el-color-primary) inset;
  }

  &.is-disabled {
    cursor: not-allowed;
    background: var(--el-disabled-bg-color);
    border-color: var(--el-disabled-border-color);

    .icon-trigger__text {
      color: var(--el-disabled-text-color);
    }
  }
}

.icon-trigger__preview {
  flex-shrink: 0;
  font-size: 16px;
  color: var(--el-text-color-primary);
}

.icon-trigger__text {
  flex: 1;
  overflow: hidden;
  font-size: 13px;
  color: var(--el-text-color-primary);
  text-overflow: ellipsis;
  white-space: nowrap;

  &.is-placeholder {
    color: var(--el-text-color-placeholder);
  }
}

.icon-trigger__clear {
  position: absolute;
  right: 26px;
  display: none;
  font-size: 14px;
  color: var(--el-text-color-placeholder);

  &:hover {
    color: var(--el-text-color-secondary);
  }
}

.icon-trigger:hover .icon-trigger__clear {
  display: inline-flex;
}

.icon-trigger__arrow {
  position: absolute;
  right: 8px;
  font-size: 16px;
  color: var(--el-text-color-placeholder);
  transition: transform 0.25s ease;

  &.is-open {
    transform: rotate(180deg);
  }
}

/* ===== 弹层内容 ===== */
.icon-picker__toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px 4px 12px;
  background: var(--el-fill-color-light);
  border-radius: 10px;
  transition: box-shadow 0.2s ease;

  &:focus-within {
    box-shadow: 0 0 0 1px var(--el-color-primary) inset;
  }
}

.icon-picker__search-icon {
  flex-shrink: 0;
  font-size: 15px;
  color: var(--el-text-color-placeholder);
}

.icon-picker__search {
  flex: 1;

  :deep(.el-input__wrapper) {
    padding: 0;
    background: transparent;
    box-shadow: none !important;
  }

  :deep(.el-input__inner) {
    font-size: 13px;
  }
}

.icon-picker__divider {
  flex-shrink: 0;
  width: 1px;
  height: 16px;
  background: var(--el-border-color);
}

.icon-picker__cat {
  flex-shrink: 0;
  width: 92px;

  :deep(.el-select__wrapper) {
    min-height: 24px;
    background: transparent;
    box-shadow: none !important;
  }
}

.icon-picker__grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 4px;
  align-content: start;
  max-height: 288px;
  margin-top: 10px;
  overflow-y: auto;
  padding-right: 2px;
}

.icon-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  font-size: 19px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 9px;
  transition: all 0.18s ease;

  &:hover {
    color: var(--el-color-primary);
    background: var(--el-fill-color);
    transform: translateY(-1px);
  }

  &.is-active {
    color: var(--el-color-primary);
    background: color-mix(in srgb, var(--el-color-primary) 10%, transparent);
    border-color: var(--el-color-primary);
  }
}

.icon-picker__more {
  grid-column: 1 / -1;
  padding: 8px 0 2px;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  text-align: center;
}

.icon-picker__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.icon-picker__current {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  em {
    font-style: normal;
    font-family: var(--el-font-family-mono, monospace);
    color: var(--el-text-color-regular);
  }
}

.icon-picker__count {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  font-variant-numeric: tabular-nums;
}
</style>

<style lang="scss">
/* Popover 主体（teleport 到 body，需全局样式） */
.art-icon-select-popper.el-popper {
  padding: 12px;
}

/* 分类下拉弹层：覆盖全局 margin-top:-6px 导致的首项贴边问题 */
.art-icon-cat-popper.el-select__popper {
  margin-top: 6px !important;

  .el-select-dropdown__list {
    padding: 6px !important;
  }
}
</style>
