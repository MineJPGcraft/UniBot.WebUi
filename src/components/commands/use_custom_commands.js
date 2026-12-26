import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { use_toast } from '@/composables/use_toast'
import { http } from '@/utils/http'

export const ALL_SERVERS = '*'
export const SENDER_PLAYER = 'sender_player'
export const RESERVED_PLACEHOLDERS = [SENDER_PLAYER, 'server', 'response']
const PARAMETER_NAME_PATTERN = /^[a-z][a-z0-9_]{0,39}$/
const ENDPOINT = '/api/commands/custom'

/** 可用于模板变量的参数名：去重、符合命名规则且不与保留变量重名 */
export function command_parameter_names(parameters) {
  return [...new Set(parameters ?? [])].filter(
    (name) => PARAMETER_NAME_PATTERN.test(name) && !RESERVED_PLACEHOLDERS.includes(name),
  )
}

function clone_commands(commands) {
  return JSON.parse(
    JSON.stringify(
      (commands ?? []).map((command) => ({
        require_binding: false,
        parameters: [],
        ...command,
      })),
    ),
  )
}

function serialize_item(command) {
  return JSON.stringify(command)
}

function default_command() {
  return {
    name: '',
    description: '',
    enabled: true,
    admin_only: true,
    require_binding: false,
    parameters: [],
    action: { type: 'minecraft_command', server: '', command: '', reply: '{response}' },
  }
}

/** 自定义指令面板状态：草稿、保存与冲突处理。 */
export function use_custom_commands() {
  const { t } = useI18n()
  const toast = use_toast()
  const commands = ref([])
  const saved_commands = ref([])
  const server_ids = ref([])
  const revision = ref(0)
  const loading = ref(false)
  const saving = ref(false)
  const configuration_loaded = ref(false)
  const load_failed = ref(false)
  const selected_index = ref(0)
  const error_message = ref('')

  const changed_count = computed(() => {
    const total = Math.max(commands.value.length, saved_commands.value.length)
    let count = 0
    for (let index = 0; index < total; index += 1) {
      if (serialize_item(commands.value[index]) !== serialize_item(saved_commands.value[index])) {
        count += 1
      }
    }
    return count
  })
  const enabled_count = computed(() => commands.value.filter((command) => command.enabled).length)
  const selected_command = computed(() => commands.value[selected_index.value] ?? null)
  function field_label(field_path) {
    const [section, key] = field_path
    if (section === 'parameters') {
      const index = Number(key)
      return Number.isInteger(index) && index >= 0
        ? t('custom_commands.parameter_name', { position: index + 1 })
        : t('custom_commands.parameters')
    }
    if (section === 'action') {
      const action_labels = {
        server: 'custom_commands.server',
        command: 'custom_commands.command',
        reply: 'custom_commands.reply',
        reply_header: 'custom_commands.reply_header',
        reply_footer: 'custom_commands.reply_footer',
      }
      return t(action_labels[key] || 'custom_commands.action_section')
    }
    const labels = {
      name: 'custom_commands.name',
      description: 'custom_commands.command_description',
      admin_only: 'custom_commands.admin_only',
      require_binding: 'custom_commands.require_binding',
    }
    return labels[section] ? t(labels[section]) : field_path.join('.')
  }

  function save_error_message(error) {
    if (error?.code === 422) {
      try {
        const [{ loc, msg }] = JSON.parse(error.message)
        const [, collection, index, ...field_path] = loc
        if (collection === 'commands' && Number.isInteger(index)) {
          const name = commands.value[index]?.name || t('custom_commands.new_command')
          return field_path.length
            ? t('custom_commands.invalid_command_field', {
                name,
                field: field_label(field_path),
                reason: msg,
              })
            : t('custom_commands.invalid_command', { name, reason: msg })
        }
        return msg
      } catch {
        // 其他响应沿用服务器文案
      }
    }
    return error?.message || t('common.operation_failed')
  }

  function sync_selection() {
    if (selected_index.value >= commands.value.length) {
      selected_index.value = Math.max(0, commands.value.length - 1)
    }
  }

  function apply_snapshot(snapshot) {
    saved_commands.value = clone_commands(snapshot.commands)
    commands.value = clone_commands(saved_commands.value)
    revision.value = snapshot.revision
    load_failed.value = Boolean(snapshot.load_failed)
    sync_selection()
  }

  async function load_commands(options = {}) {
    const silent = options?.silent === true
    if (!silent) loading.value = true
    error_message.value = ''
    try {
      const snapshot = await http.get(ENDPOINT)
      server_ids.value = snapshot.server_ids ?? []
      apply_snapshot(snapshot)
      configuration_loaded.value = true
    } catch (error) {
      error_message.value = error?.message || t('common.operation_failed')
    } finally {
      if (!silent) loading.value = false
    }
  }

  function select_command(index) {
    selected_index.value = index
  }

  function add_command() {
    commands.value.push(default_command())
    selected_index.value = commands.value.length - 1
  }

  function remove_command(index) {
    commands.value.splice(index, 1)
    if (selected_index.value > index) selected_index.value -= 1
    sync_selection()
  }

  function revert_changes() {
    commands.value = clone_commands(saved_commands.value)
    sync_selection()
  }

  async function save_commands() {
    if (saving.value || changed_count.value === 0) return false
    saving.value = true
    try {
      apply_snapshot(
        await http.put(ENDPOINT, { revision: revision.value, commands: commands.value }),
      )
      toast.success(t('custom_commands.saved'))
      return true
    } catch (error) {
      toast.error(save_error_message(error))
      return false
    } finally {
      saving.value = false
    }
  }

  return {
    commands,
    saved_commands,
    server_ids,
    loading,
    saving,
    configuration_loaded,
    load_failed,
    selected_index,
    selected_command,
    error_message,
    changed_count,
    enabled_count,
    load_commands,
    select_command,
    add_command,
    remove_command,
    revert_changes,
    save_commands,
  }
}
