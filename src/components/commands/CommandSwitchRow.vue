<script setup>
import Switch from '@/components/ui/Switch.vue'

defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  hint: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})

const enabled = defineModel({ type: Boolean, default: false })
</script>

<template>
  <div class="switch-row">
    <div class="switch-text">
      <label class="switch-label" :for="id">{{ label }}</label>
      <p v-if="hint" :id="id + '-hint'" class="form-hint">{{ hint }}</p>
    </div>
    <Switch
      :id="id"
      v-model="enabled"
      :disabled="disabled"
      :aria-describedby="hint ? id + '-hint' : undefined"
    />
  </div>
</template>

<style scoped>
.switch-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3);
}

.switch-row + .switch-row {
  border-top: 1px solid var(--border);
}

.switch-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.switch-label {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--text);
  cursor: pointer;
}

.switch-row :deep(.ui-switch) {
  margin-top: 1px;
}
</style>
