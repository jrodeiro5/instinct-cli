# Security

Report vulnerabilities privately through GitHub's **Report a vulnerability** button on the Security tab. Do not open a public issue.

In scope:
- bypassing the chat check, so the tool messages someone other than Instinct
- bypassing the secret filter, the rate limit or `#pause`
- the `serve` socket being reachable by other local users or processes
- chat content leaking to disk or logs beyond `~/.local/state/instinct-cli`

Out of scope: WhatsApp or Instinct themselves, and account restrictions caused by automating WhatsApp Web (see the warning in the README).
