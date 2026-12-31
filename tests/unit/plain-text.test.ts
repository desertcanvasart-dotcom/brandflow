import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toPlainText } from '@/lib/content/plain-text'

test('paragraphs, breaks, lists and links survive as readable text', () => {
  assert.equal(
    toPlainText('<p>One <strong>bold</strong></p><p>Two<br>three</p><ul><li><p>a</p></li><li><p>b</p></li></ul><p>See <a href="https://x.test">here</a></p>'),
    'One bold\n\nTwo\nthree\n\na\n\nb\n\nSee here',
  )
})
test('entities are decoded once', () => {
  assert.equal(toPlainText('<p>Tom &amp; Jerry &lt;3 &amp;lt;</p>'), 'Tom & Jerry <3 &lt;')
})
test('plain text from an agent is left alone', () => {
  assert.equal(toPlainText('Seats < 8 and > 3\n\nBook now'), 'Seats < 8 and > 3\n\nBook now')
  assert.equal(toPlainText(null), '')
})
