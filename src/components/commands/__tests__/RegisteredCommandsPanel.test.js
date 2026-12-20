import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { ref } from 'vue'
import RegisteredCommandsPanel from '@/components/commands/RegisteredCommandsPanel.vue'
import { http } from '@/utils/http'

const { show_error } = vi.hoisted(() => ({ show_error: vi.fn() }))
vi.mock('@/utils/http', () => ({ http: { get: vi.fn(), patch: vi.fn() } }))
vi.mock('@/composables/use_toast', () => ({ use_toast: () => ({ error: show_error }) }))
vi.mock('@/i18n', () => ({ t_global: (key) => key }))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({ locale: ref('zh'), t: (key) => key }),
}))

it('显示来源扩展、按别名筛选，并在保存成功后更新指令开关', async () => {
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
        editable: true,
      },
    ],
  })
  const wrapper = mount(RegisteredCommandsPanel, { global: { stubs: { Icon: true } } })
  await flushPromises()
  expect(wrapper.findAll('tbody tr')).toHaveLength(2)
  await wrapper.get('[type=search]').setValue('forecast')
  expect(wrapper.findAll('tbody tr')).toHaveLength(1)
  expect(wrapper.get('tbody').text()).toContain('天气查询')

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
