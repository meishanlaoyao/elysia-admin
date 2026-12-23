/**
 * HTTP 请求封装模块
 * 基于 Axios 封装的 HTTP 请求工具，提供统一的请求/响应处理
 *
 * ## 主要功能
 *
 * - 请求/响应拦截器（自动添加 Token、统一错误处理）
 * - 401 未授权自动登出（带防抖机制）
 * - 请求失败自动重试（可配置）
 * - 统一的成功/错误消息提示
 * - 支持 GET/POST/PUT/DELETE 等常用方法
 *
 * @module utils/http
 * @author Elysia Admin Team
 */

import axios, { AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { useUserStore } from '@/store/modules/user'
import { ApiStatus } from './status'
import { HttpError, handleError, showError, showSuccess } from './error'
import { $t } from '@/locales'
import { getEncryptPublicKey, createRequestKey, aesEncrypt, aesDecrypt } from '@/utils/crypto'
import { BaseResponse } from '@/types'

/** 请求配置常量 */
const REQUEST_TIMEOUT = 15000
const LOGOUT_DELAY = 500
const MAX_RETRIES = 0
const RETRY_DELAY = 1000
const UNAUTHORIZED_DEBOUNCE_TIME = 3000

/** 401防抖状态 */
let isUnauthorizedErrorShown = false
let unauthorizedTimer: NodeJS.Timeout | null = null

/** 双token机制状态 */
let isRefreshing = false
let refreshPromise: Promise<string> | null = null
const pendingRequests: Array<(token: string) => void> = []

/** 扩展 AxiosRequestConfig */
interface ExtendedAxiosRequestConfig extends AxiosRequestConfig {
  showErrorMessage?: boolean
  showSuccessMessage?: boolean
}

const { VITE_API_URL, VITE_WITH_CREDENTIALS } = import.meta.env

/** Axios实例 */
const axiosInstance = axios.create({
  timeout: REQUEST_TIMEOUT,
  baseURL: VITE_API_URL,
  withCredentials: VITE_WITH_CREDENTIALS === 'true',
  validateStatus: (status) => status >= 200 && status < 300,
  transformResponse: [
    (data, headers) => {
      const contentType = headers['content-type']
      if (contentType?.includes('application/json')) {
        try {
          return JSON.parse(data)
        } catch {
          return data
        }
      }
      return data
    }
  ]
})

/** 请求拦截器 */
axiosInstance.interceptors.request.use(
  async (request: InternalAxiosRequestConfig) => {
    const { accessToken } = useUserStore()
    if (accessToken) request.headers.set('Authorization', `Bearer ${accessToken}`)

    if (request.data && !(request.data instanceof FormData) && !request.headers['Content-Type']) {
      request.headers.set('Content-Type', 'application/json')
      request.data = JSON.stringify(request.data)
    }

    await encryptRequest(request)
    return request
  },
  (error) => {
    showError(createHttpError($t('httpMsg.requestConfigError'), ApiStatus.error))
    return Promise.reject(error)
  }
)

/** 带加密密钥的请求配置（密钥仅保存在本次请求的 config 上） */
type EncryptedConfig = InternalAxiosRequestConfig & { _aesKey?: CryptoKey }

/** 加密请求：写入 X-Encrypt-Key 并加密 JSON 请求体；文件上传/二进制响应/重试请求跳过 */
async function encryptRequest(request: EncryptedConfig) {
  if (request._aesKey) return
  const isBinary = ['blob', 'arraybuffer', 'stream'].includes(request.responseType || '')
  const isJsonBody =
    typeof request.data === 'string' && String(request.headers.get('Content-Type')).includes('json')
  const publicKey = await getEncryptPublicKey(request.method, request.url)
  if (!publicKey) return
  // 严格模式下需加密的接口必须带密钥头；二进制响应/非 JSON 请求体（如文件上传）后端不加解密，仅带头放行
  if (isBinary || (request.data && !isJsonBody)) {
    request.headers.set('X-Encrypt-Key', (await createRequestKey(publicKey)).wrappedKey)
    return
  }
  const { aesKey, wrappedKey } = await createRequestKey(publicKey)
  request.headers.set('X-Encrypt-Key', wrappedKey)
  if (isJsonBody) request.data = JSON.stringify({ data: await aesEncrypt(aesKey, request.data) })
  request._aesKey = aesKey
}

/** 解密响应：本次请求带密钥且响应体为 { encrypted, data } 时，替换为解密后的对象 */
async function decryptResponse(response?: AxiosResponse) {
  const key = (response?.config as EncryptedConfig | undefined)?._aesKey
  const body = response?.data
  if (!response || !key || body?.encrypted !== true || typeof body.data !== 'string') return
  try {
    response.data = JSON.parse(await aesDecrypt(key, body.data))
  } catch {
    /* 解密失败保持原样，由后续逻辑按失败处理 */
  }
}

/** 响应拦截器 */
axiosInstance.interceptors.response.use(
  async (response: AxiosResponse<BaseResponse>) => {
    await decryptResponse(response)
    const { code, msg } = response.data
    if (code === ApiStatus.success) return response
    if (code === ApiStatus.unauthorized) return handleUnauthorizedResponse(response)
    throw createHttpError(msg || $t('httpMsg.requestFailed'), code)
  },
  async (error) => {
    await decryptResponse(error.response)
    if (error.response?.status === ApiStatus.unauthorized) {
      return handleUnauthorizedResponse(error.response, error.config)
    }
    return Promise.reject(handleError(error))
  }
)

/** 统一创建HttpError */
function createHttpError(message: string, code: number) {
  return new HttpError(message, code)
}

/** 刷新token */
async function refreshAccessToken(unauthorizedMessage?: string): Promise<string> {
  const userStore = useUserStore()

  try {
    // refreshToken 通过 HTTP-only Cookie 自动携带，无需手动设置
    const body = { refreshToken: userStore.refreshToken }
    const publicKey = await getEncryptPublicKey('POST', '/api/auth/refresh')
    const encrypted = publicKey ? await createRequestKey(publicKey) : null
    const response = await axios.post<BaseResponse<Api.Auth.LoginResponse>>(
      `${VITE_API_URL}/api/auth/refresh`,
      encrypted ? { data: await aesEncrypt(encrypted.aesKey, JSON.stringify(body)) } : body,
      encrypted ? { headers: { 'X-Encrypt-Key': encrypted.wrappedKey } } : undefined,
    );
    ; (response.config as EncryptedConfig)._aesKey = encrypted?.aesKey
    await decryptResponse(response)
    const { code, data, msg } = response.data
    if (code === ApiStatus.success && data?.accessToken) {
      userStore.setToken(data.accessToken, data.refreshToken)
      return data.accessToken
    };
    throw createHttpError(msg || $t('httpMsg.refreshTokenFailed'), code)
  } catch (error) {
    userStore.setToken('')
    handleUnauthorizedError(unauthorizedMessage)
  }
}

/** 处理401响应（双token机制） */
async function handleUnauthorizedResponse(
  response: AxiosResponse,
  originalConfig?: InternalAxiosRequestConfig
): Promise<any> {
  // 如果是刷新接口本身失败，直接登出
  if (originalConfig?.url?.includes('/api/auth/refresh')) {
    handleUnauthorizedError()
    return Promise.reject(response)
  }

  // 后端 401 的业务提示（如“账号已在其他地方登录”），刷新失败时透传给用户
  const unauthorizedMessage = (response?.data as BaseResponse | undefined)?.msg || undefined

  // 如果正在刷新token，将请求加入队列
  if (isRefreshing && refreshPromise) {
    return new Promise((resolve) => {
      pendingRequests.push((token: string) => {
        if (originalConfig) {
          originalConfig.headers.set('Authorization', `Bearer ${token}`)
          resolve(axiosInstance.request(originalConfig))
        }
      })
    })
  }

  // 开始刷新token
  isRefreshing = true
  refreshPromise = refreshAccessToken(unauthorizedMessage)

  try {
    const newToken = await refreshPromise

    // 重试所有等待的请求
    pendingRequests.forEach((callback) => callback(newToken))
    pendingRequests.length = 0

    // 重试当前请求
    if (originalConfig) {
      originalConfig.headers.set('Authorization', `Bearer ${newToken}`)
      return axiosInstance.request(originalConfig)
    }

    return response
  } catch (error) {
    // refreshAccessToken 内部已处理登出，此处只清空队列
    pendingRequests.length = 0
    return Promise.reject(error)
  } finally {
    isRefreshing = false
    refreshPromise = null
  }
}

/** 处理401错误（带防抖） */
function handleUnauthorizedError(message?: string): never {
  const error = createHttpError(message || $t('httpMsg.unauthorized'), ApiStatus.unauthorized)
  console.log('isUnauthorizedErrorShown', isUnauthorizedErrorShown)
  if (!isUnauthorizedErrorShown) {
    isUnauthorizedErrorShown = true
    logOut()
    unauthorizedTimer = setTimeout(resetUnauthorizedError, UNAUTHORIZED_DEBOUNCE_TIME)
    showError(error, true)
    throw error
  }
  throw error
}

/** 重置401防抖状态 */
function resetUnauthorizedError() {
  isUnauthorizedErrorShown = false
  if (unauthorizedTimer) clearTimeout(unauthorizedTimer)
  unauthorizedTimer = null
}

/** 退出登录函数 */
function logOut() {
  setTimeout(() => {
    useUserStore().logOut()
  }, LOGOUT_DELAY)
}

/** 是否需要重试 */
function shouldRetry(statusCode: number) {
  return [
    ApiStatus.requestTimeout,
    ApiStatus.internalServerError,
    ApiStatus.badGateway,
    ApiStatus.serviceUnavailable,
    ApiStatus.gatewayTimeout
  ].includes(statusCode)
}

/** 请求重试逻辑 */
async function retryRequest<T>(
  config: ExtendedAxiosRequestConfig,
  retries: number = MAX_RETRIES
): Promise<T> {
  try {
    return await request<T>(config)
  } catch (error) {
    if (retries > 0 && error instanceof HttpError && shouldRetry(error.code)) {
      await delay(RETRY_DELAY)
      return retryRequest<T>(config, retries - 1)
    }
    throw error
  }
}

/** 延迟函数 */
function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 请求函数 */
async function request<T = any>(config: ExtendedAxiosRequestConfig): Promise<T> {
  // POST | PUT 参数自动填充
  if (
    ['POST', 'PUT'].includes(config.method?.toUpperCase() || '') &&
    config.params &&
    !config.data
  ) {
    config.data = config.params
    config.params = undefined
  }

  try {
    const res = await axiosInstance.request<BaseResponse<T>>(config)

    // 显示成功消息
    if (config.showSuccessMessage && res.data.msg) {
      showSuccess(res.data.msg)
    }

    return res.data.data as T
  } catch (error) {
    if (error instanceof HttpError && error.code !== ApiStatus.unauthorized) {
      const showMsg = config.showErrorMessage !== false
      showError(error, showMsg)
    }
    return Promise.reject(error)
  }
}

/** API方法集合 */
const api = {
  get<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'GET' })
  },
  post<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'POST' })
  },
  put<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'PUT' })
  },
  del<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'DELETE' })
  },
  request<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>(config)
  }
}

export default api