import { useAuthStore } from '@/stores/auth'
import { flushPromises, mount } from '@vue/test-utils'
import { TooltipProvider } from 'reka-ui'
import { createPinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import InstalledExtensionsPanel from '@/components/extensions/InstalledExtensionsPanel.vue'
import SchemaField from '@/components/ui/SchemaField.vue'
import { http } from '@/utils/http'

vi.mock('@/utils/http', () => ({ http: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))
const { toast_error, toast_success } = vi.hoisted(() => ({
  toast_error: vi.fn(),
  toast_success: vi.fn(),
}))
vi.mock('@/composables/use_toast', () => ({
  use_toast: () => ({
    success: toast_success,
    error: toast_error,
    info: vi.fn(),
  }),
}))
vi.mock('@/i18n', () => ({ t_global: (key) => key }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    locale: { value: 'zh' },
    t: (key, params) => (params ? `${key} ${Object.values(params).join(' ')}` : key),
  }),
}))

const DialogStub = {
  name: 'Dialog',
  props: {
    modelValue: Boolean,
    title: String,
    description: String,
    confirmText: String,
    cancelText: String,
    confirmVariant: String,
    loading: Boolean,
    hideFooter: Boolean,
  },
  emits: ['update:modelValue', 'confirm'],
  template: `
    <div v-if="modelValue" role="dialog" :data-variant="confirmVariant">
      <span class="dialog-title">{{ title }}</span>
      <span class="dialog-description">{{ description }}</span>
      <slot />
      <button v-if="!hideFooter" class="dialog-cancel" @click="$emit('update:modelValue', false)">
        {{ cancelText }}
      </button>
      <button v-if="!hideFooter" class="dialog-confirm" @click="$emit('confirm')">
        {{ confirmText }}
      </button>
    </div>
  `,
}

const ConfigDialogStub = {
  name: 'ExtensionConfigDialog',
  props: ['modelValue', 'extension', 'schema', 'values', 'loading', 'saving'],
  emits: ['update:modelValue', 'save'],
  template: '<div />',
}

function mount_panel({ stub_config_dialog = true } = {}) {
  const pinia = createPinia()
  useAuthStore(pinia).user = { role: 'admin' }
  return mount(() => h(TooltipProvider, () => h(InstalledExtensionsPanel)), {
    global: {
      plugins: [pinia],
      stubs: {
        Icon: true,
        Dialog: DialogStub,
        ...(stub_config_dialog ? { ExtensionConfigDialog: ConfigDialogStub } : {}),
      },
    },
  })
}

function find_button(wrapper, text) {
  return wrapper.findAll('button').find((button) => button.text().includes(text))
}

function sample_item(overrides = {}) {
  return {
    id: 'Sample',
    name: 'Sample',
    state: 'enabled',
    types: ['command'],
    config_schema: {
      type: 'object',
      properties: { entries: { type: 'array', title: 'Entries', items: { type: 'string' } } },
    },
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  http.patch.mockResolvedValue(undefined)
})

it('为内置扩展显示启停说明问号，禁用提示随点击展示', async () => {
  http.get.mockResolvedValue([
    {
      id: 'Servers',
      name: 'Minecraft 服务器服务',
      version: '1.0.0',
      description: '',
      types: ['api'],
      state: 'enabled',
      builtin: true,
    },
    {
      id: 'Weather',
      name: '天气',
      version: '2.0.0',
      description: '',
      types: ['command'],
      state: 'enabled',
      builtin: false,
    },
  ])

  const wrapper = mount(() => h(TooltipProvider, () => h(InstalledExtensionsPanel)), {
    attachTo: document.body,
    global: { plugins: [createPinia()], stubs: { Icon: true, Dialog: DialogStub } },
  })
  await flushPromises()

  const cards = wrapper.findAll('.extension-card')
  expect(cards).toHaveLength(2)
  const help = cards[0].get('[aria-label^="extensions.installed_builtin_help_label"]')
  expect(cards[1].find('[aria-label^="extensions.installed_builtin_help_label"]').exists()).toBe(
    false,
  )

  await help.trigger('click')
  expect(help.attributes('aria-expanded')).toBe('true')
  expect(document.querySelector('[role=tooltip]').textContent).toContain(
    'extensions.installed_builtin_help',
  )

  wrapper.unmount()
})

it.each(['detail', 'values'])('等待同轮配置与详情后再启用保存，先返回 %s', async (first) => {
  const item = sample_item()
  const values = { entries: ['one'] }
  let finish
  const pending = new Promise((resolve) => {
    finish = resolve
  })
  http.get.mockImplementation((url) => {
    if (url === '/api/extensions') return Promise.resolve([item])
    if (url.endsWith('/config')) return first === 'values' ? Promise.resolve(values) : pending
    return first === 'detail' ? Promise.resolve(item) : pending
  })
  const wrapper = mount_panel()
  const dialog = () => wrapper.getComponent({ name: 'ExtensionConfigDialog' })
  try {
    await flushPromises()
    await wrapper.get('[title="extensions.installed_config_action"]').trigger('click')
    await flushPromises()
    expect(dialog().props('loading')).toBe(true)
    expect(dialog().props('schema')).toBeUndefined()
    dialog().vm.$emit('save', { entries: [] })
    expect(http.patch).not.toHaveBeenCalled()
    finish(first === 'detail' ? values : item)
    await flushPromises()
    expect(dialog().props('loading')).toBe(false)
    expect(dialog().props('values')).toEqual(values)
    expect(wrapper.find('[data-variant="danger"]').exists()).toBe(false)

    dialog().vm.$emit('save', { entries: [] })
    await flushPromises()
    expect(http.patch).not.toHaveBeenCalled()
    const clear = () => wrapper.get('[data-variant="danger"]')
    expect(clear().get('.dialog-title').text()).toBe('extensions.config_clear_title')
    expect(clear().get('.dialog-description').text()).toContain('Entries')

    await clear().get('.dialog-cancel').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-variant="danger"]').exists()).toBe(false)
    expect(http.patch).not.toHaveBeenCalled()
    expect(dialog().props('modelValue')).toBe(true)

    dialog().vm.$emit('save', { entries: [] })
    await flushPromises()
    await wrapper.get('[data-variant="danger"] .dialog-confirm').trigger('click')
    await flushPromises()
    expect(http.patch).toHaveBeenCalledExactlyOnceWith('/api/extensions/Sample/config', {
      entries: [],
    })
    expect(dialog().props('modelValue')).toBe(false)
    expect(toast_success).toHaveBeenCalledWith('extensions.config_save_success Sample')
  } finally {
    wrapper.unmount()
  }
})

it('关闭重开后旧请求迟到不覆盖当前弹窗草稿', async () => {
  const item = sample_item()
  const fresh_item = sample_item({
    config_schema: {
      type: 'object',
      properties: { entries: { type: 'array', title: 'Entries v2', items: { type: 'string' } } },
    },
  })
  let finish_detail
  let finish_values
  const old_detail = new Promise((resolve) => {
    finish_detail = resolve
  })
  const old_values = new Promise((resolve) => {
    finish_values = resolve
  })
  const called = []
  http.get.mockImplementation((url) => {
    if (url === '/api/extensions') return Promise.resolve([item])
    called.push(url)
    const first_open = called.length <= 2
    if (url.endsWith('/config')) {
      return first_open ? old_values : Promise.resolve({ entries: ['new'] })
    }
    return first_open ? old_detail : Promise.resolve(fresh_item)
  })
  const wrapper = mount_panel()
  const dialog = () => wrapper.getComponent({ name: 'ExtensionConfigDialog' })
  try {
    await flushPromises()
    await wrapper.get('[title="extensions.installed_config_action"]').trigger('click')
    await flushPromises()
    expect(dialog().props('loading')).toBe(true)

    dialog().vm.$emit('update:modelValue', false)
    await flushPromises()
    await wrapper.get('[title="extensions.installed_config_action"]').trigger('click')
    await flushPromises()
    expect(dialog().props('values')).toEqual({ entries: ['new'] })
    expect(dialog().props('schema').properties.entries.title).toBe('Entries v2')

    finish_detail(item)
    finish_values({ entries: ['old'] })
    await flushPromises()
    expect(dialog().props('values')).toEqual({ entries: ['new'] })
    expect(dialog().props('schema').properties.entries.title).toBe('Entries v2')
    expect(toast_error).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})

it('单侧请求失败时关闭弹窗并提示错误', async () => {
  const item = sample_item()
  http.get.mockImplementation((url) => {
    if (url === '/api/extensions') return Promise.resolve([item])
    if (url.endsWith('/config')) return Promise.reject(new Error('503'))
    return Promise.resolve(item)
  })
  const wrapper = mount_panel()
  const dialog = () => wrapper.getComponent({ name: 'ExtensionConfigDialog' })
  try {
    await flushPromises()
    await wrapper.get('[title="extensions.installed_config_action"]').trigger('click')
    await flushPromises()
    expect(dialog().props('modelValue')).toBe(false)
    expect(dialog().props('values')).toBeUndefined()
    expect(toast_error).toHaveBeenCalledWith('503')
  } finally {
    wrapper.unmount()
  }
})

it('真实表单未编辑时禁用保存，清空非空列表经确认后才提交', async () => {
  const item = sample_item()
  const values = { entries: ['one', 'two'] }
  http.get.mockImplementation((url) => {
    if (url === '/api/extensions') return Promise.resolve([item])
    if (url.endsWith('/config')) return Promise.resolve(values)
    return Promise.resolve(item)
  })
  const wrapper = mount_panel({ stub_config_dialog: false })
  const dialog = () => wrapper.getComponent({ name: 'ExtensionConfigDialog' })
  try {
    await flushPromises()
    await wrapper.get('[title="extensions.installed_config_action"]').trigger('click')
    await flushPromises()
    expect(dialog().props('values')).toEqual(values)
    expect(find_button(wrapper, 'ui.form_save').attributes('disabled')).toBeDefined()

    wrapper.getComponent(SchemaField).vm.$emit('update:modelValue', [])
    await flushPromises()
    expect(find_button(wrapper, 'ui.form_save').attributes('disabled')).toBeUndefined()

    await find_button(wrapper, 'ui.form_save').trigger('click')
    await flushPromises()
    expect(http.patch).not.toHaveBeenCalled()
    const clear = () => wrapper.get('[data-variant="danger"]')
    expect(clear().get('.dialog-confirm').text()).toBe('extensions.config_clear_action')
    expect(clear().get('.dialog-description').text()).toContain('Entries')

    await clear().get('.dialog-cancel').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-variant="danger"]').exists()).toBe(false)
    expect(http.patch).not.toHaveBeenCalled()
    expect(dialog().props('modelValue')).toBe(true)

    await find_button(wrapper, 'ui.form_save').trigger('click')
    await flushPromises()
    await wrapper.get('[data-variant="danger"] .dialog-confirm').trigger('click')
    await flushPromises()
    expect(http.patch).toHaveBeenCalledExactlyOnceWith('/api/extensions/Sample/config', {
      entries: [],
    })
    expect(dialog().props('modelValue')).toBe(false)
  } finally {
    wrapper.unmount()
  }
})
