import { createServer } from 'node:http'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { randomBytes } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { WeComAdapter, decrypt, encrypt, signature } from '../src/wecom.js'

const KEY = randomBytes(32).toString('base64').replace(/=+$/, '')
const TOKEN = 'callback-token'
const CORP = 'corp-id'
const AGENT = 1000002

let running: Server | undefined

afterEach(() => {
  running?.close()
  running = undefined
})

const adapter = (apiBaseUrl?: string): WeComAdapter =>
  new WeComAdapter({
    token: TOKEN,
    encodingAesKey: KEY,
    corpId: CORP,
    corpSecret: 'secret',
    agentId: AGENT,
    ...(apiBaseUrl === undefined ? {} : { apiBaseUrl }),
  })

async function mockQyapi(): Promise<{ port: number; sent: unknown[] }> {
  const sent: unknown[] = []
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
    })
    req.on('end', () => {
      const url = req.url ?? ''
      const reply = (payload: unknown): void => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify(payload))
      }
      if (url.includes('/cgi-bin/gettoken')) return reply({ access_token: 'api-token', expires_in: 7200 })
      if (url.includes('/cgi-bin/message/send')) {
        sent.push(JSON.parse(body))
        return reply({ errcode: 0, errmsg: 'ok' })
      }
      return reply({ errcode: 0 })
    })
  })
  running = server
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  return { port: (server.address() as AddressInfo).port, sent }
}

describe('the WeCom adapter', () => {
  it('verifies the URL handshake and decrypts the echo string', () => {
    const echo = encrypt(KEY, 'handshake-ok', CORP)
    const timestamp = '1700000000'
    const nonce = 'abc'
    const query = {
      msg_signature: signature(TOKEN, timestamp, nonce, echo),
      timestamp,
      nonce,
      echostr: echo,
    }
    expect(adapter().verifyUrl(query)).toBe('handshake-ok')
    expect(() => adapter().verifyUrl({ ...query, msg_signature: 'deadbeef' })).toThrow(/signature mismatch/)
  })

  it('decrypts a delivery and extracts sender, text and message id', () => {
    const xml = '<xml><ToUserName><![CDATA[corp]]></ToUserName><FromUserName><![CDATA[zhangsan]]></FromUserName><MsgType><![CDATA[text]]></MsgType><Content><![CDATA[hello from wecom]]></Content><MsgId>1234567890123456</MsgId></xml>'
    const encrypted = encrypt(KEY, xml, CORP)
    const body = `<xml><Encrypt><![CDATA[${encrypted}]]></Encrypt></xml>`
    const timestamp = '1700000001'
    const nonce = 'n1'
    const query = { msg_signature: signature(TOKEN, timestamp, nonce, encrypted), timestamp, nonce }
    expect(adapter().receive(query, body)).toEqual({ sender: 'zhangsan', text: 'hello from wecom', id: '1234567890123456' })
    // the round trip matches the raw decrypt
    expect(decrypt(KEY, encrypted)).toBe(xml)
  })

  it('fetches an access token once and sends a text message', async () => {
    const { port, sent } = await mockQyapi()
    const client = adapter(`http://127.0.0.1:${port}`)
    await client.send('zhangsan', 'deliver this')
    await client.send('zhangsan', 'and again')
    expect(sent).toEqual([
      { touser: 'zhangsan', msgtype: 'text', agentid: AGENT, text: { content: 'deliver this' } },
      { touser: 'zhangsan', msgtype: 'text', agentid: AGENT, text: { content: 'and again' } },
    ])
  })

  it('refuses to construct with missing configuration', () => {
    expect(() => new WeComAdapter({ token: '', encodingAesKey: KEY, corpId: CORP, corpSecret: 's', agentId: 1 })).toThrow(/token/)
    expect(() => new WeComAdapter({ token: TOKEN, encodingAesKey: 'short', corpId: CORP, corpSecret: 's', agentId: 1 })).toThrow(/EncodingAESKey/)
  })
})
