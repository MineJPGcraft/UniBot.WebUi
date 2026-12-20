<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import ConfigGroupNav from '@/components/config/ConfigGroupNav.vue'

const props = defineProps({
  items: { type: Array, required: true },
  changedIds: { type: Set, default: () => new Set() },
  changedKeys: { type: Set, default: () => new Set() },
})
const model = defineModel({ type: String, default: '' })
const scroll_area = ref(null)
const scroll_container = ref(null)
const active_id = ref('')

function set_active(id) {
  active_id.value = id
  model.value = id
}

function find_scroll_container(element) {
  let parent = element?.parentElement
  while (parent) {
    const { overflowY } = getComputedStyle(parent)
    if (overflowY === 'auto' || overflowY === 'scroll') return parent
    parent = parent.parentElement
  }
  return null
}

function ensure_scroll_container() {
  if (!scroll_container.value && scroll_area.value) {
    scroll_container.value = find_scroll_container(scroll_area.value)
  }
  return scroll_container.value
}

function scroll_offset() {
  const card = scroll_area.value?.firstElementChild
  return card ? parseFloat(getComputedStyle(card).scrollMarginTop) || 0 : 0
}

function content_top() {
  const container = ensure_scroll_container()
  const top = container ? container.getBoundingClientRect().top : 0
  return top + scroll_offset()
}

function jump_to(id) {
  const index = props.items.findIndex((item) => item.id === id)
  const section = scroll_area.value?.children[index]
  if (!section) return
  const container = ensure_scroll_container()
  const delta = section.getBoundingClientRect().top - content_top()
  if (container) container.scrollTop += delta
  else window.scrollBy(0, delta)
  set_active(id)
}

function sync_visible_card() {
  const sections = Array.from(scroll_area.value?.children || [])
  if (!sections.length) return
  const container = ensure_scroll_container()
  const at_bottom =
    container && container.scrollHeight - container.clientHeight - container.scrollTop <= 2
  let visible_id = props.items[0]?.id || ''
  if (at_bottom) {
    visible_id = props.items[props.items.length - 1]?.id || visible_id
  } else {
    const top = content_top()
    for (const [index, section] of sections.entries()) {
      if (section.getBoundingClientRect().top > top + 1) break
      visible_id = props.items[index].id
    }
  }
  if (visible_id && visible_id !== active_id.value) set_active(visible_id)
}

watch(
  [scroll_area, model, () => props.items],
  () => {
    if (!scroll_area.value || !props.items.length) return
    const target = props.items.find((item) => item.id === model.value || item.name === model.value)
    const id = target?.id || props.items[0].id
    if (id === active_id.value && model.value === id) return
    if (target) jump_to(id)
    else set_active(id)
  },
  { flush: 'post' },
)

onMounted(() => {
  const container = ensure_scroll_container()
  container?.addEventListener('scroll', sync_visible_card, { passive: true })
})

onUnmounted(() => {
  scroll_container.value?.removeEventListener('scroll', sync_visible_card)
})
</script>

<template>
  <div class="config-layout">
    <ConfigGroupNav
      v-if="items.length"
      :items="items"
      :active-id="active_id"
      :changed-ids="changedIds"
      :changed-keys="changedKeys"
      @select="jump_to"
    />
    <div ref="scroll_area" class="config-cards">
      <div v-for="item in items" :key="item.id" class="config-card">
        <slot :item="item" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.config-layout {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: var(--space-5);
  align-items: start;
}

.config-cards {
  grid-column: -2;
  min-width: 0;
}

.config-card {
  scroll-margin-top: var(--space-4);
}

.config-card + .config-card {
  margin-top: var(--space-4);
}

@media (max-width: 900px) {
  .config-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }

  .config-cards {
    grid-row: 2;
  }
}
</style>
