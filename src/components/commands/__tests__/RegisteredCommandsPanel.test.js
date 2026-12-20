import { flushPromises, mount } from '@vue/test-utils'
import { TooltipProvider } from 'reka-ui'
import { beforeEach, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import RegisteredCommandsPanel from '@/components/commands/RegisteredCommandsPanel.vue'
import { http } from '@/utils/http'

const { show_error } = vi.hoisted(() => ({ show_error: vi.fn() }))
vi.mock('@/utils/http', () => ({ http: { get: vi.fn(), patch: vi.fn() } }))
vi.mock('@/composables/use_toast', () => ({ use_toast: () => ({ error: show_error }) }))
vi.mock('@/i18n', () => ({ t_global: (key) => key }))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({ locale: ref('zh'), t: (key) => key }),
}))

beforeEach(() => {
  vi.clearAllMocks()
})

it('显示并跳转到来源扩展，保护内置指令，并允许切换扩展指令', async () => {
  http.get.mockResolvedValue({
    load_failed: false,
    commands: [
      {
        id: 'extension:Weather:weather',
        name: 'weather',
        aliases: ['forecast'],
        extension_id: 'Weather',
        extension_name: '天气查询',
        enabled: true,
        editable: true,
      },
      {
        id: 'builtin:help',
        name: 'help',
        aliases: [],
        extension_id: 'Help',
        extension_name: '指令帮助',
        enabled: true,
        builtin: true,
        editable: false,
      },
    ],
  })
  const router = createRouter({
    history: createMemoryHistory('/webui/'),
    routes: [
      { path: '/commands', component: RegisteredCommandsPanel },
      { path: '/extensions', name: 'ExtensionsView', component: { render: () => null } },
    ],
  })
  await router.push('/commands')
  const wrapper = mount(() => h(TooltipProvider, () => h(RegisteredCommandsPanel)), {
    attachTo: document.body,
    global: { plugins: [router], stubs: { Icon: true } },
  })
  await flushPromises()
  const rows = wrapper.findAll('tbody tr')
  expect(rows).toHaveLength(2)
  expect(rows[1].text()).toContain('commands.builtin_badge')
  expect(rows[0].text()).not.toContain('commands.builtin_badge')
  const builtin_toggle = rows[1].get('[role=switch]')
  expect(builtin_toggle.attributes('disabled')).toBeDefined()
  await builtin_toggle.trigger('click')
  expect(http.patch).not.toHaveBeenCalled()
  const help = rows[1].get('[aria-label="commands.builtin_help_label"]')
  await help.trigger('click')
  expect(help.attributes('aria-expanded')).toBe('true')
  expect(document.querySelector('[role=tooltip]').textContent).toContain('commands.builtin_help')

  const source = rows[1].get('a')
  expect(source.attributes('href')).toBe('/webui/extensions?extension=Help')
  await source.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.extension).toBe('Help')

  await wrapper.get('[type=search]').setValue('forecast')
  expect(wrapper.findAll('tbody tr')).toHaveLength(1)
  expect(wrapper.get('tbody').text()).toContain('天气查询')
  expect(wrapper.find('[aria-label="commands.builtin_help_label"]').exists()).toBe(false)

  const toggle = wrapper.get('[role=switch]')
  http.patch.mockRejectedValueOnce(new Error('保存失败'))
  await toggle.trigger('click')
  await flushPromises()
  expect(show_error).toHaveBeenCalledWith('保存失败')
  expect(toggle.attributes('aria-checked')).toBe('true')

  http.patch.mockResolvedValueOnce({ enabled: false })
  await toggle.trigger('click')
  await flushPromises()
  expect(http.patch).toHaveBeenLastCalledWith('/api/commands/extension%3AWeather%3Aweather', {
    enabled: false,
  })
  expect(toggle.attributes('aria-checked')).toBe('false')
  wrapper.unmount()
})

it('配置读取失败时显示告警并禁用指令开关', async () => {
  http.get.mockResolvedValue({
    load_failed: true,
    commands: [
      {
        id: 'extension:Weather:weather',
        name: 'weather',
        aliases: [],
        extension_id: 'Weather',
        extension_name: '天气查询',
        enabled: true,
        editable: true,
      },
    ],
  })
  const router = createRouter({
    history: createMemoryHistory('/webui/'),
    routes: [
      { path: '/commands', component: RegisteredCommandsPanel },
      { path: '/extensions', name: 'ExtensionsView', component: { render: () => null } },
    ],
  })
  await router.push('/commands')
  const wrapper = mount(RegisteredCommandsPanel, {
    global: { plugins: [router], stubs: { Icon: true } },
  })
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('commands.load_failed')
  const toggle = wrapper.get('[role=switch]')
  expect(toggle.attributes('disabled')).toBeDefined()
  await toggle.trigger('click')
  expect(http.patch).not.toHaveBeenCalled()
  wrapper.unmount()
})
