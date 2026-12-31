# Competitor Research

Last reviewed: 2026-12-30.

This note summarizes the consumer movie/TV tracker and streaming-guide landscape
for Entertainment Now. It is a planning input, not a commitment to copy every
feature. Re-check pricing, limits, and plan names before making product or
pricing decisions.

## Scope and method

- Products reviewed: Letterboxd, Trakt, Simkl, Serializd, JustWatch, and Reelgood,
  plus the July 2026 TV Time shutdown as a market event.
- Sources were prioritized in this order: official product, help, pricing, and
  changelog pages; then third-party comparisons for market events, pricing
  snapshots, and observed export/import behavior.
- "Free" means a usable free account exists, not that all features are free.
  Competitor tiers and limits change frequently.

## At a glance

| Product | Focus | Tracking | Discovery and notifications | Community and curation | Paid tier | Portability |
| --- | --- | --- | --- | --- | --- | --- |
| **Letterboxd** | Films only | Film diary, half-star ratings, reviews, tags, rewatches, watchlist, lists | Community/editorial discovery; Pro adds streaming filters and watchlist arrival alerts | Follows, activity feed, comments, likes, ranked lists | Free with ads; Pro; Patron | ZIP of CSVs; official CSV and IMDb import |
| **Trakt** | Movies, TV, anime | Episode progress, history, ratings, watchlist, collection, calendar, media-server sync | Mixtape, "Why this?", Smart Lists templates, show progress, calendar | Shared/collaborative lists, social hub, following | Free with caps; VIP | Native imports from Letterboxd, TV Time, IMDb, and CSV; ZIP export |
| **Simkl** | TV, anime, movies | Automatic scrobbling, episode progress, rewatches, watchlists, calendars, stats | Personalized recommendations, alerts, Year/Month in Review (VIP) | Friends, reviews, custom lists, "Watch with friends" | Free with ads; PRO; VIP; lifetime VIP | Imports from 20+ services (Trakt/TV Time currently PRO/VIP); CSV backup and list exports |
| **Serializd** | TV only | Episode, season, and series ratings; diary; lists | Upcoming-episode awareness; review-first discovery | Reviews, follows, community feed, lists | Free | Imports TV Time and Trakt |
| **JustWatch** | Streaming guide | Watchlist; TV tracking by episode/season; Continue Watching, Haven't Started, Caught Up | New-episode/season notifications; where-to-watch by services | Lists, limited social features | Free; paid Pro/Plus tiers | Not a diary-first tracker |
| **Reelgood** | Streaming guide | Movie/TV tracking, episode progress, watchlist, custom lists | Alerts for new episodes and titles added to services; recommendations; Roulette | Reviews, profiles, shared lists | Free | Not a diary-first tracker |
| **Entertainment Now** | Movies and TV | Dated diary, ratings, reviews, rewatches, statuses, notes/tags, watchlist, where-to-watch | TMDB discovery, where-to-watch filters, stats/Year in Review; no episode progress or alerts yet | Public profiles, reviews, votes, comments, public/curated lists, shares; no follows/feed yet | Free (current product) | Import/export is backlog item #10 |

## Findings by product

### Letterboxd

- **Positioning:** a social film diary, not a complete TV tracker. Films remain
  the entire product; episode tracking is not supported.
- **Retention features:** Year in Review is a recurring ritual. The 2026
  personalized summary requires at least **10 films logged in the diary during
  the year** (marking watched or rating without a diary date does not count).
  Pro/Patron subscribers get year-round stats instead of waiting for the annual
  summary.
- **Pro/Patron surface:** personalized all-time and yearly stats, favorite
  streaming services and filters, watchlist notifications when a film arrives
  on a favorite service, friends' average ratings, owned-film filters, activity
  filters, pinned content, list cloning, bulk tag management, and (for Patron)
  custom posters/backdrops and early-access stats.
- **Portability:** users export a ZIP from the website in a desktop browser.
  The archive contains CSVs such as `watched.csv`, `diary.csv`, `ratings.csv`,
  `reviews.csv`, and `watchlist.csv`, plus list, profile, comment, like, and
  deleted-content files. Exported dates are in New Zealand time and may appear
  one day off in another timezone.
- **Official import format:** UTF-8 CSV with columns in any order:
  `LetterboxdURI`, `tmdbID`, `imdbID`, `Title`, `Year`, `Directors`, `Rating`,
  `Rating10`, `WatchedDate`, `Rewatch`, `Tags`, and `Review`. `Rating` is
  0.5–5; `Rating10` is an integer 1–10. `WatchedDate` creates a diary entry.
  `Review` accepts HTML. The importer shows a preview, has no undo after
  confirmation, and enforces a **1 MB per-file limit**.
- **Lesson for Entertainment Now:** a diary-first identity and a yearly recap
  create sharing moments. Importing and exporting film history is a prerequisite
  for switching.

### Trakt

- **Positioning:** the broadest movies + TV tracker, with a large third-party
  app ecosystem and media-server automation.
- **Recent product direction (November 2026):**
  - **Mixtape** starts from titles the user already likes and returns three
    suggestions to swap and save.
  - **"Why this?"** explains recommendations through directors, actors,
    creators, and viewing history; users can also choose disliked genres.
  - **Smart Lists** have official templates (for example Still Running and Best
    of the Year) and a Recipe view explaining the active filters.
  - **Show progress** opens a season/episode breakdown, marks next/previous
    episodes, and supports catching up with an unknown date.
  - The **Calendar** was redesigned for everyone and uses scrolling week loads.
  - **Jellyfin** joined Plex sync. Free accounts sync one media server daily;
    VIP supports multiple servers, hourly sync, and real-time Jellyfin webhooks.
  - Product pages add ending-status context, Reality Check, soundtracks, and
    VIP season recaps.
- **Data portability and ecosystem risk:** Trakt offers native imports from
  Letterboxd, TV Time, IMDb, and CSV, plus ZIP export. Its 2026 changes have made
  the ecosystem more restrictive: VIP now lists at roughly $60/year in the US
  App Store (up from about $30), free accounts have watchlist/list/connected-app
  caps, and third-party developers face verification and higher-limit paid plans
  from 2027. Simkl says Trakt blocked its API access, and MDBList was cut off;
  third-party comparisons report continuing API restrictions.
- **Lesson for Entertainment Now:** users value automation and breadth, but
  gated ecosystems create demand for open export and import. Explainable
  recommendations and copyable smart filters are now expected by power users.

### Simkl

- **Positioning:** TV, anime, and movie tracking with an emphasis on automatic
  scrobbling from media servers, players, streaming services, and browser
  extensions (the official page names Plex, Kodi, VLC, Netflix, and Crunchyroll
  among others).
- **Free versus paid:** all-time stats are free. PRO removes ads and adds
  private profiles, rewatch tracking, recommendations, and custom lists; VIP adds
  Year & Month in Review, iCal calendar sync, automatic backups, and RSS/JSON/CSV
  list export. Official pricing is $34.99/year for PRO, $34.99 twice a year for
  VIP, or $249 lifetime VIP.
- **Imports:** Simkl advertises imports from 20+ services, including Letterboxd,
  IMDb, MyAnimeList, and CSV. Trakt, TV Time, and JSON backup restores are
  currently limited to PRO/VIP.
- **Lesson for Entertainment Now:** free all-time stats are a strong engagement
  baseline; paid tiers monetize recaps, portability extras, automation, and
  customization rather than basic tracking.

### Serializd

- **Positioning:** "Letterboxd for TV" — a TV-only, review-first tracker with
  episode-, season-, and series-level ratings, diary entries, reviews, lists,
  follows, and a community feed. It imports TV Time and Trakt history.
- **Status:** free to use; third-party comparisons describe it as a solo/small
  team product with a strong review/community angle and some mobile polish gaps.
- **Lesson for Entertainment Now:** TV viewers will accept a narrower catalog
  when episode-level opinions and progress are done well. It is a direct signal
  that TV episode tracking is the largest functional gap in Entertainment Now.

### JustWatch and Reelgood

- **JustWatch** is streaming-availability-first. Its official TV tracking flow
  groups shows into Continue Watching, Haven't Started, and Caught Up, and
  notifies users when new episodes or seasons arrive. It does not attempt to be
  a full diary/review network.
- **Reelgood** combines a streaming guide with tracking: watchlist and TV
  progress, alerts when new episodes or movies land on selected services,
  recommendations, Roulette, custom lists, profiles, and reviews.
- **Lesson for Entertainment Now:** where-to-watch is already a strength. The
  missing retention loop is not more catalog browsing; it is helping users
  progress through shows and alerting them when a saved title becomes available
  on a service they already use.

### TV Time shutdown

- TV Time ended service after **15 July 2026**; Whip Media said consumer data
  would not be retained for a commercial service. Third-party coverage puts the
  user base around 25 million and reports that the GDPR export portal may still
  load but is unlikely to return useful data after deletion.
- Several successors accept TV Time exports, but episode-level imports need a
  TV-specific data model. Letterboxd's film-only focus left TV users to find a
  separate tracker.
- **Lesson for Entertainment Now:** portability is now an acquisition wedge.
  Export must be free and easy; import lowers detour risk for people leaving
  Letterboxd, Trakt, Simkl, or TV Time.

## Implications for Entertainment Now

1. **Ship import/export next (backlog #10).** Letterboxd-compatible import is
   the cheapest switching path for movie-heavy users. No competitor offers an
   obviously best free, privacy-friendly, movies + TV, diary + reviews +
   where-to-watch combination; removing migration friction is our clearest
   near-term differentiator.
2. **Raise TV episode tracking and calendar (#8) to High.** It is the largest
   missing capability for show viewers and is standard in Trakt, Simkl,
   Serializd, JustWatch, and Reelgood. Do it after #10 unless product priorities
   change, because it needs a new episode-progress data model, TMDB episode
   calls through the proxy, rules, indexes, and tests.
3. **Extend the shipped stats dashboard into shareable recaps.** We already
   have private all-time/yearly stats and a private Year in Review. Letterboxd,
   Trakt, and Simkl all invest in recurring Year/Month in Review because it
   brings users back and gives them something to share. A lightweight shareable
   annual card is a smaller follow-up than a new stats system.
4. **Treat smart lists (#11) and streaming alerts (#12) as Medium, not Low.**
   Trakt ships templates and filter recipes; Letterboxd Pro and JustWatch both
   use watchlist arrival notifications. Entertainment Now already stores region
   and "my services" preferences, so these are natural extensions of existing
   data rather than new product categories.
5. **Make recommendations explainable before expanding AI surface area.**
   Trakt's "Why this?" and Mixtape show that users trust recommendations more
   when the reason is concrete. The `/api/recommend` response already returns a
   reason field; wire that into a visible "Why this?" panel (#5) before adding
   more chat UI.
6. **Keep collaborative/social features focused.** Trakt's list
   collaborators/Share/Watch with, Simkl's "Watch with friends", and FlickPicker's
   group voting all point at the same job: deciding with other people. Follows
   (#6) and shared/collaborative planning (#7) remain useful Medium items, but
   they should not distract from tracking depth and portability.
7. **Do not copy subscription gating as a first move.** The current product has
   no billing or entitlement layer. Keep core portability free if monetization is
   added later; competitors' caps and API restrictions are actively creating
   switching demand.
8. **Defer automatic scrobbling.** Plex/Jellyfin sync is valuable, but it needs
   OAuth/server credential handling, webhook or polling infrastructure, and a
   new security model. Track it as a Low future item (#17) rather than folding it
   into the episode-tracking increment.

## Open questions and watch list

- Monitor Trakt's 2027 API rules. If third-party apps lose access or paid
  developer limits reduce the ecosystem, import demand may increase.
- Decide whether TV Time/Trakt episode-history import should be part of a later
  TV tracking increment. It needs a different mapping than Letterboxd's
  movie-only CSV.
- Decide whether the annual recap should be an image download, an Open Graph
  page, or both. Avoid adding a rendering dependency without approval.
- Revisit the research after each major feature release or at least quarterly;
  competitor pricing and free-tier limits changed repeatedly in 2026.

## Sources

### Official product and help pages

- [Letterboxd — Importing your data (official CSV format and limits)](https://letterboxd.com/about/importing/)
- [Letterboxd — 2026 Year in Review FAQ](https://letterboxd.com/journal/2026-year-in-review-faq/)
- [Letterboxd — Paid subscriptions (Pro and Patron benefits)](https://letterboxd.com/about/pro/)
- [Letterboxd — Data export](https://letterboxd.com/user/exportdata/)
- [Trakt — Product Update, November 2026](https://roadmap.trakt.tv/changelog/rocket-trakt-product-update-november-2026)
- [Simkl — Free, PRO, and VIP plans](https://simkl.com/vip/)
- [Simkl — Imports and accounts](https://simkl.com/apps/import/)
- [JustWatch — What is TV Show Tracking?](https://support.justwatch.com/article/what-is-tv-show-tracking)
- [Reelgood — App Store listing](https://apps.apple.com/us/app/reelgood-streaming-guide/id1031391869)
- [Serializd](https://www.serializd.com/)
- [Whip Media — TV Time is shutting down](https://whipmedia.freshdesk.com/support/solutions/articles/68000029988-tv-time-is-shutting-down)

### Third-party context and observed behavior

- [MyCultBox — Letterboxd export and import guide (updated December 1, 2026)](https://www.mycultbox.com/guides/letterboxd-export-import)
- [FlickPicker — TV Time alternatives after the shutdown](https://theflickpicker.com/alternatives/tv-time)
- [TechCrunch — TV Time is shutting down (July 2, 2026)](https://techcrunch.com/2026/07/02/popular-tv-tracking-app-tv-time-is-shutting-down-as-company-focuses-on-ai/)
- [Refract — What happened to Trakt?](https://getrefract.app/what-happened-to-trakt)
- [Neetpick — Trakt free limits in 2026](https://www.neetpick.com/blog/trakt-2026-free-limits-explained)
- [Trackpile — Trakt alternatives in 2026 (updated December 23, 2026)](https://trackpile.io/compare/trakt-alternatives)
