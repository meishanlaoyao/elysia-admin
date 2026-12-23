/** 图标选择器内置图标库（Remix Icon 线性风格，按分类组织） */
export interface IconCategory {
  label: string
  icons: string[]
}

export const ICON_CATEGORIES: IconCategory[] = [
  {
    label: '系统',
    icons: [
      'ri:home-5-line', 'ri:dashboard-3-line', 'ri:apps-2-line', 'ri:menu-2-line', 'ri:list-check-2',
      'ri:layout-grid-line', 'ri:layout-top-line', 'ri:layout-left-line', 'ri:layout-bottom-line',
      'ri:table-line', 'ri:stack-line', 'ri:separator-v-line', 'ri:side-bar-line'
    ]
  },
  {
    label: '用户',
    icons: [
      'ri:user-line', 'ri:user-3-line', 'ri:user-add-line', 'ri:user-search-line', 'ri:user-settings-line',
      'ri:user-star-line', 'ri:team-line', 'ri:group-line', 'ri:admin-line', 'ri:contacts-line',
      'ri:shield-check-line', 'ri:lock-2-line', 'ri:key-2-line', 'ri:fingerprint-line', 'ri:safe-2-line'
    ]
  },
  {
    label: '操作',
    icons: [
      'ri:edit-2-line', 'ri:delete-bin-6-line', 'ri:add-circle-line', 'ri:close-circle-line',
      'ri:check-double-line', 'ri:refresh-line', 'ri:search-2-line', 'ri:filter-3-line',
      'ri:drag-move-2-line', 'ri:clipboard-line', 'ri:link', 'ri:external-link-line',
      'ri:share-forward-line', 'ri:save-3-line', 'ri:download-2-line', 'ri:upload-2-line',
      'ri:send-plane-2-line', 'ri:scissors-cut-line', 'ri:more-2-line'
    ]
  },
  {
    label: '文件',
    icons: [
      'ri:file-list-3-line', 'ri:file-text-line', 'ri:file-copy-2-line', 'ri:file-add-line',
      'ri:file-edit-line', 'ri:file-excel-2-line', 'ri:file-pdf-line', 'ri:file-zip-line',
      'ri:file-code-line', 'ri:file-paper-2-line', 'ri:folder-2-line', 'ri:folder-open-line',
      'ri:folder-add-line', 'ri:archive-line', 'ri:book-2-line', 'ri:inbox-archive-line'
    ]
  },
  {
    label: '图表',
    icons: [
      'ri:pie-chart-2-line', 'ri:bar-chart-box-line', 'ri:line-chart-line', 'ri:funds-line',
      'ri:stock-line', 'ri:coin-line', 'ri:money-cny-box-line', 'ri:wallet-3-line',
      'ri:bank-card-line', 'ri:receipt-line', 'ri:database-2-line', 'ri:hard-drive-3-line',
      'ri:server-line', 'ri:cpu-line'
    ]
  },
  {
    label: '商务',
    icons: [
      'ri:shopping-cart-2-line', 'ri:shopping-bag-3-line', 'ri:store-2-line', 'ri:price-tag-3-line',
      'ri:coupon-3-line', 'ri:barcode-line', 'ri:qr-code-line', 'ri:scan-2-line',
      'ri:briefcase-line', 'ri:building-2-line', 'ri:community-line', 'ri:award-line',
      'ri:medal-line', 'ri:trophy-line', 'ri:crown-2-line', 'ri:vip-crown-2-line'
    ]
  },
  {
    label: '日程',
    icons: [
      'ri:calendar-2-line', 'ri:calendar-check-line', 'ri:calendar-todo-line', 'ri:calendar-event-line',
      'ri:task-line', 'ri:time-line', 'ri:history-line', 'ri:timer-line'
    ]
  },
  {
    label: '通信',
    icons: [
      'ri:chat-3-line', 'ri:chat-smile-2-line', 'ri:message-2-line', 'ri:message-3-line',
      'ri:discuss-line', 'ri:feedback-line', 'ri:mail-line', 'ri:mail-send-line', 'ri:mail-check-line',
      'ri:phone-line', 'ri:smartphone-line', 'ri:customer-service-2-line', 'ri:notification-3-line',
      'ri:alarm-warning-line', 'ri:megaphone-line', 'ri:emotion-line'
    ]
  },
  {
    label: '媒体',
    icons: [
      'ri:camera-3-line', 'ri:image-2-line', 'ri:image-add-line', 'ri:video-line', 'ri:movie-line',
      'ri:music-2-line', 'ri:headset-line', 'ri:mic-line', 'ri:radio-line', 'ri:play-circle-line',
      'ri:pause-circle-line', 'ri:stop-circle-line', 'ri:fullscreen-line', 'ri:eye-line',
      'ri:eye-off-line', 'ri:brush-line', 'ri:palette-line', 'ri:magic-line'
    ]
  },
  {
    label: '位置',
    icons: [
      'ri:map-pin-2-line', 'ri:map-2-line', 'ri:road-map-line', 'ri:compass-3-line',
      'ri:navigation-line', 'ri:global-line', 'ri:earth-line', 'ri:truck-line',
      'ri:flight-takeoff-line', 'ri:ship-line', 'ri:guide-line', 'ri:walk-line', 'ri:run-line'
    ]
  },
  {
    label: '开发',
    icons: [
      'ri:code-s-slash-line', 'ri:terminal-box-line', 'ri:terminal-line', 'ri:bug-line',
      'ri:git-branch-line', 'ri:git-commit-line', 'ri:git-merge-line', 'ri:tools-line',
      'ri:hammer-line', 'ri:settings-3-line', 'ri:settings-4-line', 'ri:equalizer-line'
    ]
  },
  {
    label: '其它',
    icons: [
      'ri:star-line', 'ri:heart-3-line', 'ri:thumb-up-line', 'ri:fire-line', 'ri:flashlight-line',
      'ri:lightbulb-line', 'ri:rocket-2-line', 'ri:gift-line', 'ri:moon-line', 'ri:sun-line',
      'ri:cloud-line', 'ri:gamepad-line', 'ri:restaurant-line', 'ri:seedling-line', 'ri:leaf-line',
      'ri:plant-line', 'ri:umbrella-line', 'ri:scales-3-line', 'ri:information-line',
      'ri:question-line', 'ri:alert-line', 'ri:spam-3-line', 'ri:forbid-line',
      'ri:checkbox-circle-line', 'ri:close-line', 'ri:subtract-line'
    ]
  }
]
