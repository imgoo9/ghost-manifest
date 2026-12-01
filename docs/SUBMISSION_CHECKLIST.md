# Submission checklist (needs the user's approval before any external step)

Done locally
- [x] MIT LICENSE at root; /.kiro at root and not gitignored (steering, specs, hooks, agents, settings)
- [x] README, KIRO_LOG.md, docs/DEVPOST.md, docs/VIDEO_SCRIPT.md
- [x] 452 tests green; séance reports in reports/
- [x] No absolute box paths in tests/scripts (Firefox default path in packages/seance/src/browsers.ts is env-overridable)

Needs approval / the user's accounts
- [ ] Change git author for all commits (currently "bounty-bot (placeholder)" <bounty-bot@example.invalid>) to the
      user's GitHub name/email — rewriting history locally (`git filter-repo` or `git rebase --exec`) before first push
- [ ] Create a public GitHub repo and push (set About → license MIT)
- [ ] Host apps/graveyard as a static site (e.g. GitHub Pages / Vercel) → app URL
- [ ] Record and upload the demo video to YouTube (public, < 3 min)
- [ ] Submit on kiroween.devpost.com before 2026-12-05 07:00 KST (category: Resurrection)
- [ ] Optional: blog post (dev.to) and social post for the bonus prizes; optional 4,000-credit Kiro request form
