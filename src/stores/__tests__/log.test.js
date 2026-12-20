import { describe, expect, it } from 'vitest'
import { parse_line } from '@/stores/log'

describe('parse_line 历史日志解析', () => {
  it('剥离行尾换行并解析时间 / 级别 / 模块 / 消息', () => {
    expect(parse_line({ line: 1, text: '12-20 15:01:32 [SUCCESS] NoneBot | Hello\n' })).toEqual({
      line: 1,
      time: '15:01',
      level: 'SUCCESS',
      module: 'NoneBot',
      message: 'Hello',
    })
  })

  it('兼容 CRLF 行尾', () => {
    expect(
      parse_line({ line: 2, text: '12-20 15:01:33 [WARNING] Mgr/Config | Careful\r\n' }),
    ).toEqual({
      line: 2,
      time: '15:01',
      level: 'WARNING',
      module: 'Mgr/Config',
      message: 'Careful',
    })
  })

  it('无法匹配的续行保留原始内容', () => {
    expect(parse_line({ line: 3, text: 'Traceback (most recent call last):\n' })).toEqual({
      line: 3,
      time: '',
      level: '',
      module: '',
      message: 'Traceback (most recent call last):',
    })
  })
})
