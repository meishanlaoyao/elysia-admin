<!-- 个人中心页面 -->
<template>
  <div class="w-full h-full p-0 bg-transparent border-none shadow-none">
    <div class="relative flex-b mt-2.5 max-md:block max-md:mt-1">
      <div class="w-112 mr-5 max-md:w-full max-md:mr-0">
        <div class="art-card-sm relative p-9 pb-6 overflow-hidden text-center">
          <img class="absolute top-0 left-0 w-full h-50 object-cover" src="@imgs/user/bg.webp" />
          <img class="relative z-10 w-20 h-20 mt-30 mx-auto object-cover border-2 border-white rounded-full"
            :src="baseUserInfo?.avatar || defaultAvatar" />
          <h2 class="mt-5 text-xl font-normal">{{ baseUserInfo?.nickname || baseUserInfo?.username }}</h2>
          <p class="mt-5 text-sm">专注于用户体验跟视觉设计</p>

          <div class="w-75 mx-auto mt-7.5 text-left">
            <div class="mt-2.5">
              <ArtSvgIcon icon="ri:mail-line" class="text-g-700" />
              <span class="ml-2 text-sm">{{ baseUserInfo?.email }}</span>
            </div>
            <!-- <div class="mt-2.5">
              <ArtSvgIcon icon="ri:user-3-line" class="text-g-700" />
              <span class="ml-2 text-sm">交互专家</span>
            </div> -->
            <!-- <div class="mt-2.5">
              <ArtSvgIcon icon="ri:map-pin-line" class="text-g-700" />
              <span class="ml-2 text-sm">广东省深圳市</span>
            </div> -->
            <div class="mt-2.5">
              <ArtSvgIcon icon="ri:dribbble-fill" class="text-g-700" />
              <span class="ml-2 text-sm">{{ baseUserInfo?.deptName }}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="flex-1 overflow-hidden max-md:w-full max-md:mt-3.5">
        <div class="art-card-sm">
          <h1 class="p-4 text-xl font-normal border-b border-g-300">基本设置</h1>
          <ElForm :model="form"
            class="box-border p-5 [&>.el-row_.el-form-item]:w-[calc(50%-10px)] [&>.el-row_.el-input]:w-full [&>.el-row_.el-select]:w-full"
            ref="ruleFormRef" :rules="rules" label-width="86px" label-position="top">
            <ElRow>
              <ElFormItem label="昵称" prop="nickname">
                <ElInput v-model="form.nickname" :disabled="!isEdit" />
              </ElFormItem>
              <ElFormItem label="性别" prop="sex" class="ml-5">
                <ElSelect v-model="form.sex" placeholder="Select" :disabled="!isEdit">
                  <ElOption v-for="item in system_user_sex" :key="item.dictValue" :label="item.dictLabel"
                    :value="item.dictValue" />
                </ElSelect>
              </ElFormItem>
            </ElRow>
            <ElRow>
              <ElFormItem label="手机" prop="phone">
                <ElInput v-model="form.phone" :disabled="!isEdit" />
              </ElFormItem>
              <ElFormItem label="邮箱" prop="email" class="ml-5">
                <ElInput v-model="form.email" :disabled="!isEdit" />
              </ElFormItem>
            </ElRow>
            <ElFormItem label="个人介绍" prop="remark" class="h-32">
              <ElInput type="textarea" :rows="4" v-model="form.remark" :disabled="!isEdit" />
            </ElFormItem>
            <div class="flex-c justify-end [&_.el-button]:!w-27.5">
              <ElButton type="primary" class="w-22.5" v-ripple @click="edit">
                {{ isEdit ? '保存' : '编辑' }}
              </ElButton>
            </div>
          </ElForm>
        </div>

        <div class="art-card-sm my-5">
          <h1 class="p-4 text-xl font-normal border-b border-g-300">更改密码</h1>
          <ElForm ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" class="box-border p-5" label-width="86px"
            label-position="top">
            <ElFormItem label="当前密码" prop="oldPassword">
              <ElInput v-model="pwdForm.oldPassword" type="password" :disabled="!isEditPwd" show-password />
            </ElFormItem>
            <ElFormItem label="新密码" prop="newPassword">
              <ElInput v-model="pwdForm.newPassword" type="password" :disabled="!isEditPwd" show-password />
            </ElFormItem>
            <ElFormItem label="确认新密码" prop="confirmPassword">
              <ElInput v-model="pwdForm.confirmPassword" type="password" :disabled="!isEditPwd" show-password />
            </ElFormItem>
            <div class="flex-c justify-end [&_.el-button]:!w-27.5">
              <ElButton type="primary" class="w-22.5" v-ripple @click="editPwd">
                {{ isEditPwd ? '保存' : '编辑' }}
              </ElButton>
            </div>
          </ElForm>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { fetchGetUserBasic, fetchUpdateUserBasic, fetchUpdateUserPassword } from '@/api/system/user'
import { useDictStore } from '@/store/modules/dict'
import { useUserStore } from '@/store/modules/user'
import defaultAvatar from '@imgs/user/avatar.webp'
import type { FormInstance, FormRules } from 'element-plus'

defineOptions({ name: 'UserCenter' })

const userStore = useUserStore()
const dictStore = useDictStore()
const { system_user_sex } = dictStore.getDictData(['system_user_sex'])

const isEdit = ref(false)
const isEditPwd = ref(false)
const ruleFormRef = ref<FormInstance>()
const pwdFormRef = ref<FormInstance>()
let baseUserInfo = ref<Api.SystemUser.UserListItem & { deptName: string }>()

/**
 * 用户信息表单
 */
const form = reactive({
  nickname: '',
  email: '',
  phone: '',
  sex: '',
  remark: ''
})

/**
 * 密码修改表单
 */
const pwdForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})

/**
 * 表单验证规则
 */
const rules = reactive<FormRules>({
  nickname: [
    { required: true, message: '请输入昵称', trigger: 'blur' },
    { min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }
  ],
  email: [{ required: true, message: '请输入邮箱', trigger: 'blur' }],
  phone: [{ required: true, message: '请输入手机号码', trigger: 'blur' }],
  address: [{ required: true, message: '请输入地址', trigger: 'blur' }],
  sex: [{ required: true, message: '请选择性别', trigger: 'blur' }]
})

const pwdRules = reactive<FormRules>({
  oldPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [{ required: true, message: '请输入新密码', trigger: 'blur' }],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (value !== pwdForm.newPassword) {
          callback(new Error('两次输入密码不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
})

onMounted(() => {
  getDate()
})

/**
 * 获取用户基本信息
 */
const getDate = () => {
  fetchGetUserBasic().then(res => {
    baseUserInfo.value = res
    form.nickname = res.nickname || ''
    form.email = res.email || ''
    form.phone = res.phone || ''
    form.sex = res.sex || ''
    form.remark = res.remark || ''
  })
};

/**
 * 切换用户信息编辑状态
 */
const edit = () => {
  if (!isEdit.value) {
    isEdit.value = true
  } else {
    ruleFormRef.value?.validate().then(() => {
      fetchUpdateUserBasic(form).then(() => {
        getDate()
        userStore.setUserInfo({
          ...userStore.getUserInfo,
          nickname: form.nickname,
          email: form.email,
        } as Api.Auth.UserInfo)
        isEdit.value = false
      })
    }).catch(() => {
      console.log('验证失败')
    })
  }
};

/**
 * 切换密码编辑状态
 */
const editPwd = () => {
  if (!isEditPwd.value) {
    isEditPwd.value = true
  } else {
    pwdFormRef.value?.validate().then(() => {
      fetchUpdateUserPassword(pwdForm).then(() => {
        isEditPwd.value = false
        userStore.logOut()
      })
    }).catch(() => {
      console.log('验证失败')
    })
  }
};
</script>
