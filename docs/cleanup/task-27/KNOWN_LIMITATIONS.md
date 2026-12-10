# Known limitations

Production acceptance is incomplete. The branch is available for review. See the [actual regression matrix](REGRESSION_TEST_RESULTS.md) for per-engine and per-command outcomes.

- The initial Chromium path was a wrapper with no executable. Debian Chromium extracted to a disposable directory was rejected while opening its singleton socket. The alternate Chromium binary ran pages, but renderer crashes and timeouts left some suites incomplete. WebKit ran after supplying missing shared libraries. Successful per-engine results cover the assertions listed in the matrix.
- Browser tests rely on device emulation. No physical iPhone, iPad or Android browser was available. Full responsive acceptance requires the dedicated Chromium and iPad suites, even when narrower admin and marketing matrices pass.
- The two workflow-only Nginx/systemd path fixtures require a dedicated GitHub Actions runner with root-managed disposable `/opt` paths. Their guard was preserved. QA24 and the persistence/recovery unit/integration fixtures cover database backup and restore without touching those paths.
- The repository reveals GitHub Action triggers and the branch-specific Vercel filter. It cannot establish settings for third-party hosting integrations, account-level Vercel configuration, webhook consumers, or live operator processes. No live host, credentials or real notification, translation, remote database or Blob provider was used.
- The static module audit accounts for known entry points, TypeScript ambient inclusion and stylesheet imports. It cannot establish external API consumers, historical media provenance or the presence of local AI Studio authoring integrations. Those candidates stay in scope for review only.
- Repository size describes tracked payload, with Git history intact. The loopback benchmarks describe a synthetic fixture with simultaneous tool activity and do not establish live performance or safe production throughput.
