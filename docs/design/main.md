# WeCom adapter

Status: contract. Scope: map the official enterprise WeChat (WeCom) callback and API onto
the Astra Harness messaging surface.

- Callback verification: the platform's `msg_signature` is recomputed from `(token, timestamp,
  nonce, encrypt)` and compared before anything is decrypted.
- Deliveries are decrypted with AES-256-CBC using the 43-character `EncodingAESKey`, then the
  text content, sender and message id are read from the XML envelope.
- Replies are pushed through `cgi-bin/gettoken` and `cgi-bin/message/send`; the access token is
  cached until a minute before its stated expiry.
- **Real-connection verification: not performed.** The suite runs against a local mock of the
  API; the callback crypto is exercised by an encrypt/decrypt round trip, not by the platform.
- Credentials come from `WECOM_TOKEN`, `WECOM_ENCODING_AES_KEY`, `WECOM_CORP_ID` and
  `WECOM_CORP_SECRET`; none is logged.
- Personal WeChat accounts are out of scope: only the enterprise channel is implemented.
