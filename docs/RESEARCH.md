# Research notes (sources opened 2026-11-30 KST)

## Contest (kiroween.devpost.com, /rules)
- Deadline 2026-12-04 14:00 PT = **2026-12-05 07:00 KST**. Judging 12/16–1/29, winners ~2027-02-03.
- Must use Kiro (IDE, CLI, Web and/or Kiro Crew). Only projects started on/after 2026-10-30.
- Categories: Resurrection, Frankenstein, Skeleton Crew (2 apps in 2 folders), Costume Contest.
- Submission: public GitHub repo with OSI license visible in About; **/.kiro at repo root (specs, hooks, steering), never gitignored**;
  working app URL; description; **public YouTube demo < 3 min**; write-up of how Kiro was used (IDE/CLI/Web/Crew,
  custom agents, hooks, specs vs vibe coding, steering, MCP, PBT, powers). English.
- Stage 1 pass/fail (theme + tool use). Stage 2, equally weighted: Potential Impact, Technological Implementation
  (Kiro depth), Design, Innovation/Idea, Presentation.
- Prizes: 1st $30k, 2nd $20k, 3rd $10k; category $5k each; Startup $10k; Ghost of Kiroween Past $2k; Kiro Crew $1k;
  Best Demo $1k; Blog (2,000 credits ×100); Social Blitz (3-month Pro+ ×5). One overall OR one category prize.
- Credits: one-time 4,000 Kiro credits per entrant via the Credit Request Form (rules §4).
- Excluded countries do not include South Korea.

## 2025 winners (kiroween-2025.devpost.com, 747 entries)
- 1st InteractionKit (Skeleton Crew): MediaPipe gesture template; 3 hooks auto-wire new gestures; 2 steering docs;
  Context7 MCP to stop hallucinated MediaPipe APIs; 2 apps built from specs; webcam demo; dev.to blog.
- 2nd UnitSet (Frankenstein UI builder: canvas + AI + code + live sandboxes).
- 3rd SpookBnB (Costume: dark-mode toggle turns rental site into escape room).
- Category: Faxi (fax → email for seniors), rumorNet, Impulse Kit, Seance, Splat-n-Treat, BlueKai …
- Pattern: real user pain + one memorable visual twist + Kiro features each with a concrete job.

## Kiro CLI on this box
- kiro-cli 3.7.1 installed to ~/.local/bin (official installer cli.kiro.dev/install, saved at tools/kiro-install.sh).
- CLI V3 = same harness as IDE: steering, custom agents, hooks, MCP, powers, `/spec new` (requirements → design → tasks),
  `--no-interactive`, `--trust-tools`. PBT "correctness" feature is IDE-only per kiro.dev/docs/specs.
- Login: `kiro-cli login --social github --use-device-flow` → device URL + code (see notes/kiro-login-current.txt).

## MV2 → MV3
- Chrome 138 (2025-07-24) disabled MV2 for all users; ExtensionManifestV2Availability exception gone in Chrome 139;
  all remaining MV2 Web Store listings removed 2026-08-31 (developer.chrome.com mv2-deprecation-timeline; 9to5google 2026-07-08).
- Chrome-Stats: 44,537 MV2 extensions still listed on 2026-07-19.
- Prior-art tools listed in IDEAS.md #19.
- Demo specimen: gdg/PixelBlock (MIT) – Gmail email-open-tracking-pixel blocker; MV2, persistent background page,
  webRequestBlocking. Second specimen: uu59/fake-request-header (MIT) – header/cookie/referer policy, unsafe-eval CSP.
