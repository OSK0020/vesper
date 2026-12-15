# Security Policy

## Supported Versions

Security fixes are applied to the latest commit on the `main` branch and published to the Chrome Web Store as new extension releases.

## Reporting a Vulnerability

If you discover a security vulnerability in Vesper (such as XSS, CSP bypass, unsafe URL handling, or extension permission abuse), please report it responsibly instead of opening a public issue:

- **Email:** `osklab.dev@gmail.com`
- **GitHub:** Use [GitHub Security Advisories](https://github.com/OSK0020/vesper/security/advisories/new) on `OSK0020/vesper`

Please include a clear description of the issue, steps to reproduce, and any affected files or versions. You can expect an initial response within a few days.

## Security Architecture

- 100% client-side, local-first storage with no backend server, analytics, or third-party scripts.
- Strict Content Security Policy (`connect-src 'none'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`).
- Minimal Chrome MV3 permissions with no `host_permissions` and no `<all_urls>`.
- URL validation on import (`normalizeUrl`) and defense-in-depth at render/open time (`safeHttpUrl`).
