<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/components/ui/Button.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import Input from '@/components/ui/Input.vue'
import Spinner from '@/components/ui/Spinner.vue'
import Switch from '@/components/ui/Switch.vue'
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
  if (saving.value) return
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
    <div class="commands-toolbar">
      <Input
        v-model="search"
        class="command-search"
        type="search"
        :aria-label="t('commands.search')"
        :placeholder="t('commands.search')"
      />
      <Button variant="secondary" size="sm" :disabled="loading || saving" @click="load_commands">
        {{ t('commands.refresh') }}
      </Button>
    </div>

    <p v-if="snapshot?.load_failed" class="configuration-error" role="alert">
      {{ t('commands.load_failed') }}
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
      class="card command-table-wrapper"
      role="region"
      :aria-label="t('commands.registered')"
      tabindex="0"
    >
      <table class="command-table" :aria-label="t('commands.registered')">
        <thead>
          <tr>
            <th scope="col">{{ t('commands.command') }}</th>
            <th scope="col">{{ t('commands.source') }}</th>
            <th scope="col">{{ t('commands.enabled') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="command in visible_commands" :key="command.id">
            <th scope="row">
              <code>{{ command.name }}</code>
              <span v-if="command.aliases.length" class="command-detail">
                {{ t('commands.aliases', { aliases: command.aliases.join(', ') }) }}
              </span>
              <span v-if="command.description" class="command-detail">{{
                command.description
              }}</span>
            </th>
            <td>
              {{ command.extension_name }}
              <code v-if="command.extension_id !== command.extension_name" class="command-detail">
                {{ command.extension_id }}
              </code>
            </td>
            <td>
              <Switch
                :model-value="command.enabled"
                :disabled="saving || loading || snapshot.load_failed || !command.editable"
                :aria-label="
                  t('commands.toggle', { name: command.name, source: command.extension_name })
                "
                @update:model-value="set_enabled(command, $event)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.registered-commands {
  display: grid;
  min-width: 0;
  gap: var(--space-3);
}

.commands-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.command-search {
  width: min(100%, 22rem);
}

.command-table-wrapper {
  max-height: 65vh;
  overflow: auto;
  padding: 0;
}

.command-table {
  width: 100%;
  border-spacing: 0;
  font-size: var(--text-sm);
}

.command-table thead {
  position: sticky;
  z-index: 1;
  top: 0;
}

.command-table :is(th, td) {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--border);
  text-align: start;
  vertical-align: top;
  overflow-wrap: anywhere;
}

.command-table th {
  background: var(--surface);
}

.command-table th[scope='row'] {
  position: sticky;
  inset-inline-start: 0;
  width: 55%;
  min-width: 8rem;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.command-table tr:last-child td,
.command-table tr:last-child th[scope='row'] {
  border-bottom: 0;
}

.command-detail {
  display: block;
  margin-block-start: var(--space-1);
  color: var(--text-muted);
  font-weight: 400;
  overflow-wrap: anywhere;
}

.configuration-error {
  color: var(--danger);
}
</style>
