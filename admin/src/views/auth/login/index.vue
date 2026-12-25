<!-- 登录页面 -->
<template>
  <!-- 伪装模式：不暴露登录界面文案与风格，显示伪装 404 页面 -->
  <StealthDisguise v-if="isStealthMode && !loginVisible" />
  <div v-else class="flex w-full h-screen">
    <LoginLeftView />
    <div class="relative flex-1">
      <AuthTopBar />
      <div class="auth-right-wrap">
        <div class="form">
          <h3 class="title">{{ $t('login.title') }}</h3>
          <p class="sub-title">{{ $t('login.subTitle') }}</p>
          <ElForm ref="formRef" :model="formData" :rules="rules" :key="formKey" @keyup.enter="handleSubmit"
            style="margin-top: 25px">
            <ElFormItem prop="account">
              <!-- <ElSelect v-model="formData.account" @change="setupAccount">
                <ElOption v-for="account in accounts" :key="account.key" :label="account.label" :value="account.key">
                  <span>{{ account.label }}</span>
                </ElOption>
              </ElSelect> -->
            </ElFormItem>
            <ElFormItem prop="username">
              <ElInput class="custom-height" :placeholder="$t('login.placeholder.username')"
                v-model.trim="formData.username" />
            </ElFormItem>
            <ElFormItem prop="password">
              <ElInput class="custom-height" :placeholder="$t('login.placeholder.password')"
                v-model.trim="formData.password" type="password" autocomplete="off" show-password />
            </ElFormItem>
            <!-- 推拽验证 -->
            <div class="relative pb-5 mt-6">
              <div class="relative z-[2] overflow-hidden select-none rounded-lg border border-transparent tad-300"
                :class="{ '!border-[#FF4E4F]': !isPassing && isClickPass }">
                <ArtDragVerify ref="dragVerify" v-model:value="isPassing" :text="$t('login.sliderText')"
                  textColor="var(--art-gray-700)" :successText="$t('login.sliderSuccessText')"
                  progressBarBg="var(--main-color)" :background="isDark ? '#26272F' : '#F1F1F4'"
                  handlerBg="var(--default-box-color)" />
              </div>
              <p class="absolute top-0 z-[1] px-px mt-2 text-xs text-[#f56c6c] tad-300"
                :class="{ 'translate-y-10': !isPassing && isClickPass }">
                {{ $t('login.placeholder.slider') }}
              </p>
            </div>
            <div class="flex-cb mt-2 text-sm">
              <ElCheckbox v-model="formData.rememberPassword">{{
                $t('login.rememberPwd')
              }}</ElCheckbox>
              <RouterLink class="text-theme" :to="{ name: 'ForgetPassword' }">{{
                $t('login.forgetPwd')
              }}</RouterLink>
            </div>
            <div style="margin-top: 30px">
              <ElButton class="w-full custom-height" type="primary" @click="handleSubmit" :loading="loading" v-ripple>
                {{ $t('login.btnText') }}
              </ElButton>
            </div>
            <div class="mt-5 text-sm text-gray-600">
              <span>{{ $t('login.noAccount') }}</span>
              <RouterLink class="text-theme" :to="{ name: 'Register' }">{{
                $t('login.register')
              }}</RouterLink>
            </div>
          </ElForm>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AppConfig from '@/config'
import { useUserStore } from '@/store/modules/user'
import { useI18n } from 'vue-i18n'
import { HttpError } from '@/utils/http/error'
import { fetchLogin } from '@/api/auth'
import { ElNotification, type FormInstance, type FormRules } from 'element-plus'
import { useSettingStore } from '@/store/modules/setting'
import StealthDisguise from './stealth-disguise.vue'

defineOptions({ name: 'Login' })

const settingStore = useSettingStore()
const { isDark } = storeToRefs(settingStore)
const { t, locale } = useI18n()
const formKey = ref(0)

// 监听语言切换，重置表单
watch(locale, () => {
  formKey.value++
})

type AccountKey = 'super' | 'admin' | 'user'

export interface Account {
  key: AccountKey
  label: string
  userName: string
  password: string
  roles: string[]
}

const accounts = computed<Account[]>(() => [
  {
    key: 'super',
    label: t('login.roles.super'),
    userName: 'Super',
    password: '123456',
    roles: ['R_SUPER']
  },
  {
    key: 'admin',
    label: t('login.roles.admin'),
    userName: 'admin',
    password: '123456',
    roles: ['R_ADMIN']
  },
  {
    key: 'user',
    label: t('login.roles.user'),
    userName: 'User',
    password: '123456',
    roles: ['R_USER']
  }
])

const dragVerify = ref()
const userStore = useUserStore()
const router = useRouter()
const route = useRoute()
const isPassing = ref(false)
const isClickPass = ref(false)
const systemName = AppConfig.systemInfo.name
const formRef = ref<FormInstance>()

const formData = reactive({
  account: '',
  username: '',
  password: '',
  rememberPassword: true
})

const rules = computed<FormRules>(() => ({
  username: [{ required: true, message: t('login.placeholder.username'), trigger: 'blur' }],
  password: [{ required: true, message: t('login.placeholder.password'), trigger: 'blur' }]
}))

const loading = ref(false)

// 伪装模式：开启后登录页显示伪装界面，按 Ctrl+Shift+L 唤起/隐藏登录控件
const isStealthMode = import.meta.env.VITE_LOGIN_STEALTH_MODE === 'true'
const loginVisible = ref(!isStealthMode)
const STEALTH_TITLE = '404 Not Found'
const FAVICON_BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
let originalFaviconHref = ''

/** 设置标签页图标（index.html 中 rel="shortcut icon" 的 link） */
const setFavicon = (href: string) => {
  const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
  if (!link) return
  // 移除 type 属性，避免声明的 MIME 与 data URI 实际类型不一致导致浏览器拒绝加载
  link.removeAttribute('type')
  link.href = href
}

/** 唤起/隐藏登录控件，并同步伪装浏览器标签页标题与图标 */
const toggleLoginVisible = () => {
  loginVisible.value = !loginVisible.value
  document.title = loginVisible.value
    ? `${t('menus.login.title')} - ${systemName}`
    : STEALTH_TITLE
  setFavicon(loginVisible.value ? originalFaviconHref : FAVICON_BLANK)
}

/** 伪装模式快捷键：Ctrl+Shift+L */
const handleStealthKeydown = (e: KeyboardEvent) => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'l') {
    e.preventDefault()
    toggleLoginVisible()
  }
}

onMounted(() => {
  setupAccount('admin')
  if (isStealthMode) {
    const faviconLink = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
    originalFaviconHref = faviconLink?.href ?? ''
    setFavicon(FAVICON_BLANK)
    document.title = STEALTH_TITLE
    // 路由守卫 setPageTitle 会在导航后 150ms 延时重设标题（utils/router.ts），
    // 需在其之后再次覆盖，避免刷新后标签页暴露"登录"字样
    setTimeout(() => {
      if (!loginVisible.value) document.title = STEALTH_TITLE
    }, 300)
    window.addEventListener('keydown', handleStealthKeydown)
  }
})

onUnmounted(() => {
  if (isStealthMode) {
    window.removeEventListener('keydown', handleStealthKeydown)
    // 离开登录页（如登录成功）后恢复应用图标
    setFavicon(originalFaviconHref)
  }
})

// 设置账号
const setupAccount = (key: AccountKey) => {
  const selectedAccount = accounts.value.find((account: Account) => account.key === key)
  formData.account = key
  formData.username = selectedAccount?.userName ?? ''
  formData.password = selectedAccount?.password ?? ''
}

// 登录
const handleSubmit = async () => {
  if (!formRef.value) return
  try {
    // 表单验证
    const valid = await formRef.value.validate()
    if (!valid) return
    // 拖拽验证
    if (!isPassing.value) {
      isClickPass.value = true
      return
    }
    loading.value = true
    // 登录请求
    const { username, password } = formData
    const response = await fetchLogin({
      username,
      password
    })
    const { accessToken, refreshToken, accessExpiresIn, refreshExpiresIn } = response
    // 验证token
    if (!accessToken) {
      throw new Error('Login failed - no token received')
    }
    // 存储 accessToken 和 refreshToken
    userStore.setToken(accessToken, refreshToken)
    userStore.setLoginStatus(true)
    // 登录成功处理
    showLoginSuccessNotice()
    // 获取 redirect 参数，如果存在则跳转到指定页面，否则跳转到首页
    const redirect = route.query.redirect as string
    router.push(redirect || '/')
  } catch (error) {
    // 处理 HttpError
    if (error instanceof HttpError) {
      // console.log(error.code)
    } else {
      // 处理非 HttpError
      // ElMessage.error('登录失败，请稍后重试')
      console.error('[Login] Unexpected error:', error)
    }
  } finally {
    loading.value = false
    resetDragVerify()
  }
}

// 重置拖拽验证
const resetDragVerify = () => {
  dragVerify.value.reset()
}

// 登录成功提示
const showLoginSuccessNotice = () => {
  setTimeout(() => {
    ElNotification({
      title: t('login.success.title'),
      type: 'success',
      duration: 2500,
      zIndex: 10000,
      message: `${t('login.success.message')}, ${systemName}!`
    })
  }, 1000)
}
</script>

<style scoped>
@import './style.css';
</style>

<style lang="scss" scoped>
:deep(.el-select__wrapper) {
  height: 40px !important;
}
</style>
