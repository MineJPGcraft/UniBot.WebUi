<script setup>
import { computed, nextTick, useId } from 'vue'
import { Icon } from '@iconify/vue'
import { useI18n } from 'vue-i18n'
import MessageValueEditor from '@/components/config/MessageValueEditor.vue'
import Button from '@/components/ui/Button.vue'
import {
  ALL_SERVERS,
  RESERVED_PLACEHOLDERS,
  SENDER_PLAYER,
} from '@/components/commands/use_custom_commands'

const props = defineProps({
  action: { type: Object, required: true },
  parameterNames: { type: Array, required: true },
  disabled: { type: Boolean, default: false },
})

const { t } = useI18n()
const field_id = useId()
const all_servers = computed(() => props.action.server === ALL_SERVERS)
const fields = computed(() => {
  const reply = {
    key: 'reply',
    label: all_servers.value ? t('custom_commands.reply_repeat') : t('custom_commands.reply'),
    placeholders: [...RESERVED_PLACEHOLDERS, ...props.parameterNames],
    required: true,
  }
  if (!all_servers.value) return [reply]
  const placeholders = [SENDER_PLAYER, ...props.parameterNames]
  return [
    { key: 'reply_header', label: t('custom_commands.reply_header'), placeholders },
    reply,
    { key: 'reply_footer', label: t('custom_commands.reply_footer'), placeholders },
  ]
})

// 与服务端一致，双写的大括号按字面量显示，替换结果不再解析。
function preview_part(template = '', server, response) {
  return template.trim().replace(/\{\{|\}\}|\{([a-z][a-z0-9_]*)\}/g, (token, name) => {
    if (!name) return token[0]
    if (name === 'server') return server ?? token
    if (name === 'response') return response ?? token
    if (name === SENDER_PLAYER) return 'Steve'
    return props.parameterNames.includes(name) ? '‹' + name + '›' : token
  })
}

const preview = computed(() => {
  const { reply_header, reply, reply_footer } = props.action
  return [
    preview_part(reply_header),
    preview_part(reply, 'survival', t('custom_commands.example_response', { count: 3 })),
    preview_part(reply, 'creative', t('custom_commands.example_response', { count: 5 })),
    preview_part(reply_footer),
  ]
    .filter(Boolean)
    .join('\n')
})

const show_server_prefix = computed(
  () => !props.action.reply.replaceAll('{{', '').includes('{server}'),
)

async function add_server_prefix() {
  props.action.reply = '[{server}] ' + props.action.reply
  await nextTick()
  document.getElementById(field_id + '-reply')?.focus()
}
</script>

<template>
  <div class="reply-section">
    <div v-if="all_servers">
      <h3 class="reply-title">{{ t('custom_commands.reply') }}</h3>
      <p :id="field_id + '-hint'" class="form-hint">{{ t('custom_commands.multi_reply_hint') }}</p>
    </div>

    <div
      v-for="field in fields"
      :key="field.key"
      class="form-row"
      :class="{ 'repeat-row': all_servers && field.required }"
    >
      <div class="label-row">
        <label
          :id="field_id + '-' + field.key + '-label'"
          :for="field_id + '-' + field.key"
          :class="all_servers ? 'form-label' : 'reply-title'"
        >
          <Icon
            v-if="all_servers && field.required"
            icon="lucide:repeat"
            width="16"
            aria-hidden="true"
          />
          {{ field.label }}
          <span v-if="field.required" class="required-mark text-danger" aria-hidden="true">*</span>
        </label>
        <Button
          v-if="all_servers && field.required && show_server_prefix"
          type="button"
          size="xs"
          :disabled="disabled"
          @click="add_server_prefix"
        >
          {{ t('custom_commands.add_server_prefix') }}
        </Button>
      </div>
      <MessageValueEditor
        v-model="action[field.key]"
        :required="field.required"
        :editor-id="field_id + '-' + field.key"
        :labelled-by="field_id + '-' + field.key + '-label'"
        :described-by="field_id + '-hint'"
        :placeholders="field.placeholders"
        :placeholder-hint="all_servers ? '' : t('custom_commands.variable_hint')"
        :disabled="disabled"
        :follow-raw-mode="false"
        :class="{ 'single-reply': !all_servers }"
      />
    </div>

    <figure v-if="all_servers" class="reply-preview">
      <figcaption class="form-hint">{{ t('custom_commands.reply_preview') }}</figcaption>
      <p>{{ preview }}</p>
    </figure>
    <p v-else :id="field_id + '-hint'" class="form-hint">
      {{ t('custom_commands.reply_hint') }}
    </p>
  </div>
</template>

<style scoped>
.reply-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
}

.reply-title {
  font-size: var(--text-sm);
  font-weight: 600;
}

.label-row,
.label-row label {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-1);
}

.label-row {
  justify-content: space-between;
  min-height: var(--space-6);
}

.repeat-row,
.reply-preview {
  padding: var(--space-3);
  border-radius: var(--radius);
  background: var(--surface-sunken);
}

.repeat-row {
  border-inline-start: 3px solid var(--accent);
  gap: var(--space-2);
}

.repeat-row label {
  color: var(--accent);
}

.reply-preview {
  border: 1px solid var(--border);
}

.reply-preview p {
  margin-top: var(--space-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: var(--text-sm);
}

.single-reply :deep(.value-surface) {
  min-height: 76px;
}
</style>
