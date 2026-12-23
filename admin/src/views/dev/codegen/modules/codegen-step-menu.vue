<!-- 代码生成向导：步骤「菜单配置」（仅完整模式） -->
<template>
  <div class="codegen-body">
    <ElForm ref="menuFormRef" :model="form" :rules="menuRules" label-width="100px" class="codegen-form">
      <ElRow :gutter="16">
        <ElCol :span="12">
          <ElFormItem label="父级菜单" prop="parentPath">
            <ElSelect v-model="form.parentPath" placeholder="选择挂载的顶级菜单">
              <ElOption v-for="item in meta.parentMenus" :key="item.menuId" :label="formatMenuTitle(item.title)"
                :value="item.path" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="数据类型" prop="menuType">
            <ElRadioGroup v-model="form.menuType">
              <ElRadio value="list">列表</ElRadio>
              <ElRadio value="tree">树状</ElRadio>
            </ElRadioGroup>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="模块标识" prop="slug">
            <ElInput v-model="form.slug" placeholder="例如 business-goods" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="模块中文名" prop="tag">
            <ElInput v-model="form.tag" placeholder="例如 商品管理" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="菜单图标">
            <ArtIconSelect v-model="form.icon" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="授权角色">
            <ElSelect v-model="form.roleCodes" multiple placeholder="选择可见该菜单的角色">
              <ElOption v-for="item in meta.roles" :key="item.roleId" :label="`${item.roleName}（${item.roleCode}）`"
                :value="item.roleCode" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>
  </div>
</template>

<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'
import { formatMenuTitle } from '@/utils'
import type { CodegenWizardForm } from './codegen-shared'

defineProps<{
  form: CodegenWizardForm
  meta: Api.DevCodegen.Meta
}>()

const menuFormRef = ref<FormInstance>()

const menuRules: FormRules = {
  parentPath: [{ required: true, message: '请选择父级菜单', trigger: 'change' }],
  menuType: [{ required: true, message: '请选择数据类型', trigger: 'change' }],
  slug: [
    { required: true, message: '请输入模块标识', trigger: 'blur' },
    {
      pattern: /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/,
      message: '格式为 group-name，例如 business-goods',
      trigger: 'blur'
    }
  ],
  tag: [
    { required: true, message: '请输入模块中文名', trigger: 'blur' },
    { max: 32, message: '模块中文名不超过 32 个字符', trigger: 'blur' }
  ]
}

/** 供向导「下一步」校验菜单表单 */
async function validate() {
  await menuFormRef.value?.validate()
}

defineExpose({ validate })
</script>

<style scoped>
.codegen-body {
  min-height: 420px;
}

.codegen-form {
  max-width: 100%;
}
</style>