import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/i18n', () => ({
  current_locale: () => 'zh',
  t_global: (key) => key,
}))
vi.mock('@/utils/http', () => ({
  http: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

const { createPinia, setActivePinia } = await import('pinia')
const { useExtensionStore } = await import('@/stores/extension')
const { http } = await import('@/utils/http')

describe('extension store 请求与保存', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('fetch_detail 丢弃迟到的旧响应，仅保留最后一次详情', async () => {
    const resolvers = []
    http.get.mockImplementation(() => new Promise((resolve) => resolvers.push(resolve)))
    const store = useExtensionStore()
    const first = store.fetch_detail('Sample')
    const second = store.fetch_detail('Sample')
    resolvers[1]({ id: 'Sample', config_schema: { properties: { entries: { title: 'v2' } } } })
    await second
    resolvers[0]({ id: 'Sample', config_schema: { properties: { entries: { title: 'v1' } } } })
    await first
    expect(store.detail.config_schema.properties.entries.title).toBe('v2')
  })

  it('fetch_config 拒绝异常响应并原样返回对象', async () => {
    const store = useExtensionStore()
    http.get.mockResolvedValueOnce(null)
    await expect(store.fetch_config('Sample')).rejects.toThrow('extensions.config_fetch_failed')
    http.get.mockResolvedValueOnce(['bad'])
    await expect(store.fetch_config('Sample')).rejects.toThrow('extensions.config_fetch_failed')
    http.get.mockResolvedValueOnce({ entries: ['one'] })
    await expect(store.fetch_config('Sample')).resolves.toEqual({ entries: ['one'] })
  })

  it('save_config 只提交 PATCH，不因回读异常把已保存判为失败', async () => {
    http.patch.mockResolvedValueOnce(undefined)
    const store = useExtensionStore()
    await store.save_config('Sample', { entries: [] })
    expect(http.patch).toHaveBeenCalledWith('/api/extensions/Sample/config', { entries: [] })
    expect(http.get).not.toHaveBeenCalled()
    expect(store.saving_config).toBe(false)
  })

  it('save_config 失败后恢复 saving_config 标志', async () => {
    http.patch.mockRejectedValueOnce(new Error('save failed'))
    const store = useExtensionStore()
    await expect(store.save_config('Sample', { entries: [] })).rejects.toThrow('save failed')
    expect(store.saving_config).toBe(false)
  })
})
