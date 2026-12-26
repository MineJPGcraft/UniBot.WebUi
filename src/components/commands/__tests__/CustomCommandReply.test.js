import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import CustomCommandsPanel from '@/components/commands/CustomCommandsPanel.vue'
import i18n from '@/i18n'
import { http } from '@/utils/http'

vi.mock('@/utils/http', () => ({ http: { get: vi.fn(), put: vi.fn() } }))

function mount_panel(action) {
  http.get.mockResolvedValue({
    revision: 1,
    commands: [{ name: 'online', enabled: true, parameters: ['note'], action }],
  })
  return mount(CustomCommandsPanel, {
    global: { plugins: [createPinia(), i18n], stubs: { Icon: true, Dialog: true } },
  })
}

it('多服模式只在重复区提供服务器变量，切换时保留草稿并保存三段回复', async () => {
  const action = { server: 'survival', command: 'list', reply: '{response}' }
  const wrapper = mount_panel(action)
  try {
    await flushPromises()
    const toggle = wrapper.get('[id$="-all-servers"]')
    expect(wrapper.find('.reply-preview').exists()).toBe(false)
    await toggle.trigger('click')

    const editors = wrapper.findAll('.reply-section .value-editor')
    const shared = ['{sender_player}', '{note}']
    expect(editors.map((editor) => editor.findAll('button').map((tag) => tag.text()))).toEqual([
      shared,
      ['{sender_player}', '{server}', '{response}', '{note}'],
      shared,
    ])
    await editors[0].get('button').trigger('click')
    await wrapper.get('.repeat-row .label-row button').trigger('click')
    await editors[2].findAll('button')[1].trigger('click')
    const preview = 'Steve\n[survival] 3 人在线\n[creative] 5 人在线\n‹note›'
    expect(wrapper.get('.reply-preview p').text()).toBe(preview)
    await toggle.trigger('click')
    expect(wrapper.get('input[id$="-server"]').element.value).toBe('survival')
    expect(wrapper.find('.reply-preview').exists()).toBe(false)
    await toggle.trigger('click')
    expect(wrapper.get('.reply-preview p').text()).toBe(preview)

    const saved_action = {
      ...action,
      server: '*',
      reply_header: '{sender_player}',
      reply: '[{server}] {response}',
      reply_footer: '{note}',
    }
    const commands = [expect.objectContaining({ action: saved_action })]
    http.put.mockImplementation(async (_, body) => ({ ...body, revision: 2 }))
    await wrapper.get('.tab-actions .ui-button--primary').trigger('click')
    await flushPromises()
    expect(http.put).toHaveBeenCalledWith('/api/commands/custom', { revision: 1, commands })
    expect(wrapper.get('.reply-preview p').text()).toBe(preview)
    expect(wrapper.get('.tab-actions .ui-button--primary').element.disabled).toBe(true)
  } finally {
    wrapper.unmount()
  }
})

it('已保存的多服模板正确预览转义大括号，撤销后恢复原文', async () => {
  const wrapper = mount_panel({
    server: '*',
    command: 'list',
    reply: '{{server}} {server}',
    reply_header: '  ',
    reply_footer: '<b>End</b>',
  })
  try {
    await flushPromises()
    const expected = '{server} survival\n{server} creative\n<b>End</b>'
    expect(wrapper.get('.reply-preview p').text()).toBe(expected)
    expect(wrapper.find('.reply-preview b').exists()).toBe(false)
    expect(wrapper.find('.repeat-row .label-row button').exists()).toBe(false)
    const footer = wrapper.get('[id$="-reply_footer"]')
    footer.element.textContent = ''
    await footer.trigger('input')
    expect(wrapper.get('.reply-preview p').text()).toBe('{server} survival\n{server} creative')
    await wrapper.get('.tab-actions .ui-button--ghost').trigger('click')
    expect(wrapper.get('.reply-preview p').text()).toBe(expected)
  } finally {
    wrapper.unmount()
  }
})
