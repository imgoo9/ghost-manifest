# Kiroween 2026 – idea shortlist and dedupe (2026-11-30, KST)

Dedupe corpus: 1,097 Devpost projects pulled from devpost.com/software/search with 30 spooky/Kiro queries
(raw/kw26/search_corpus.json, spooky.txt). The 2026 gallery itself is unpublished ("The hackathon managers
haven't published this gallery yet"), so this corpus is a sample, not the full field.

| # | Idea | Category | Dedupe result | Verdict |
|---|------|----------|---------------|---------|
| 1 | Zombie-link checker (dead / squatted citations raised from Wayback) | Resurrection | Taken: Revenant, Lychgate, Séance ×2, GhostNet | drop |
| 2 | UV "blacklight" that reveals hidden prompt-injection text in PDFs/DOCX/rules files | Costume | Not on Devpost, but many OSS tools: wppoland/hidden-text-detector, phantom-lint, rulesentry, agentcheck, rules-file-audit | drop (not novel) |
| 3 | Ghost-job detector (ATS APIs + Wayback + layoffs) | Frankenstein | Not on Devpost; crowded outside: Repostd, SoviaJobs, HirQ, HiringReach, tobiasverified/ghost-job-detector | drop |
| 4 | Vampire (standby) power from smart-meter export | Costume | Taken: VAMPIRE DRAIN, WattGeist | drop |
| 5 | Zombie orphaned-well lookup (USGS 2026 dataset, 130,121 wells) | Frankenstein | Not on Devpost; exists outside: zombiewells.com, Future Heist Texas map | drop |
| 6 | VBA macro resurrection | Resurrection | Taken: VBA Necromancer | drop |
| 7 | Teletext revival | Resurrection | Taken ×6 (GHOSTTEXT, Lazarus Teletext, Teleteks …) | drop |
| 8 | Dependency graveyard | Costume | Taken ×3 | drop |
| 9 | Abandoned npm/Python package revival | Resurrection | Taken: Necromancer ×3, Graveyard | drop |
| 10 | Dead file formats (WordStar, dBase …) | Resurrection | Taken: Exhume ×2, The Last Save | drop |
| 11 | Kiro spec-drift graveyard | Costume | Taken: Revenant: Living Specs, Haunted Spec | drop |
| 12 | Flaky-test exorcist | Frankenstein | Taken: Coinflip | drop |
| 13 | Dark-pattern ghosts | Costume | Taken: Dark Pattern Manor | drop |
| 14 | Paranormal-debunk phone sensor kit | Costume | Partly taken (Ghosted EMF box, Pengu's Night Shift); needs real phone footage we can't film | drop |
| 15 | Morse as AAC voice | Resurrection | Taken: Dit | drop |
| 16 | Answering machine receptionist | Resurrection | Taken: Ghostline | drop |
| 17 | HyperCard | Resurrection | Taken: HyperCard Reborn, GhostStack | drop |
| 18 | Zombie-company screener (SEC EDGAR XBRL interest coverage) | Frankenstein | Not on Devpost; generic finance screeners exist; narrower audience | backup |
| 19 | **MV2 browser-extension resurrection** with behavioural proof, shipped as a Kiro Power + MCP | Resurrection | **0 Devpost hits** (queries: manifest v2, extension resurrect, mv2/mv3/manifest in corpus). Outside prior art: GoogleChromeLabs/extension-manifest-converter (manifest + simple API swaps), theluckystrike/mv3-migrate, mv3migrate CLI, frostplexx/ExtPorter (experimental, LLM-assisted). None found that proves the port behaves like the original by running both side by side. | **pick** |

Why 19: the death is real, recent and countable. Chrome disabled MV2 for everyone in Chrome 138/139 (2025) and
removed every remaining MV2 Web Store listing on 2026-08-31; Chrome-Stats counted 44,537 MV2 extensions still
listed on 2026-07-19 (chrome-stats.com/blog/2026/07/19/manifest-v2-final-web-store-countdown;
developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline). Firefox still runs MV2, which
gives a living "ghost" to compare against.
