/**
 * WeCom (企业微信) callback crypto and push transport.
 *
 * The callback is the official enterprise channel: the platform signs and
 * encrypts each delivery, and replies are sent through the qyapi REST surface.
 * No personal-account automation is involved.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

const BLOCK = 32

/** The AES key derived from the 43-character EncodingAESKey. */
export function aesKey(encodingAesKey: string): Buffer {
  const key = Buffer.from(`${encodingAesKey}=`, 'base64')
  if (key.length !== BLOCK) throw new Error('wecom: EncodingAESKey must decode to 32 bytes')
  return key
}

/** PKCS#7 padding with a 32-byte block, as the platform specifies. */
function pad(data: Buffer): Buffer {
  const amount = BLOCK - (data.length % BLOCK)
  const padding = Buffer.alloc(amount, amount)
  return Buffer.concat([data, padding])
}

function unpad(data: Buffer): Buffer {
  const amount = data[data.length - 1] ?? 0
  if (amount < 1 || amount > BLOCK) throw new Error('wecom: bad padding')
  return data.subarray(0, data.length - amount)
}

/** The platform's signature over (token, timestamp, nonce, encrypt). */
export function signature(token: string, timestamp: string, nonce: string, encrypt: string): string {
  const joined = [token, timestamp, nonce, encrypt].sort().join('')
  return createHash('sha1').update(joined).digest('hex')
}

/** Decrypt one callback field. Layout: 16 random bytes, 4-byte length, payload, padding. */
export function decrypt(encodingAesKey: string, encrypt: string): string {
  const key = aesKey(encodingAesKey)
  const decipher = createDecipheriv('aes-256-cbc', key, key.subarray(0, 16))
  decipher.setAutoPadding(false)
  const plain = unpad(Buffer.concat([decipher.update(Buffer.from(encrypt, 'base64')), decipher.final()]))
  const length = plain.readUInt32BE(16)
  return plain.subarray(20, 20 + length).toString('utf8')
}

/** Encrypt one field; exported so tests can build a delivery without the platform. */
export function encrypt(encodingAesKey: string, text: string, receiverId: string): string {
  const key = aesKey(encodingAesKey)
  const body = Buffer.from(text, 'utf8')
  const head = Buffer.alloc(20)
  randomBytes(16).copy(head, 0)
  head.writeUInt32BE(body.length, 16)
  const cipher = createCipheriv('aes-256-cbc', key, key.subarray(0, 16))
  cipher.setAutoPadding(false)
  return Buffer.concat([cipher.update(pad(Buffer.concat([head, body, Buffer.from(receiverId, 'utf8')]))), cipher.final()]).toString('base64')
}

export interface WeComOptions {
  /** Callback token configured in the enterprise app. */
  readonly token: string
  /** 43-character EncodingAESKey. */
  readonly encodingAesKey: string
  /** Corp id, for the access-token request. */
  readonly corpId: string
  /** App secret. Never logged. */
  readonly corpSecret: string
  /** Agent id used for outbound messages. */
  readonly agentId: number
  /** qyapi base override for tests. */
  readonly apiBaseUrl?: string
}

interface TokenCache {
  value: string
  expiresAt: number
}

export class WeComAdapter {
  readonly protocol = 'wecom'
  readonly messageLimit = 2000
  readonly #options: WeComOptions
  readonly #apiBase: string
  #cache: TokenCache | undefined

  constructor(options: WeComOptions) {
    if (options.token.trim().length === 0) throw new Error('wecom: token is empty')
    if (options.corpId.trim().length === 0) throw new Error('wecom: corpId is empty')
    if (options.corpSecret.trim().length === 0) throw new Error('wecom: corpSecret is empty')
    aesKey(options.encodingAesKey) // fail fast on a malformed key
    this.#options = options
    this.#apiBase = (options.apiBaseUrl ?? 'https://qyapi.weixin.qq.com').replace(/\/$/, '')
  }

  /** The plaintext answer to the platform's URL verification request. */
  verifyUrl(query: Record<string, string | undefined>): string {
    const { msg_signature: sig, timestamp, nonce, echostr } = query
    if (sig === undefined || timestamp === undefined || nonce === undefined || echostr === undefined) {
      throw new Error('wecom: verification query is incomplete')
    }
    if (signature(this.#options.token, timestamp, nonce, echostr) !== sig) {
      throw new Error('wecom: verification signature mismatch')
    }
    return decrypt(this.#options.encodingAesKey, echostr)
  }

  /** Decrypt one delivery and pull the text message out of the XML envelope. */
  receive(query: Record<string, string | undefined>, body: string): { sender: string; text: string; id: string } {
    const encryptField = /<Encrypt><!\[CDATA\[(.*?)\]\]><\/Encrypt>/s.exec(body)?.[1] ?? ''
    const { msg_signature: sig, timestamp, nonce } = query
    if (sig === undefined || timestamp === undefined || nonce === undefined) {
      throw new Error('wecom: delivery query is incomplete')
    }
    if (signature(this.#options.token, timestamp, nonce, encryptField) !== sig) {
      throw new Error('wecom: delivery signature mismatch')
    }
    const xml = decrypt(this.#options.encodingAesKey, encryptField)
    const text = /<Content><!\[CDATA\[(.*?)\]\]><\/Content>/s.exec(xml)?.[1] ?? ''
    const sender = /<FromUserName><!\[CDATA\[(.*?)\]\]><\/FromUserName>/s.exec(xml)?.[1] ?? ''
    const id = /<MsgId>(\d+)<\/MsgId>/s.exec(xml)?.[1] ?? `${Date.now()}`
    return { sender, text, id }
  }

  async #accessToken(): Promise<string> {
    const now = Date.now()
    if (this.#cache !== undefined && this.#cache.expiresAt > now) return this.#cache.value
    const url = `${this.#apiBase}/cgi-bin/gettoken?corpid=${encodeURIComponent(this.#options.corpId)}&corpsecret=${encodeURIComponent(this.#options.corpSecret)}`
    const response = await fetch(url)
    if (!response.ok) throw new Error(`wecom token: ${response.status} ${await response.text()}`)
    const payload = (await response.json()) as { access_token?: string; expires_in?: number }
    if (payload.access_token === undefined) throw new Error('wecom token: no access_token in the reply')
    this.#cache = { value: payload.access_token, expiresAt: now + (payload.expires_in ?? 7200) * 1000 - 60_000 }
    return payload.access_token
  }

  async send(user: string, text: string): Promise<void> {
    const token = await this.#accessToken()
    const response = await fetch(`${this.#apiBase}/cgi-bin/message/send?access_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        touser: user,
        msgtype: 'text',
        agentid: this.#options.agentId,
        text: { content: text },
      }),
    })
    if (!response.ok) throw new Error(`wecom send: ${response.status} ${await response.text()}`)
  }
}
