'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { findI18nCallAtOffset, findI18nDirectiveAtOffset, parseLanguageFile } = require('../src/i18n')

test('finds prop key when cursor is inside a single-quoted string', () => {
    const text = "const title = $.i18n.prop('stock.uploadPhoto')"
    const offset = text.indexOf('upload')

    assert.deepEqual(findI18nCallAtOffset(text, offset), {
        key: 'stock.uploadPhoto',
        method: 'prop',
        start: text.indexOf('stock.uploadPhoto'),
        end: text.indexOf('stock.uploadPhoto') + 'stock.uploadPhoto'.length
    })
})

test('supports prop_origin with whitespace and a double-quoted string', () => {
    const text = 'const html = $.i18n.prop_origin(  "markUploadSubmitSuccess"  )'

    assert.equal(findI18nCallAtOffset(text, text.indexOf('Upload')).method, 'prop_origin')
    assert.equal(findI18nCallAtOffset(text, text.indexOf('Upload')).key, 'markUploadSubmitSuccess')
})

test('finds the prop_origin static key before additional arguments', () => {
    const key = 'msg.codeCheckMsg1'
    const text = "$.i18n.prop_origin('msg.codeCheckMsg1', operText)"
    const start = text.indexOf(key)

    assert.deepEqual(findI18nCallAtOffset(text, start), {
        key,
        method: 'prop_origin',
        start,
        end: start + key.length
    })
    assert.equal(findI18nCallAtOffset(text, text.indexOf('operText')), null)
})

test('finds the prop static key before additional arguments', () => {
    const text = "$.i18n.prop('msg.codeCheckMsg1', operText)"

    assert.equal(findI18nCallAtOffset(text, text.indexOf('codeCheck'))?.key, 'msg.codeCheckMsg1')
    assert.equal(findI18nCallAtOffset(text, text.indexOf('operText')), null)
})

test('does not match a concatenated first argument', () => {
    const text = "$.i18n.prop_origin('msg.' + suffix, operText)"

    assert.equal(findI18nCallAtOffset(text, text.indexOf('msg.')), null)
})

test('supports a static template string', () => {
    const text = 'const value = $.i18n.prop(`login`)'

    assert.equal(findI18nCallAtOffset(text, text.indexOf('login') + 2).key, 'login')
})

test('does not match outside the key or a dynamic template string', () => {
    const staticCall = "$.i18n.prop('login')"
    const dynamicCall = '$.i18n.prop(`login.${type}`)'

    assert.equal(findI18nCallAtOffset(staticCall, 0), null)
    assert.equal(findI18nCallAtOffset(staticCall, staticCall.indexOf('prop')), null)
    assert.equal(findI18nCallAtOffset(dynamicCall, dynamicCall.indexOf('login')), null)
})

test('finds static v-i18n keys and limits hover to the key', () => {
    const key = 'msg.codeCheckMsg1'
    const directives = [
        `<span v-i18n="'${key}'"></span>`,
        `  v-i18n = ' "${key}" '`
    ]

    for (const text of directives) {
        const start = text.indexOf(key)
        assert.deepEqual(findI18nDirectiveAtOffset(text, start), { key, start, end: start + key.length })
        assert.equal(findI18nDirectiveAtOffset(text, start - 1), null)
    }
})

test('finds data-i18n-text keys on the same line or their own line', () => {
    const key = 'verificationCode'
    const attributes = [
        '<span v-data-i18n data-i18n-text="verificationCode"></span>',
        "    data-i18n-text='verificationCode'"
    ]

    for (const text of attributes) {
        const start = text.indexOf(key)
        const end = start + key.length
        assert.deepEqual(findI18nDirectiveAtOffset(text, start), { key, start, end })
        assert.equal(findI18nDirectiveAtOffset(text, end), null)
    }
})

test('ignores dynamic v-i18n expressions and other attributes', () => {
    assert.equal(findI18nDirectiveAtOffset('<span v-i18n="key">', 14), null)
    assert.equal(findI18nDirectiveAtOffset('<span v-i18n="\'key\' + suffix">', 15), null)
    assert.equal(findI18nDirectiveAtOffset('<span data-v-i18n="\'key\'">', 20), null)
    const bound = '<span :data-i18n-text="verificationCode">'
    assert.equal(findI18nDirectiveAtOffset(bound, bound.indexOf('verificationCode')), null)
})

test('parses comments, blank lines and values containing equals signs', () => {
    const entries = parseLanguageFile([
        '# release block',
        '',
        'login=登录',
        'formula=a=b=c',
        'empty=',
        'invalid line'
    ].join('\n'))

    assert.deepEqual(entries.get('login'), { value: '登录', line: 3 })
    assert.deepEqual(entries.get('formula'), { value: 'a=b=c', line: 4 })
    assert.deepEqual(entries.get('empty'), { value: '', line: 5 })
    assert.equal(entries.has('invalid line'), false)
})

test('uses the last occurrence when a key is duplicated', () => {
    const entries = parseLanguageFile('login=登录\nlogin=重新登录')

    assert.deepEqual(entries.get('login'), { value: '重新登录', line: 2 })
})

test('handles CRLF and ignores whitespace-only keys', () => {
    const entries = parseLanguageFile('welcome=欢迎\r\n   =ignored\r\nnext=下一项\r\n')

    assert.deepEqual(entries.get('next'), { value: '下一项', line: 3 })
    assert.equal(entries.has(''), false)
})
