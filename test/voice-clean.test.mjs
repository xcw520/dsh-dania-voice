import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isStaleVoiceFile, removeStaleVoices } from '../index.js'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 10, 28, 12, 0, 0)
const NAME = '0123456789abcdef.wav'

test('四天前的语音算旧文件', () => {
  assert.equal(isStaleVoiceFile(NAME, NOW - 4 * DAY, NOW), true)
})

test('两天前的语音不清理', () => {
  assert.equal(isStaleVoiceFile(NAME, NOW - 2 * DAY, NOW), false)
})

test('正好三天是边界：留到超过三天才删', () => {
  assert.equal(isStaleVoiceFile(NAME, NOW - 3 * DAY, NOW), false)
  assert.equal(isStaleVoiceFile(NAME, NOW - 3 * DAY - 1, NOW), true)
})

test('不是合成器写的文件一律不碰', () => {
  assert.equal(isStaleVoiceFile('config.json', NOW - 30 * DAY, NOW), false)
  assert.equal(isStaleVoiceFile('0123456789abcdef.wav.tmp', NOW - 30 * DAY, NOW), false)
  assert.equal(isStaleVoiceFile('0123456789abcdeZ.wav', NOW - 30 * DAY, NOW), false)
  assert.equal(isStaleVoiceFile('state', NOW - 30 * DAY, NOW), false)
})

test('只删三天前的合成音频，别的文件留着', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dania-clean-'))
  try {
    const old = join(dir, 'aaaaaaaaaaaaaaaa.wav')
    const fresh = join(dir, 'bbbbbbbbbbbbbbbb.wav')
    const other = join(dir, 'config.json')
    writeFileSync(old, 'old')
    writeFileSync(fresh, 'fresh')
    writeFileSync(other, '{}')
    utimesSync(old, new Date(NOW - 5 * DAY), new Date(NOW - 5 * DAY))
    utimesSync(fresh, new Date(NOW - DAY), new Date(NOW - DAY))
    utimesSync(other, new Date(NOW - 5 * DAY), new Date(NOW - 5 * DAY))

    const result = removeStaleVoices(dir, NOW)
    assert.equal(result.removed, 1)
    assert.deepEqual(readdirSync(dir).sort(), ['bbbbbbbbbbbbbbbb.wav', 'config.json'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('目录不存在时安静返回，不抛错', () => {
  assert.deepEqual(removeStaleVoices(join(tmpdir(), 'dania-clean-missing', 'nope')), { removed: 0, bytes: 0 })
})
