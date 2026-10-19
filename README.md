# SEO Vitals Auditor

A zero-dependency Node.js CLI for fast, CI-ready technical SEO and response-latency checks.

## What It Audits
| Check | Target / Validation |
|---|---|
| HTTP Status & Redirects | Verifies final `200 OK` status |
| TTFB Latency | Flags server response time over `800ms` |
| Title & Meta Description | Validates presence and recommended character ranges |
| Canonical & Robots | Checks `<link rel="canonical">` and `meta[name="robots"]` |
| Heading Structure | Ensures a single clean `<h1>` per page |
| Structured Data (JSON-LD) | Parses `<script type="application/ld+json">` and flags malformed JSON |
| Social Metadata | Verifies `og:title` presence |

## Quick Start
Requires Node.js 18+.

```bash
node ./src/cli.js <TARGET_URL>
```

Output structured JSON for CI pipelines (exits with code `2` when issues are found):

```bash
node ./src/cli.js <TARGET_URL> --json
```

## License
MIT
