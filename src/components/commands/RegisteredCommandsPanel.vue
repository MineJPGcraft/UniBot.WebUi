<script setup>
import { computed, ref, watch } from 'vue'
import { Icon } from '@iconify/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import Input from '@/components/ui/Input.vue'
import Spinner from '@/components/ui/Spinner.vue'
import Switch from '@/components/ui/Switch.vue'
import Tooltip from '@/components/ui/Tooltip.vue'
import { use_async_action } from '@/composables/use_async_action'
import { http } from '@/utils/http'

const ENDPOINT = '/api/commands'
const { t, locale } = useI18n()
const { run, busy: saving } = use_async_action()
const { run: run_load, busy: loading } = use_async_action()
const snapshot = ref(null)
const search = ref('')

const visible_commands = computed(() => {
  const query = search.value.trim().toLowerCase()
  return (snapshot.value?.commands ?? []).filter((command) =>
    [command.name, command.extension_name, command.extension_id, ...command.aliases].some((value) =>
      value.toLowerCase().includes(query),
    ),
  )
})

async function load_commands() {
  if (loading.value) return
  await run_load(async () => {
    snapshot.value = await http.get(ENDPOINT)
  }, t('commands.fetch_failed'))
}

async function set_enabled(command, enabled) {
  if (saving.value || !command.editable || snapshot.value?.load_failed) return
  await run(async () => {
    const updated = await http.patch(`${ENDPOINT}/${encodeURIComponent(command.id)}`, { enabled })
    const current = snapshot.value.commands.find((item) => item.id === command.id)
    if (current) current.enabled = updated.enabled
  })
}

watch(locale, load_commands, { immediate: true })
</script>

<template>
  <section class="registered-commands">
    <div class="card">
      <div class="table-toolbar">
        <div class="search-box">
          <Icon icon="lucide:search" width="15" class="search-icon" aria-hidden="true" />
          <Input
            v-model="search"
            type="search"
            :aria-label="t('commands.search')"
            :placeholder="t('commands.search')"
          />
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon-only
          :disabled="loading || saving"
          :aria-label="t('commands.refresh')"
          :title="t('commands.refresh')"
          @click="load_commands"
        >
          <Icon icon="lucide:refresh-cw" width="15" :class="{ spinning: loading }" />
        </Button>
      </div>

      <p v-if="snapshot?.load_failed" class="configuration-error" role="alert">
        <Icon icon="lucide:triangle-alert" width="16" aria-hidden="true" />
        <span>{{ t('commands.load_failed') }}</span>
      </p>

      <div v-if="loading && !snapshot" class="loading-block" role="status">
        <Spinner :size="18" />
        {{ t('common.loading') }}
      </div>
      <EmptyState
        v-else-if="!snapshot"
        icon="lucide:square-terminal"
        :title="t('commands.fetch_failed')"
      />
      <EmptyState
        v-else-if="!visible_commands.length"
        icon="lucide:square-terminal"
        :title="search.trim() ? t('commands.no_results') : t('commands.empty')"
      />
      <div
        v-else
        class="table-scroll"
        role="region"
        :aria-label="t('commands.registered')"
        tabindex="0"
      >
        <table class="ui-table command-table" :aria-label="t('commands.registered')">
          <thead>
            <tr>
              <th scope="col">{{ t('commands.command') }}</th>
              <th scope="col">{{ t('commands.source') }}</th>
              <th scope="col">{{ t('commands.enabled') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="command in visible_commands" :key="command.id">
              <td>
                <div class="command-name">
                  <code>{{ command.name }}</code>
                  <Badge v-if="command.builtin" variant="neutral">
                    {{ t('commands.builtin_badge') }}
                  </Badge>
                </div>
                <span v-if="command.aliases.length" class="command-detail">
                  {{ t('commands.aliases', { aliases: command.aliases.join(', ') }) }}
                </span>
                <span v-if="command.description" class="command-detail">
                  {{ command.description }}
                </span>
              </td>
              <td>
                <RouterLink
                  v-if="command.extension_id"
                  class="source-link"
                  :to="{ name: 'ExtensionsView', query: { extension: command.extension_id } }"
                >
                  {{ command.extension_name }}
                  <Icon icon="lucide:arrow-up-right" width="12" aria-hidden="true" />
                </RouterLink>
                <template v-else>{{ command.extension_name }}</template>
                <code
                  v-if="command.extension_id && command.extension_id !== command.extension_name"
                  class="command-detail"
                >
                  {{ command.extension_id }}
                </code>
              </td>
              <td>
                <div class="command-controls">
                  <Switch
                    :model-value="command.enabled"
                    :disabled="saving || loading || snapshot.load_failed || !command.editable"
                    :aria-label="
                      t('commands.toggle', { name: command.name, source: command.extension_name })
                    "
                    @update:model-value="set_enabled(command, $event)"
                  />
                  <Tooltip v-if="command.builtin" :text="t('commands.builtin_help')" open-on-click>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      icon-only
                      :aria-label="t('commands.builtin_help_label', { name: command.name })"
                    >
                      <Icon icon="lucide:circle-help" width="15" aria-hidden="true" />
                    </Button>
                  </Tooltip>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<style scoped>
.registered-commands {
  display: grid;
  min-width: 0;
  gap: var(--space-3);
}

.table-toolbar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-4) var(--space-5);
  border-bottom: 1px solid var(--border);
}

.search-box {
  position: relative;
  width: min(100%, 20rem);
}

.search-box .search-icon {
  position: absolute;
  left: var(--space-3);
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted);
  pointer-events: none;
}

.search-box :deep(.ui-input) {
  padding-left: var(--space-8);
}

.configuration-error {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--border);
  background: var(--warning-soft);
  color: var(--text);
  font-size: var(--text-sm);
  overflow-wrap: anywhere;
}

.configuration-error :deep(svg) {
  flex-shrink: 0;
  margin-block-start: 0.125em;
  color: var(--warning);
}

.table-scroll {
  max-height: 65vh;
  overflow: auto;
}

.command-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
}

.command-name {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.command-name code {
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text);
}

.command-detail {
  display: block;
  margin-block-start: var(--space-1);
  color: var(--text-muted);
  font-size: var(--text-xs);
  overflow-wrap: anywhere;
}

.source-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  color: var(--accent);
}

.source-link:hover {
  text-decoration: underline;
  text-underline-offset: 0.15em;
}

.command-controls {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}
</style>
