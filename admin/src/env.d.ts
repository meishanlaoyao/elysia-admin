/// <reference types="vite/client" />

declare module 'nprogress'

declare module 'crypto-js'

declare module 'vue-img-cutter'

declare module 'file-saver'

declare module 'qrcode.vue' {
  export type Level = 'L' | 'M' | 'Q' | 'H'
  export type RenderAs = 'canvas' | 'svg'
  export type GradientType = 'linear' | 'radial'
  export interface ImageSettings {
    src: string
    height: number
    width: number
    excavate: boolean
  }
  export interface QRCodeProps {
    value: string
    size?: number
    level?: Level
    background?: string
    foreground?: string
    renderAs?: RenderAs
  }
  const QrcodeVue: any
  export default QrcodeVue
}

// 环境变量类型声明
interface ImportMetaEnv {
  /** 登录页伪装模式：'true' 时 /auth/login 显示伪装页，按 Ctrl+Shift+L 唤起登录控件 */
  readonly VITE_LOGIN_STEALTH_MODE?: string
}

// 全局变量声明
declare const __APP_VERSION__: string // 版本号
