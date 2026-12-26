<script setup>
/**
 * 自定义指令编辑面板。
 *
 * 左侧为指令列表、右侧为选中指令的编辑卡片；标签页顶部提供
 * 改动计数、撤销与保存。
 */
import { onMounted, ref, useId, watch } from 'vue'
import { Icon } from '@iconify/vue'
import { useI18n } from 'vue-i18n'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import Spinner from '@/components/ui/Spinner.vue'
import ConfigTabActions from '@/components/config/ConfigTabActions.vue'
import CustomCommandFields from '@/components/commands/CustomCommandFields.vue'
import CustomCommandList from '@/components/commands/CustomCommandList.vue'
import { use_custom_commands } from '@/components/commands/use_custom_commands'
import { use_task_submit } from '@/composables/use_task_submit'
import { use_toast } from '@/composables/use_toast'
import { use_list_keys } from '@/composables/use_list_keys'
import { useExtensionStore } from '@/stores/extension'

const { t } = useI18n()
const toast = use_toast()
const extension_store = useExtensionStore()
const { submit_task } = use_task_submit()
const field_id = useId()
const { key_for, remove: remove_key } = use_list_keys()
const item_keys = ref([])
const reload_prompt_open = ref(false)
const reloading = ref(false)
const {
  commands,
  saved_commands,
  server_ids,
  loading,
  saving,
  configuration_loaded,
  load_failed,
  selected_index,
  selected_command,
  error_message,
  changed_count,
  enabled_count,
  load_commands,
  select_command,
  add_command,
  remove_command: remove_draft_command,
  revert_changes,
  save_commands,
} = use_custom_commands()

watch(
  () => commands.value.length,
  () => {
    item_keys.value = commands.value.map((_, index) => key_for(index))
  },
  { immediate: true },
)

function handle_remove(index) {
  remove_key(index)
  remove_draft_command(index)
}

function set_enabled(index, enabled) {
  commands.value[index].enabled = enabled
}

async function handle_save() {
  if (await save_commands()) reload_prompt_open.value = true
}

/** 热重载全部扩展：保存自定义指令后由用户确认触发 */
async function reload_extensions() {
  reloading.value = true
  try {
    const task = await submit_task(() => extension_store.reload(), t('extensions.reload_failed'))
    if (!task) return
    await extension_store.fetch_installed({ silent: true })
    toast.success(t('extensions.reload_success'))
    reload_prompt_open.value = false
  } finally {
    reloading.value = false
    // 重载会重建自定义指令服务并刷新 revision，静默同步快照避免后续保存冲突
    await load_commands({ silent: true })
  }
}

onMounted(load_commands)
</script>

<template>
  <section class="custom-commands-panel">
    <ConfigTabActions
      :change-count="changed_count"
      :saving="saving"
      @revert="revert_changes"
      @save="handle_save"
    >
      <template #left>
        <span class="form-hint">
          {{
            t('custom_commands.summary', {
              total: commands.length,
              enabled: enabled_count,
            })
          }}
        </span>
      </template>
    </ConfigTabActions>

    <p v-if="error_message" :id="field_id + '-error'" class="command-error" role="alert">
      <Icon icon="lucide:circle-alert" width="15" />
      <span>{{ error_message }}</span>
    </p>

    <div>
      <div v-if="loading" class="card">
        <div class="loading-block" role="status">
          <Spinner :size="18" />
          {{ t('common.loading') }}
        </div>
      </div>

      <div v-else-if="!configuration_loaded" class="card">
        <EmptyState icon="lucide:square-terminal" :title="t('custom_commands.fetch_failed')">
          <Button variant="secondary" size="sm" @click="load_commands()">
            {{ t('common.retry') }}
          </Button>
        </EmptyState>
      </div>

      <p v-else-if="load_failed" class="load-warning" role="alert">
        <Icon icon="lucide:triangle-alert" width="16" />
        <span>{{ t('custom_commands.load_failed') }}</span>
      </p>

      <div v-else-if="!commands.length" class="card">
        <EmptyState
          icon="lucide:square-terminal"
          :title="t('custom_commands.empty')"
          :description="t('custom_commands.empty_hint')"
        >
          <Button variant="primary" size="sm" @click="add_command">
            <Icon icon="lucide:plus" width="15" />
            {{ t('custom_commands.add') }}
          </Button>
        </EmptyState>
      </div>

      <div v-else class="commands-layout">
        <datalist :id="field_id + '-servers'">
          <option v-for="server_id in server_ids" :key="server_id" :value="server_id" />
        </datalist>
        <CustomCommandList
          :commands="commands"
          :item-keys="item_keys"
          :saved-commands="saved_commands"
          :selected-index="selected_index"
          :can-add="commands.length < 100"
          :disabled="saving"
          @select="select_command"
          @add="add_command"
          @set-enabled="set_enabled"
        />
        <CustomCommandFields
          v-if="selected_command"
          :key="item_keys[selected_index]"
          v-model="commands[selected_index]"
          :server-options="field_id + '-servers'"
          :disabled="saving"
          @remove="handle_remove(selected_index)"
        />
      </div>
    </div>

    <Dialog
      v-model="reload_prompt_open"
      :title="t('custom_commands.reload_prompt_title')"
      :description="t('custom_commands.reload_prompt_description')"
      :confirm-text="t('custom_commands.reload_prompt_confirm')"
      :cancel-text="t('custom_commands.reload_prompt_cancel')"
      :loading="reloading"
      @confirm="reload_extensions"
    />
  </section>
</template>

<style scoped>
.custom-commands-panel {
  container: custom-commands-panel / inline-size;
}

.command-error,
.load-warning {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  padding: var(--space-3) var(--space-4);
  overflow-wrap: anywhere;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-size: var(--text-sm);
}

.command-error {
  background: var(--danger-soft);
}

.command-error :deep(svg) {
  flex-shrink: 0;
  margin-block-start: 0.125em;
  color: var(--danger);
}

.load-warning {
  background: var(--warning-soft);
}

.load-warning :deep(svg) {
  flex-shrink: 0;
  margin-block-start: 0.125em;
  color: var(--warning);
}

.commands-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
  align-items: start;
}

@container custom-commands-panel (min-width: 46rem) {
  .commands-layout {
    grid-template-columns: minmax(13rem, 16rem) minmax(0, 1fr);
  }

  .command-list {
    position: sticky;
    top: var(--space-4);
  }
}
</style>
