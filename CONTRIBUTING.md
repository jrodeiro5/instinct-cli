# Contributing

Issues and pull requests are welcome. It's a small tool, so keep changes small.

## Setup

```sh
pnpm install
pnpm test            # node test.mjs: the pure logic (secret filter, headers, pause, rate limit)
```

Install [gitleaks](https://github.com/gitleaks/gitleaks) and [prek](https://github.com/j178/prek), or `pre-commit`, and run `prek install`. The pre-commit hook scans staged changes for secrets.

## Ground rules

- **The guardrails are the product.** A pull request that adds a way to message any chat other than Instinct, or makes the chat a setting, or weakens the secret filter, the rate limit or `#pause`, will be declined.
- **One file, no framework.** `instinct.mjs` is plain Node ESM with a single dependency, `puppeteer-core`. Don't add dependencies for what a few lines can do.
- **Logic you can test goes in a pure exported function**, with an assert in `test.mjs`.
- **Selectors break.** When WhatsApp Web changes its markup, fix the selector and say in the pull request which WhatsApp Web build you tested against.
- **Never commit real chat content, phone numbers or tokens.** That includes fixtures and screenshots.

## Testing against WhatsApp

There is no mock. Test with your own linked account, run `instinct serve`, and check `send`, `wait` and `read` by hand. Mind the rate limit: 30 messages in 24 h.
