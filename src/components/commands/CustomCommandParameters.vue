<script setup>
/**
 * 自定义指令的聊天参数编辑（有序列表）。
 *
 * 参数按填写顺序作为聊天指令的必填项，同时作为模板变量使用；
 * 每一项使用稳定 key，删除中间项时输入框内容不串位。
 */
import { computed, useId } from 'vue'
import { Icon } from '@iconify/vue'
import { useI18n } from 'vue-i18n'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import { use_list_keys } from '@/composables/use_list_keys'

const MAX_PARAMETERS = 16

const parameters = defineModel({ type: Array, required: true })
defineProps({
  disabled: { type: Boolean, default: false },
})

const { t } = useI18n()
const field_id = useId()
const { key_for, remove: remove_key } = use_list_keys()

const can_add = computed(() => parameters.value.length < MAX_PARAMETERS)

function add_parameter() {
  if (!can_add.value) return
  parameters.value.push('')
}

function remove_parameter(index) {
  remove_key(index)
  parameters.value.splice(index, 1)
}
</script>

<template>
  <div class="command-section">
    <h3 class="section-title">{{ t('custom_commands.parameters') }}</h3>
    <p class="form-hint">{{ t('custom_commands.parameters_hint') }}</p>
    <div v-if="parameters.length" class="parameter-list">
      <div v-for="(_, index) in parameters" :key="key_for(index)" class="parameter-row">
        <label class="form-label parameter-label" :for="field_id + '-' + key_for(index)">
          {{ t('custom_commands.parameter_name', { position: index + 1 }) }}
          <span class="required-mark text-danger" aria-hidden="true">*</span>
        </label>
        <Input
          :id="field_id + '-' + key_for(index)"
          v-model="parameters[index]"
          class="mono-input"
          placeholder="amount"
          pattern="[a-z][a-z0-9_]{0,39}"
          maxlength="40"
          spellcheck="false"
          :disabled="disabled"
          required
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon-only
          :disabled="disabled"
          :aria-label="t('custom_commands.remove_parameter', { position: index + 1 })"
          :title="t('custom_commands.remove_parameter', { position: index + 1 })"
          @click="remove_parameter(index)"
        >
          <Icon icon="lucide:trash-2" width="15" />
        </Button>
      </div>
    </div>
    <Button
      type="button"
      variant="secondary"
      size="xs"
      class="field-add"
      :disabled="disabled || !can_add"
      :title="!can_add ? t('custom_commands.parameters_limit') : undefined"
      @click="add_parameter"
    >
      <Icon icon="lucide:plus" width="13" />
      {{ t('custom_commands.add_parameter') }}
    </Button>
  </div>
</template>

<style scoped>
.command-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
}

.section-title {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text);
}

.parameter-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.parameter-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-2);
}

.parameter-label {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  grid-column: 1 / -1;
}

.mono-input {
  font-family: var(--font-mono);
}

.field-add {
  align-self: flex-end;
}
</style>
