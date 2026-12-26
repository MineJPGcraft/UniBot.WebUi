<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CustomCommandsPanel from '@/components/commands/CustomCommandsPanel.vue'
import RegisteredCommandsPanel from '@/components/commands/RegisteredCommandsPanel.vue'
import Tabs from '@/components/ui/Tabs.vue'

const { t } = useI18n()
const active_tab = ref('registered')
const tabs = computed(() => [
  { value: 'registered', label: t('commands.registered'), icon: 'lucide:list' },
  { value: 'custom', label: t('custom_commands.title'), icon: 'lucide:square-terminal' },
])
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">{{ t('nav.commands') }}</h1>
        <p v-if="active_tab === 'custom'" class="page-desc">
          {{ t('custom_commands.description') }}
        </p>
      </div>
    </div>

    <Tabs v-model="active_tab" :tabs="tabs">
      <template #registered>
        <RegisteredCommandsPanel />
      </template>
      <template #custom>
        <CustomCommandsPanel />
      </template>
    </Tabs>
  </div>
</template>
