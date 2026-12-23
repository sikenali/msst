import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { useHistoryData, fetchHistoryData, ssqHistoryData, dltHistoryData } from '../useHistoryData'

const makeResponse = () => ({
  ok: true,
  json: async () => ({ success: true, data: [{ issue: '1', red: [1, 2, 3, 4, 5, 6], blue: 7 }] }),
})

describe('useHistoryData', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    ssqHistoryData.value = []
    dltHistoryData.value = []
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('并发请求 ssq 与 dlt 均不丢弃（无全局 isLoading 早退）', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse())
    vi.stubGlobal('fetch', fetchMock)

    await Promise.all([fetchHistoryData('ssq'), fetchHistoryData('dlt')])

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(ssqHistoryData.value.length).toBeGreaterThan(0)
    expect(dltHistoryData.value.length).toBeGreaterThan(0)
  })

  it('useHistoryData 挂载即取数（ssq+dlt）', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse())
    vi.stubGlobal('fetch', fetchMock)

    const Comp = defineComponent({
      setup() {
        useHistoryData()
        return () => null
      },
    })
    mount(Comp)

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
  })
})
