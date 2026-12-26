<script setup>
/**
 * 自定义指令的 Minecraft 动作与回复模板。
 *
 * 控制台指令与回复模板都支持变量标签，变量名来自指令参数与保留占位符；
 * 控制台指令名本身必须固定，因此仅把 `sender_player` 与指令参数放进指令变量面板。
 */
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Input from '@/components/ui/Input.vue'
import MessageValueEditor from '@/components/config/MessageValueEditor.vue'
import CommandSwitchRow from '@/components/commands/CommandSwitchRow.vue'
import CustomCommandReply from '@/components/commands/CustomCommandReply.vue'
import { ALL_SERVERS, SENDER_PLAYER } from '@/components/commands/use_custom_commands'

const props = defineProps({
  command: { type: Object, required: true },
  serverOptions: { type: String, required: true },
  parameterNames: { type: Array, default: () => [] },
  disabled: { type: Boolean, default: false },
})

const { t } = useI18n()
const field_id = useId()

const command_placeholders = computed(() => [SENDER_PLAYER, ...props.parameterNames])
const previous_server = ref('')

const is_all_servers = computed({
  get: () => props.command.action.server === ALL_SERVERS,
  set: (enabled) => {
    if (enabled) {
      previous_server.value = props.command.action.server
      props.command.action.server = ALL_SERVERS
    } else if (props.command.action.server === ALL_SERVERS) {
      props.command.action.server = previous_server.value
    }
  },
})
</script>

<template>
  <div class="command-action">
    <div class="command-section">
      <h3 class="section-title">{{ t('custom_commands.action_section') }}</h3>
      <div class="setting-list">
        <CommandSwitchRow
          :id="field_id + '-all-servers'"
          v-model="is_all_servers"
          :label="t('custom_commands.all_servers')"
          :hint="t('custom_commands.all_servers_hint')"
          :disabled="disabled"
        />
      </div>
      <div class="action-fields">
        <div v-if="!is_all_servers" class="form-row">
          <label class="form-label" :for="field_id + '-server'">
            {{ t('custom_commands.server') }}
            <span class="required-mark text-danger" aria-hidden="true">*</span>
          </label>
          <Input
            :id="field_id + '-server'"
            v-model="command.action.server"
            :list="serverOptions"
            placeholder="survival"
            :disabled="disabled"
            :aria-describedby="field_id + '-server-hint'"
            required
          />
          <p :id="field_id + '-server-hint'" class="form-hint">
            {{ t('custom_commands.server_hint') }}
          </p>
        </div>
        <div class="form-row">
          <label :id="field_id + '-command-label'" class="form-label" :for="field_id + '-command'">
            {{ t('custom_commands.command') }}
            <span class="required-mark text-danger" aria-hidden="true">*</span>
          </label>
          <MessageValueEditor
            v-model="command.action.command"
            required
            class="mono-input"
            :editor-id="field_id + '-command'"
            :labelled-by="field_id + '-command-label'"
            :described-by="field_id + '-command-hint'"
            :placeholders="command_placeholders"
            :placeholder-hint="t('custom_commands.variable_hint')"
            :disabled="disabled"
            :follow-raw-mode="false"
          />
          <p :id="field_id + '-command-hint'" class="form-hint">
            {{ t('custom_commands.command_hint') }}
          </p>
        </div>
      </div>
    </div>

    <hr class="section-divider" />

    <CustomCommandReply
      :action="command.action"
      :parameter-names="parameterNames"
      :disabled="disabled"
    />
  </div>
</template>

<style scoped>
.command-action,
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

.section-divider {
  margin: 0;
  border: 0;
  border-top: 1px solid var(--border);
}

.setting-list {
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface-sunken);
}

.action-fields {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
}

.mono-input,
.mono-input :deep(.value-surface) {
  font-family: var(--font-mono);
}
</style>
