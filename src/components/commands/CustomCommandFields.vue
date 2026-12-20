<script setup>
/**
 * 自定义指令编辑卡片：头部展示名称、服务器与启停状态，主体依次为
 * 触发设置、聊天参数与 Minecraft 动作 / 回复模板。
 */
import { computed, useId } from 'vue'
import { Icon } from '@iconify/vue'
import { useI18n } from 'vue-i18n'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import CommandSwitchRow from '@/components/commands/CommandSwitchRow.vue'
import CustomCommandAction from '@/components/commands/CustomCommandAction.vue'
import CustomCommandParameters from '@/components/commands/CustomCommandParameters.vue'
import { ALL_SERVERS, command_parameter_names } from '@/components/commands/use_custom_commands'

const command = defineModel({ type: Object, required: true })
defineProps({
  serverOptions: { type: String, required: true },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['remove'])

const { t } = useI18n()
const field_id = useId()

const parameter_names = computed(() => command_parameter_names(command.value.parameters))

const server_label = computed(() => {
  const server = command.value.action.server
  if (server === ALL_SERVERS) return t('custom_commands.all_servers')
  return server || t('custom_commands.missing_server')
})

const remove_label = computed(() =>
  t('custom_commands.remove_command', {
    name: command.value.name || t('custom_commands.new_command'),
  }),
)
</script>

<template>
  <section class="card command-card" :aria-label="command.name || t('custom_commands.new_command')">
    <header class="card-header command-header">
      <div class="command-heading">
        <h2 class="card-title">{{ command.name || t('custom_commands.new_command') }}</h2>
        <span class="form-hint">{{ server_label }}</span>
      </div>
      <div class="command-header-actions">
        <Badge :variant="command.enabled ? 'success' : 'neutral'">
          {{ t(command.enabled ? 'common.enabled' : 'common.disabled') }}
        </Badge>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon-only
          class="remove-command"
          :disabled="disabled"
          :aria-label="remove_label"
          :title="remove_label"
          @click="emit('remove')"
        >
          <Icon icon="lucide:trash-2" width="16" />
        </Button>
      </div>
    </header>

    <div class="card-body command-body">
      <div class="command-section">
        <h3 class="section-title">{{ t('custom_commands.trigger_section') }}</h3>
        <div class="form-row">
          <label class="form-label" :for="field_id + '-name'">
            {{ t('custom_commands.name') }}
            <span class="required-mark text-danger" aria-hidden="true">*</span>
          </label>
          <Input
            :id="field_id + '-name'"
            v-model="command.name"
            placeholder="online"
            pattern="[a-z0-9_]{1,40}"
            maxlength="40"
            spellcheck="false"
            :title="t('custom_commands.name_hint')"
            :disabled="disabled"
            :aria-describedby="field_id + '-name-hint'"
            required
          />
          <p :id="field_id + '-name-hint'" class="form-hint">
            {{ t('custom_commands.name_hint') }}
          </p>
        </div>
        <div class="form-row">
          <label class="form-label" :for="field_id + '-description'">
            {{ t('custom_commands.command_description') }}
          </label>
          <Input
            :id="field_id + '-description'"
            v-model="command.description"
            maxlength="200"
            :disabled="disabled"
            :aria-describedby="field_id + '-description-hint'"
          />
          <p :id="field_id + '-description-hint'" class="form-hint">
            {{ t('custom_commands.command_description_hint') }}
          </p>
        </div>
        <div class="setting-list">
          <CommandSwitchRow
            :id="field_id + '-admin'"
            v-model="command.admin_only"
            :label="t('custom_commands.admin_only')"
            :hint="t('custom_commands.admin_only_hint')"
            :disabled="disabled"
          />
          <CommandSwitchRow
            :id="field_id + '-binding'"
            v-model="command.require_binding"
            :label="t('custom_commands.require_binding')"
            :hint="t('custom_commands.require_binding_hint')"
            :disabled="disabled"
          />
        </div>
      </div>

      <hr class="section-divider" />

      <CustomCommandParameters v-model="command.parameters" :disabled="disabled" />

      <hr class="section-divider" />

      <CustomCommandAction
        :command="command"
        :server-options="serverOptions"
        :parameter-names="parameter_names"
        :disabled="disabled"
      />
    </div>
  </section>
</template>

<style scoped>
.command-card {
  min-width: 0;
}

.command-header {
  flex-wrap: wrap;
  padding: var(--space-3) var(--space-4);
}

.command-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.command-heading .card-title {
  overflow: hidden;
  font-size: var(--text-md);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.command-header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.remove-command:hover:not(:disabled) {
  background: var(--danger-soft);
  color: var(--danger);
}

.command-body,
.command-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
}

.command-body {
  gap: var(--space-4);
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
</style>
