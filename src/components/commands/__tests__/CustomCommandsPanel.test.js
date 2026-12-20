import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import CustomCommandsPanel from '@/components/commands/CustomCommandsPanel.vue'
import { http } from '@/utils/http'

vi.mock('@/utils/http', () => ({ http: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }))
const { toast_error } = vi.hoisted(() => ({ toast_error: vi.fn() }))
vi.mock('@/composables/use_toast', () => ({
  use_toast: () => ({ success: vi.fn(), error: toast_error }),
}))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))

function find_button(wrapper, text) {
  return wrapper.findAll('button').find((button) => button.text().includes(text))
}

async function set_command(wrapper, text) {
  const surface = wrapper.get('[id$="-command"]')
  surface.element.textContent = text
  await surface.trigger('input')
  return surface
}

beforeEach(() => {
  vi.clearAllMocks()
})

it('以指令列表和编辑卡片管理指令，插入占位符并保存配置', async () => {
  http.get.mockResolvedValue({
    revision: 2,
    load_failed: false,
    commands: [],
    server_ids: ['survival'],
  })
  const wrapper = mount(CustomCommandsPanel, { global: { stubs: { Icon: true } } })
  await flushPromises()
  expect(wrapper.text()).toContain('custom_commands.empty')

  await find_button(wrapper, 'custom_commands.add').trigger('click')
  expect(wrapper.get('datalist option').element.value).toBe('survival')
  expect(wrapper.get('.command-list').exists()).toBe(true)
  const command_row = wrapper.get('.command-row')
  expect(command_row.get('[role=switch]').attributes('aria-checked')).toBe('true')
  await command_row.get('[role=switch]').trigger('click')
  expect(command_row.get('[role=switch]').attributes('aria-checked')).toBe('false')
  expect(
    wrapper
      .get('.command-card')
      .findAll('[role=switch]')
      .map((item) => item.attributes('aria-checked')),
  ).toEqual(['true', 'false', 'false'])

  await wrapper.get('input[id$="-name"]').setValue('online')
  await wrapper.get('input[id$="-description"]').setValue('Show online players')
  await wrapper.get('input[id$="-server"]').setValue('survival')
  await find_button(wrapper, 'custom_commands.add_parameter').trigger('click')
  await wrapper.get('.parameter-row input').setValue('note')
  const command_surface = await set_command(wrapper, 'say ')
  const [command_editor, reply_editor] = wrapper.findAll('.value-editor')
  const command_palette = command_editor.findAll('.ph-tag--palette')
  expect(command_palette.map((item) => item.text())).toEqual(['{sender_player}', '{note}'])
  await command_palette[1].trigger('click')
  expect(command_surface.text()).toBe('say {note}')

  const surface = reply_editor.get('.value-surface')
  expect(surface.findAll('[data-placeholder]').map((item) => item.text())).toEqual(['{response}'])
  expect(surface.get('[data-placeholder="response"]').attributes('draggable')).toBe('true')
  const palette = reply_editor.findAll('.ph-tag--palette')
  expect(palette.map((item) => item.text())).toEqual([
    '{sender_player}',
    '{server}',
    '{response}',
    '{note}',
  ])
  expect(palette.every((item) => item.attributes('draggable') === 'true')).toBe(true)

  const transfer = {
    setData: vi.fn(),
    setDragImage: vi.fn(),
    effectAllowed: '',
    dropEffect: '',
  }
  const drag_source = palette.find((item) => item.text().includes('{server}'))
  const drag_start = new Event('dragstart', { bubbles: true, cancelable: true })
  Object.defineProperty(drag_start, 'dataTransfer', { value: transfer })
  drag_source.element.dispatchEvent(drag_start)
  document.caretPositionFromPoint = vi.fn(() => ({
    offsetNode: surface.element,
    offset: 1,
  }))
  const drop = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(drop, 'clientX', { value: 0 })
  Object.defineProperty(drop, 'clientY', { value: 0 })
  Object.defineProperty(drop, 'dataTransfer', { value: transfer })
  surface.element.dispatchEvent(drop)
  delete document.caretPositionFromPoint
  await flushPromises()
  expect(surface.text()).toBe('{response}{server}')
  await wrapper.get('[id$="-admin"]').trigger('click')
  await wrapper.get('[id$="-binding"]').trigger('click')
  await flushPromises()

  const commands = [
    {
      name: 'online',
      description: 'Show online players',
      enabled: false,
      admin_only: false,
      require_binding: true,
      parameters: ['note'],
      action: {
        type: 'minecraft_command',
        server: 'survival',
        command: 'say {note}',
        reply: '{response}{server}',
      },
    },
  ]
  http.put.mockResolvedValue({ revision: 3, load_failed: false, commands })
  await find_button(wrapper, 'config_view.save_changes').trigger('click')
  await flushPromises()
  expect(http.put).toHaveBeenCalledWith('/api/commands/custom', {
    revision: 2,
    commands,
  })
  expect(find_button(wrapper, 'config_view.save_changes').element.disabled).toBe(true)

  await wrapper.get('.command-card button[title="custom_commands.remove_command"]').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('custom_commands.empty')
  wrapper.unmount()
})

it('可切换为向全部服务器发送指令', async () => {
  const initial = [
    {
      name: 'online',
      enabled: true,
      admin_only: true,
      action: {
        type: 'minecraft_command',
        server: 'survival',
        command: 'list',
        reply: '{response}',
      },
    },
  ]
  http.get.mockResolvedValue({
    revision: 2,
    load_failed: false,
    commands: initial,
    server_ids: ['survival'],
  })
  const wrapper = mount(CustomCommandsPanel, { global: { stubs: { Icon: true } } })
  await flushPromises()
  expect(wrapper.get('.command-item-server').text()).toBe('survival')
  const all_servers_switch = wrapper.get('[id$="-all-servers"]')
  expect(all_servers_switch.attributes('aria-checked')).toBe('false')

  await all_servers_switch.trigger('click')
  await flushPromises()
  expect(wrapper.find('input[id$="-server"]').exists()).toBe(false)
  expect(wrapper.get('.command-item-server').text()).toBe('custom_commands.all_servers')
  expect(wrapper.get('.command-heading .form-hint').text()).toBe('custom_commands.all_servers')

  const commands = [
    {
      ...initial[0],
      require_binding: false,
      parameters: [],
      action: { ...initial[0].action, server: '*' },
    },
  ]
  http.put.mockResolvedValue({ revision: 3, load_failed: false, commands })
  await find_button(wrapper, 'config_view.save_changes').trigger('click')
  await flushPromises()
  expect(http.put).toHaveBeenCalledWith('/api/commands/custom', {
    revision: 2,
    commands,
  })
  wrapper.unmount()
})

it('保存校验失败时通过 Toast 提示并保留草稿', async () => {
  http.get.mockResolvedValue({
    revision: 2,
    load_failed: false,
    commands: [],
    server_ids: ['survival'],
  })
  const wrapper = mount(CustomCommandsPanel, { global: { stubs: { Icon: true } } })
  await flushPromises()
  await find_button(wrapper, 'custom_commands.add').trigger('click')
  await wrapper.get('input[id$="-name"]').setValue('online')
  await wrapper.get('input[id$="-server"]').setValue('survival')
  await set_command(wrapper, 'list')
  const error = Object.assign(
    new Error('[{"loc":["body","commands",0,"action","reply"],"msg":"bad"}]'),
    {
      code: 422,
    },
  )
  http.put.mockRejectedValue(error)
  await find_button(wrapper, 'config_view.save_changes').trigger('click')
  await flushPromises()
  expect(toast_error).toHaveBeenCalledWith('custom_commands.invalid_command_field')
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
  expect(wrapper.get('input[id$="-name"]').element.value).toBe('online')
  wrapper.unmount()
})

it('仅为必填字段显示红色星号，保存前不显示错误', async () => {
  http.get.mockResolvedValue({ revision: 2, commands: [], server_ids: ['survival'] })
  const wrapper = mount(CustomCommandsPanel, { global: { stubs: { Icon: true } } })
  try {
    await flushPromises()
    await find_button(wrapper, 'custom_commands.add').trigger('click')
    expect(wrapper.findAll('label .required-mark')).toHaveLength(4)
    expect(wrapper.get('label[for$="-description"]').find('.required-mark').exists()).toBe(false)
    await find_button(wrapper, 'custom_commands.add_parameter').trigger('click')
    expect(wrapper.get('.parameter-row label .required-mark').text()).toBe('*')
    await wrapper.get('[id$="-all-servers"]').trigger('click')
    expect(wrapper.find('label[for$="-server"]').exists()).toBe(false)
    expect(toast_error).not.toHaveBeenCalled()
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})

it('删除中间参数时保留其余参数的顺序与变量', async () => {
  http.get.mockResolvedValue({
    revision: 2,
    load_failed: false,
    server_ids: ['survival'],
    commands: [
      {
        name: 'give',
        description: '',
        enabled: true,
        admin_only: true,
        require_binding: false,
        parameters: ['alpha', 'beta', 'gamma'],
        action: {
          type: 'minecraft_command',
          server: 'survival',
          command: 'give',
          reply: '{response}',
        },
      },
    ],
  })
  const wrapper = mount(CustomCommandsPanel, { global: { stubs: { Icon: true } } })
  try {
    await flushPromises()
    expect(wrapper.findAll('.parameter-row')).toHaveLength(3)
    await wrapper.findAll('.parameter-row')[1].get('button').trigger('click')
    expect(wrapper.findAll('.parameter-row input').map((input) => input.element.value)).toEqual([
      'alpha',
      'gamma',
    ])
    const reply_editor = wrapper.findAll('.value-editor')[1]
    expect(reply_editor.findAll('.ph-tag--palette').map((item) => item.text())).toEqual([
      '{sender_player}',
      '{server}',
      '{response}',
      '{alpha}',
      '{gamma}',
    ])
  } finally {
    wrapper.unmount()
  }
})
