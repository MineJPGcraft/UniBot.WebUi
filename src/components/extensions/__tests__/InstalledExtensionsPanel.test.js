import { useAuthStore } from '@/stores/auth'
import { flushPromises, mount } from '@vue/test-utils'
import { TooltipProvider } from 'reka-ui'
import { createPinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import InstalledExtensionsPanel from '@/components/extensions/InstalledExtensionsPanel.vue'
import { http } from '@/utils/http'

vi.mock('@/utils/http', () => ({ http: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }))
vi.mock('@/i18n', () => ({ t_global: (key) => key }))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    locale: { value: 'zh' },
    t: (key) => key,
  }),
}))

beforeEach(() => {
  vi.clearAllMocks()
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
    global: { plugins: [createPinia()], stubs: { Icon: true } },
  })
  await flushPromises()

  const cards = wrapper.findAll('.extension-card')
  expect(cards).toHaveLength(2)
  const help = cards[0].get('[aria-label="extensions.installed_builtin_help_label"]')
  expect(cards[1].find('[aria-label="extensions.installed_builtin_help_label"]').exists()).toBe(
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
  const pinia = createPinia()
  useAuthStore(pinia).user = { role: 'admin' }
  const item = {
    id: 'Sample',
    name: 'Sample',
    state: 'enabled',
    types: ['command'],
    config_schema: { properties: { entries: { type: 'array' } } },
  }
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
  const wrapper = mount(() => h(TooltipProvider, () => h(InstalledExtensionsPanel)), {
    global: {
      plugins: [pinia],
      stubs: {
        Icon: true,
        ExtensionConfigDialog: {
          name: 'ExtensionConfigDialog',
          props: ['schema', 'values', 'loading'],
          emits: ['save'],
          template: '<div />',
        },
      },
    },
  })
  const dialog = () => wrapper.getComponent({ name: 'ExtensionConfigDialog' })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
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
    dialog().vm.$emit('save', { entries: [] })
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(http.patch).not.toHaveBeenCalled()
    dialog().vm.$emit('save', { entries: [] })
    await flushPromises()
    expect(http.patch).toHaveBeenCalledExactlyOnceWith('/api/extensions/Sample/config', {
      entries: [],
    })
  } finally {
    confirm.mockRestore()
    wrapper.unmount()
  }
})
