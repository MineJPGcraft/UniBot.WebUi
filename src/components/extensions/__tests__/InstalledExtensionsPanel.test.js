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
