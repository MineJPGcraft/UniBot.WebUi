import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useExtensionStore } from '@/stores/extension'
import { use_toast } from '@/composables/use_toast'
import { dereference, field_kind, schema_fields } from '@/utils/schema_form'

const LIST_KINDS = new Set(['object_list', 'string_list', 'platform_list'])

/**
 * 已安装扩展配置弹窗的加载与保存编排。
 *
 * 每次打开生成独立快照：详情与配置都就绪后才交付表单，旧请求按打开代次丢弃；
 * 顶层列表从非空变为空时先进入确认态，确认后才提交。
 */
export function use_extension_config_dialog() {
  const { t } = useI18n()
  const extension_store = useExtensionStore()
  const toast = use_toast()

  const config_open = ref(false)
  const active_extension = ref(null)
  const active_extension_id = ref('')
  const generation = ref(0)
  const snapshot = ref(null)
  const pending_clear = ref(null)

  const clear_open = computed({
    get: () => pending_clear.value !== null,
    set: (open) => {
      if (!open) pending_clear.value = null
    },
  })
  const clear_description = computed(() =>
    pending_clear.value
      ? t('extensions.config_clear_confirm', { fields: pending_clear.value.fields.join(', ') })
      : '',
  )

  // 语言刷新仅更新同一扩展的字段文案，不覆盖本次打开的值。
  watch(
    () => extension_store.detail,
    (item) => {
      if (snapshot.value && item?.id === snapshot.value.id && item.config_schema) {
        snapshot.value.schema = item.config_schema
      }
    },
  )

  watch(config_open, (open) => {
    if (!open) pending_clear.value = null
  })

  function emptied_fields(schema, current_values, next_values) {
    const fields = []
    for (const field of schema_fields(schema)) {
      if (!LIST_KINDS.has(field_kind(dereference(schema, field.schema), field.key))) continue
      const before = current_values?.[field.key]
      const after = next_values?.[field.key]
      if (
        Array.isArray(before) &&
        before.length > 0 &&
        Array.isArray(after) &&
        after.length === 0
      ) {
        fields.push(field.title)
      }
    }
    return fields
  }

  async function open_config(extension) {
    if (extension_store.saving_config) return
    const token = generation.value + 1
    generation.value = token
    snapshot.value = null
    pending_clear.value = null
    active_extension_id.value = extension.id
    active_extension.value = extension
    config_open.value = true
    try {
      const [item, values] = await Promise.all([
        extension_store.fetch_detail(extension.id),
        extension_store.fetch_config(extension.id),
      ])
      if (token !== generation.value || !config_open.value) return
      if (!item?.config_schema || item.id !== extension.id) {
        throw new Error(t('extensions.config_fetch_failed'))
      }
      snapshot.value = { token, id: extension.id, schema: item.config_schema, values }
    } catch (error) {
      if (token !== generation.value || !config_open.value) return
      config_open.value = false
      toast.error(error.message || t('extensions.config_fetch_failed'))
    }
  }

  async function submit_save(values) {
    const current = snapshot.value
    if (!current || extension_store.saving_config) return
    const { token, id } = current
    const name = active_extension.value?.name
    try {
      await extension_store.save_config(id, values)
      toast.success(t('extensions.config_save_success', { name }))
      if (token === generation.value && config_open.value) config_open.value = false
    } catch (error) {
      toast.error(error.message || t('extensions.config_save_failed'))
    }
  }

  async function save_extension_config(values) {
    const current = snapshot.value
    if (!config_open.value || !current || extension_store.saving_config) return
    if (current.token !== generation.value || current.id !== active_extension.value?.id) return
    const fields = emptied_fields(current.schema, current.values, values)
    if (fields.length) {
      pending_clear.value = { token: current.token, id: current.id, fields, values }
      return
    }
    await submit_save(values)
  }

  async function confirm_clear() {
    const pending = pending_clear.value
    pending_clear.value = null
    if (!pending) return
    const current = snapshot.value
    if (
      !config_open.value ||
      !current ||
      current.token !== pending.token ||
      current.token !== generation.value ||
      current.id !== active_extension.value?.id
    ) {
      return
    }
    await submit_save(pending.values)
  }

  return {
    config_open,
    active_extension,
    active_extension_id,
    generation,
    snapshot,
    clear_open,
    clear_description,
    open_config,
    save_extension_config,
    confirm_clear,
  }
}
