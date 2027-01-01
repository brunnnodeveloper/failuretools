<h1 align="center">FailureTools</h1>

<p align="center">
  <strong>Spot missing security settings in project folders and HTTP headers.</strong><br>
  Get a prioritized checklist with a practical fix for each alert.
</p>

<p align="center">
  <a href="https://security.brunnodev.store/"><img src="https://img.shields.io/badge/Open%20FailureTools-184CBD?style=for-the-badge" alt="Open FailureTools in your browser"></a>
</p>

<p align="center">
  <a href="https://github.com/brunnnodeveloper/failuretools/actions/workflows/test.yml"><img src="https://github.com/brunnnodeveloper/failuretools/actions/workflows/test.yml/badge.svg?branch=main" alt="Tests on main"></a>
  <a href="https://github.com/brunnnodeveloper/failuretools/actions/workflows/pages.yml"><img src="https://github.com/brunnnodeveloper/failuretools/actions/workflows/pages.yml/badge.svg?branch=main" alt="GitHub Pages deployment"></a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-26734D" alt="Node.js 22 or later">
  <img src="https://img.shields.io/badge/runtime%20dependencies-0-10685B" alt="Zero runtime dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-435675" alt="MIT license"></a>
</p>

[![FailureTools preview showing the HTTPS review panel](docs/media/preview.png)](https://security.brunnodev.store/)

<p align="center">
  <strong><a href="https://security.brunnodev.store/">Launch the web app</a></strong> ·
  <a href="#product-tour">Watch the demo</a> ·
  <a href="#command-line">Use the CLI</a>
</p>

Developed by [brunnojob](https://brunnojob.tech/).

## Quick start

Open [FailureTools on GitHub Pages](https://security.brunnodev.store/) and select **Reports → Load example** (**Relatórios → Carregar exemplo**). The fictional report includes five HTTP checks and a certificate. Switch languages, filter cards or use **Download HTML**. The self-contained file works offline without scripts or external assets. Review identifiers and dates before sharing. Sample reports stay labeled in exports and cannot be used as CI input.

With Node.js 22+ and two local `failuretools.report/1` files from the same environment, run:

```bash
npx --yes github:brunnnodeveloper/failuretools --diff baseline.json current.json
```

The first GitHub download requires connectivity. Pin a reviewed commit with `#<commit>` for repeatable installs. From a local checkout, the following commands work offline with no dependency installation:

```bash
node bin/failuretools.js --input current.json --format sarif > results.sarif
node bin/failuretools.js --diff baseline.json current.json --format markdown > changes.md
node bin/failuretools.js --diff baseline.json current.json --format json --fail-on high
```

### CI policy

Use the [manual workflow example](examples/workflows/report.yml) in a checkout of FailureTools with Node.js 22+ and GitHub Code Scanning enabled. Copy it into `.github/workflows/` only if you intend to upload results. Provide sanitized files at `reports/baseline.json` and `reports/current.json` before comparison. The workflow uploads SARIF to GitHub before applying the threshold. For local-only CI, omit the upload and use read-only permissions.

- Compare matching sections in chronological order. The caller verifies the environment. Reports carry no target identity. Each HTTP control ID and certificate validity (CERT01) represents one check. A replaced certificate is assessed for validity, not identity. Fixed means no longer flagged in the supplied data.
- JSON comparisons use `failuretools.diff/1` with `new`, `fixed` and `persistent` lists. Evidence pointers for HTTP refer to the original v1 input. Fixed entries use baseline evidence.
- `--fail-on high` includes high-priority HTTP alerts and certificates outside their validity period. `--fail-on review` includes every alert. Both consider new and persistent items. Report commands print output before returning 2 when the threshold is met, 1 for invalid input, otherwise 0. Without a threshold, alerts do not change the report exit code.
- SARIF 2.1.0 maps high to warning and review to note. These levels indicate review priority only. Locations refer to input files, using only the basename outside the working directory. Comparisons mark active results as new or unchanged and list resolved IDs under `runs[0].properties.fixedRuleIds`. Use repository-relative inputs available at the scanned commit for GitHub annotations.

## Product tour

Open the [web app](https://security.brunnodev.store/) and choose the built-in example under the HTTPS tab. It runs five checks on sample headers. Review the two high-priority alerts first, then save the report as JSON. No account, installation or API key required.

[![Animated 3D walkthrough of the sample, findings and JSON export](docs/media/demo.gif)](docs/media/demo.mp4)

[Download the 9-second MP4](https://raw.githubusercontent.com/brunnnodeveloper/failuretools/main/docs/media/demo.mp4) · [View the still preview](docs/media/preview.png)

The dashboard supports Brazilian Portuguese and English. The example uses fictional data. The storefront report is a separate, scheduled check.

## Choose a review

| Task | How it works |
| --- | --- |
| Check a project | Select the project tab and choose the root folder. The browser compares file names locally without reading file contents or uploading the folder. For large projects, use the CLI. |
| Review your own HTTPS headers | Open the offline option under the HTTPS tab. Paste one final HTML response header block after removing cookies, tokens and personal data. Analysis stays in your browser. |
| View the storefront report | Select the latest analysis button. GitHub Actions checks [the configured storefront](https://loja.brunnojob.tech/) every six hours and on pushes to main. The page displays the last published result in your time zone and flags reports older than eight hours. |

The hosted app reads a snapshot. Only the local server and CLI can request a fresh check of the configured storefront. Both accept only its HTTPS home page, omit credentials and cookies, discard the body and reject redirects. URL reports include the public URL, HTTP status and timestamp. Reports omit raw header values and input file paths.

## What the checks cover

| ID | Check |
| --- | --- |
| PR01–PR04 | Security policy, Git ignore file, local environment files and dependency update configuration |
| JS01 | Recognized lockfile when a root package.json exists |
| DK01 | Docker build exclusions when a root Dockerfile exists |
| WEB01 | Strict Transport Security with a positive max-age |
| WEB02 | Content Security Policy with a script-src or default-src directive |
| WEB03 | X-Content-Type-Options set to nosniff |
| WEB04 | Explicit Referrer-Policy matching a recommended value |
| WEB05 | Frame embedding controls through frame-ancestors or X-Frame-Options |

**Interpret results in context.** For example, a local environment file can trigger a reminder even when Git ignores it. A missing HSTS header can trigger an alert even when HTTPS works. The tool checks selected configuration signals. It does not inspect source code, verify Git tracking, grade certificate quality or establish that a policy is effective. A clean report cannot certify security.

## Command line

Use Node.js 22 or later. Run these commands from a local copy of this repository. No package installation is needed.

```bash
node cli.js projeto /path/to/project
node cli.js projeto . --json
node cli.js site --json < response-headers.txt
node cli.js site https://loja.brunnojob.tech/ --json
```

The CLI keeps the original command names. Use `projeto` for a folder and `site` for headers or the configured URL. Header input is limited to 65,536 UTF-16 code units.

| Exit code | Meaning |
| --- | --- |
| 0 | No high-priority alerts. Review reminders may remain. |
| 1 | Invalid input, usage error or failed request. |
| 2 | At least one high-priority alert. |

High priority reflects the HSTS and CSP review policy in FailureTools. It is independent of CVSS.

## Offline evidence reports

Use local files you are authorized to review. The report command accepts a previously exported FailureTools v1 HTTP report, one public PEM certificate, or both. It makes no network requests. Keep reports outside the repository and review them before sharing.

```bash
node cli.js report --headers-json review.json
node cli.js report --headers-json review.json --cert public.pem --format json > report.json
node cli.js report --headers-json review.json --cert public.pem --format markdown > report.md
```

Use `--at` with a UTC instant such as `2026-01-01T00:00:00.000Z` to reproduce an assessment. The default is the current time. Each input must be a regular file of at most 1 MiB. Output uses Portuguese prose and stable JSON keys. See [CI policy](#ci-policy) for exit codes.

- The HTTP section records the original file digest, declared time if present, JSON pointers and existing priorities. The source does not include raw headers. An unsuccessful check cannot establish whether a header was absent or ineffective. Severity stays null. Known demo labels are rejected, but file authenticity must be verified independently.
- The certificate section records the SHA-256 fingerprint and the inclusive validity interval. It does not establish trust, hostname matching, chain validity, revocation, protocol support or association with the HTTP report.
- Review the Nginx examples in staging. Merge directives with existing policies and account for header inheritance. Report-only CSP does not enforce restrictions.
- The output schema `failuretools.report/1` is separate from the v1 input format. Open the Reports tab at [FailureTools](https://security.brunnodev.store/) and drop, select or paste the complete JSON.

The command lives in `cli/report.js`. Data handling and rendering are separate in `lib/report.js` and `lib/render.js`. Run `node --test` to test both the existing application and the reporting module.

## Local dashboard

After loading the page, you can disconnect. Report files stay in memory until cleared or the page closes. Only language and theme preferences persist. The HTTPS site tab also accepts pasted headers. For a public certificate, first generate a report with the CLI using `--cert`. Remaining days are complete 24-hour periods at the assessment time.

Review priority and evidence are displayed separately. The dashboard rebuilds recommendations locally from known control IDs. Imported free text and snippets are discarded. Review the source file independently before relying on its statements. The displayed digest identifies the original input referenced by the CLI.

Top actions cover the full report regardless of filters. Card actions export a single check with schema `failuretools.check/1`, which cannot replace the full report for import. Markdown follows the interface language. JSON retains the CLI format. The private notice is a draft copied locally for review. Nothing is sent.

Examples target Nginx, Apache with mod_headers, Express response handlers before headers are sent, and generic response headers for Cloudflare transform rules. Test in staging. Keep existing directives when updating a policy.

## Run locally

For the live storefront check, run `node server.js` and open [the local interface](http://127.0.0.1:8787/). Stop it with Ctrl+C. On networks that require a system proxy and trust store, recent Node.js 24 versions support `node --use-env-proxy --use-system-ca server.js`.

For offline checks, open `index.html` alongside its JavaScript and CSS files. If your browser restricts local files, use the local server above. Run the test suite with `node --test`.

## Security and license

Review only projects and data you own or are authorized to assess. Follow the [security policy](SECURITY.md) for private reporting.

Released under the [MIT License](LICENSE).
