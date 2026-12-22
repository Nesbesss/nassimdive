# Security

## Report a problem privately

Use **Security → Report a vulnerability** on GitHub if available. If private reporting is unavailable, open a public issue asking for a private contact channel. Keep the details private.

Include the SlopDive and Windows versions, the client, and steps to reproduce with invented data. Remove screenshots of private windows, tokens, personal paths and client configuration files.

## Desktop access

Only enable SlopDive for a trusted AI client. It can see screen content and act with your Windows permissions. Text redaction cannot cover every app, screenshot or clipboard value. What your AI client sees may reach its model provider.

Watch the first run. Use **Esc** or **Stop** if the wrong window opens or the assistant goes off task. Review sensitive actions yourself.

## Installation and removal

The installer compiles both helpers locally and keeps the runtime under `~/.slopdive/runtime`. It installs skill instructions and references for Claude Code, Codex and Antigravity. Cursor uses the MCP entry alone.

Close active sessions before changing the installation. Run `node install.mjs --dry-run` to preview targets. The preview skips compilation and configuration changes. The installer creates timestamped backups beside settings files before editing them. Backups may contain secrets. Keep them private and available for uninstall.

Run `node install.mjs --uninstall` to remove managed integrations. Edited or pre-existing skill folders are preserved under `~/.slopdive/backups` or restored to their original location. Manual MCP entries in other apps, optional models, local history and configuration backups remain under your control.
