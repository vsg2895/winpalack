/**
 * All user-facing and SEO-facing wording for this site.
 *
 * The KEY STRUCTURE is identical across idevaffiliation, winpalack and
 * roulettingo — same groups, same keys, same order — so the three apps stay
 * interchangeable and a component written for one works on all of them.
 *
 * The WORDS are deliberately unique to this site. That is not decoration: the
 * three brands are separate domains serving the same catalogue, and if they
 * shipped the same titles, descriptions and headings, Google would treat them as
 * duplicate content and suppress all but one. Every string that reaches a
 * <title>, a meta description, an <h1>/<h2> or a JSON-LD field must therefore
 * read differently here than on the sibling sites.
 *
 * winpalack's angle: player protection — licensing, withdrawal limits and
 * safer-play tools are checked before anything gets listed.
 */
export const COPY = {
  // SEO identity. These three reach the <title>, the meta description and the
  // keywords tag on EVERY page that does not set its own — which is most of
  // them — so they are the strings most likely to be read as duplicate content
  // if a sibling domain ships the same words. Kept here, beside the rest of this
  // site's wording, rather than inline in layout.tsx.
  site: {
    titleTail: 'Verified Casinos, Fair Bonuses & Safer Play',
    description:
      'lists only casinos that treat players fairly: verified licences, bonuses with readable terms, and the tools to set a limit before you play.',
    keywords: [
      'fair online casinos',
      'verified casino licences',
      'transparent bonus terms',
      'responsible gambling tools',
      'safer casino play',
    ],
  },
  nav: {
    casinos: 'Casinos',
    specialOffers: 'Special Offers',
    bonus: 'Bonuses',
    // First entry in the Bonus dropdown — the parent's own destination.
    allOffers: 'All Offers',
    // First entry in the Casinos dropdown — the parent's own destination.
    allCasinos: 'All Casinos',
    categories: 'Categories',
    countries: 'Countries',
    // Renamed from "Forum". This page is a combined feed of player-written
    // casino reviews, not a discussion board — /forum now belongs to the
    // community forum, which is a different feature entirely.
    forum: 'Reviews',
    news: 'News',
    guides: 'Guides',
  },
  home: {
    heroEyebrow: 'Player Protection First',
    // Split in two so the JSX keeps its gradient <span> while the words change.
    heroHeadline: 'Play where the house',
    heroHighlight: 'plays fair',
    heroSubtitle:
      'Licence, withdrawal limits and safer-play tools are verified before a casino earns a place on this list.',
    // The three checks the sentence above names, as chips in the hero card.
    // Wording only — no counts, no scores: these are what the review covers,
    // not a measurement anybody took.
    heroChecks: ['Licence verified', 'Withdrawal limits listed', 'Safer-play tools checked'],
    // The check card beside the headline. It states the LISTING RULE — every
    // casino here passed all three checks — so "3/3" is a property of the
    // list, not a score measured for any one casino.
    heroCard: {
      title: 'Checked before it’s listed',
      // Read before the "3/3" badge, which on its own says nothing aloud.
      badgeLabel: 'Checks passed:',
    },
    topCasinosTitle: 'Verified Casinos',
    topCasinosSubtitle: 'Each one cleared our licensing and payout checks. Filter them by category.',
    featuredCasinos: 'Verified Casinos',
    // The hero's secondary button, to /special-offers.
    heroOffersCta: 'Fair Offers',
    // Heading for the Bonus area — the categories render beneath it.
    bonus: 'Bonuses',
    /**
     * The VISIBLE heading over the bonus-type row.
     *
     * The row used to carry no heading at all — the chips were taken to
     * speak for themselves. They do not: arriving mid-page at a band of
     * unlabelled buttons under the casino list, there is
     * nothing saying what the set IS, and nothing a screen reader can
     * announce for the landmark beyond a generic label nobody wrote for
     * this page.
     *
     * Worded differently on every domain, like every other <h2> here:
     * eleven sites serve one catalogue, and a shared heading is
     * duplicate content.
     */
    bonusTypesTitle: 'Bonuses By Type',
    // The home page's news block carries TWO headings, the same shape the Bonus
    // block above it uses: the section's own name, then what this particular
    // strip within it is. Without the first one the block announced itself as
    // "Most Popular" with no clue what it was popular *among*.
    news: 'News',
    // Sub-heading under it — the editor's picks, not a measured ranking.
    bestNews: 'Most Popular',
    bestNewsAll: 'All news',
    viewAll: 'View All',
    // Under each Bonus category's four cards, leading into that category's own
    // page — the same destination as its heading.
    seeMore: 'See more',
    // And under all of them, leading to the full listing. Named for where it
    // goes, so it cannot be read as another "see more" of the block above it.
    seeAllBonuses: 'See All Bonuses',
    // Leads the home <title>; the year and brand are appended in page.tsx.
    homeTitle: 'Verified Casinos & Safer Play',
    faqTitle: 'Questions About Safer Play',
    metaDescription:
      'Online casinos checked for licensing, fair withdrawal limits and responsible-play tools before we recommend them to anyone.',
  },
  casinos: {
    // ── Country availability, shown on the listing card ──────────────────────
    // The label is spelled out for screen readers because the flags themselves
    // are decorative: a row of small images conveys "many countries" visually
    // and nothing at all to someone who cannot see them.
    countriesWorldwide: 'Worldwide',
    countriesWorldwideAria: 'Accepts players worldwide',
    countriesAria: (total: number, shown: string[]) =>
      `Accepts players from ${total} ${total === 1 ? 'country' : 'countries'}`
      + (shown.length > 0 ? `, including ${shown.join(', ')}` : ''),
    countriesMore: (n: number) => `+${n}`,
    pageTitle: 'Licence & Safety Checks',
    pageDescription:
      'Licensed casinos assessed for withdrawal limits, complaint history and the safer-play tools they give players.',
    // Meta-description fallback for a casino review page. Casino records are
    // GLOBAL master data shared by every site, so without a per-site line here
    // all four domains would ship the identical description for the same casino.
    // Short per-site tail appended to an ADMIN-ENTERED casino meta description.
    // Casino records are shared by every site, so without this the same
    // description would ship on all four domains the moment the field is filled.
    // Appended to og:title / twitter:title on a casino review. The casino's
    // own meta_title is shared master data, so without this every domain
    // shipped an IDENTICAL share-card title for the same casino.
    // H2 over the offers block on a casino page. The literal 'Special Offers'
    // was hardcoded in the component on all six sites — an identical H2 on
    // every review page in the network.
    // The casino page's own offers section. "Bonuses" rather than a phrase:
    // it is the word the rest of the site uses for these — the menu, the
    // category pages and the home-page band all say Bonuses — and a section
    // heading that renames the same thing makes it read as something else.
    offersHeading: 'Bonuses',
    // Tail of the summary-panel H2: `{casino.name} the safety checks`.
    glanceHeadingTail: 'safety record',
    reviewTitleTail: 'Licence & Limits Checked',
    reviewSignature: 'Licence and payout limits verified.',
    reviewSummary: 'checked for licensing, withdrawal limits and the safer-play tools it gives players.',
    visitCasino: 'Go To Casino',
    readReview: 'Read Safety Review',
    rating: 'Safety Score',
    // Reads off `casino.updated_at`, which the API already returns and which
    // until now only reached JSON-LD as `dateModified`. A visible revision date
    // is the cheapest trust signal a review page has — it says the entry is
    // maintained, not abandoned.
    // Reads off `updated_at`, which bumps on ANY field change — so it is
    // labelled as what it is. The editorial claim is reviewedOn below, which
    // comes from a date a person actually set.
    lastChecked: 'Entry updated',
    // Reads off `casinos.reviewed_at`. Only rendered when someone recorded a
    // real review date; never falls back to updated_at.
    reviewedOn: 'Checked by',
    methodologyLink: 'How we check casinos',
    // Rendered from the PER-SITE `attachment.featured` pivot flag, so the same
    // casino can be a pick here and an ordinary listing on another domain.
    // Editorial control lives in the admin: Casino → Attach to Sites → Featured.
    featuredBadge: 'Our pick',
    // Heading over the casino's promoted offer — `featured_special_offer_id` on
    // the casino record, chosen in the admin.
    featuredOfferHeading: 'The offer we would take',
    // Heading over the country chips on a casino page. Links into the
    // /countries hub, which is itself per-site switchable in the admin.
    // Reused as the label above the flag strip on the listing card. Title Case
    // to match the other labels on this site.
    countriesHeading: 'Accepts Players From',
    // Heading/title tail for the per-operator bonus sub-page. Published only
    // when the operator has 2+ live offers AND admin-written intro copy.
    bonusesTitleTail: 'Bonuses & Offers',
    bonusesLink: 'See all bonuses',
    // Operator profile block — the licence, payment, support and safer-play
    // facts. Rendered only for the groups that actually have values.
    profileHeadingTail: 'in detail',
    profileIntro: 'Stated by the operator and checked against its licence where one is published. Blank fields are ones we have not verified.',
    noResults: 'No verified casinos match this filter yet.',
  },
  /**
   * The page behind one Bonus category (/bonuses/[slug]).
   *
   * Only the wrapper text lives here: the heading, the description and the
   * cards are the category's own, written in the admin, so this site never
   * puts words in a category's mouth.
   */
  bonusCategory: {
    // Composed with the category name when the admin left its description
    // empty, so the meta description is still about THIS category rather than
    // a sentence every category would share.
    metaSuffix: 'every offer of this type we currently list, with its wagering requirement and withdrawal cap stated up front.',
    countOne: 'offer in this section',
    countMany: 'offers in this section',
  },
  specialOffers: {
    pageTitle: 'Verified Casino Offers',
    pageDescription:
      'Bonuses with their wagering requirements and withdrawal caps stated up front, so nothing catches you out after you deposit.',
    // Appended to an offer's (shared) bonus text so the four sites do not ship
    // an identical meta description for the same offer.
    offerMetaSuffix: 'Wagering requirements and withdrawal caps stated up front, so nothing surprises you later.',
    claim: 'Claim Safely',
    noResults: 'No verified offers are running right now.',
    // Heading for offers filed under no bonus category — they still belong
    // on this page, so they get a home rather than disappearing.
    otherOffers: 'More Offers',
  },
  categories: {
    pageTitle: 'Browse By Category',
    pageDescription:
      'Compare licensed casinos grouped by payout speed, game type and the player-protection features they offer.',
    // Meta-description tail for a single category page. Category records are
    // shared master data, so this is what keeps the four sites distinct there.
    categoryMetaSuffix: 'each one checked for licensing, withdrawal limits and responsible-play tools before listing.',
    noResults: 'No categories to show yet.',
  },
  countries: {
    pageTitle: 'Casinos By Country',
    pageDescription:
      'Find licensed casinos that accept players from your country, with the same licensing and payout checks applied everywhere on this site.',
    // Meta-description tail for a single country page. Country records are
    // shared master data, so this is what keeps the sites distinct there.
    countryMetaSuffix:
      'each one checked for licensing, withdrawal limits and responsible-play tools before listing.',
    showCasinos: 'Show Casinos',
    noResults: 'No countries to show yet.',
    emptyCountry: 'No casinos listed for this country yet.',
    casinoCount: (n: number) => `${n} ${n === 1 ? 'casino' : 'casinos'}`,
  },
  // News — the dated feed. Separate copy from guides on purpose: the two
  // sections answer different questions, and sharing strings would make one of
  // them read as an afterthought of the other.
  news: {
    pageTitle: 'News',
    pageDescription:
      'Licensing decisions, operator changes and offer updates — what changed, when, and what it means for players.',
    backToIndex: 'All news',
    editorNote: "Editor's note",
    latest: 'Latest',
    // The rail beside the feed. It is the editor's PICK, not a measured count —
    // the site has no view tracking, and tabs over picks would be a
    // measurement we never took.
    mostPopular: 'Most Popular',
    // Under the rail, leading to the page that holds every pick.
    seeMorePopular: 'See more',
    // The Most Popular page itself.
    popularTitle: 'Most Popular News',
    popularDescription:
      'The stories our editors keep pointing readers back to — every pick, newest first.',
    // Built here rather than in the component so the wording lives with the
    // rest of the site's copy, and the plural cannot disagree with the number.
    readTime: (minutes: number) => `${minutes} min read`,
    emptyPage: 'No posts on this page.',
    empty: 'No news has been published yet.',
    // The credit under a post built from another publication's report. The
    // facts are theirs; the wording is ours.
    source: 'Source',
  },

  guides: {
    pageTitle: 'Guides',
    pageDescription:
      'Plain explanations of the terms that decide what a bonus is actually worth, and what to check before you deposit.',
    backToIndex: 'All guides',
    // The card's eyebrow and its read affordance. Here rather than inline in
    // the JSX for the same reason every other repeated string is: one place to
    // change the word, and no risk of the listing and a future card disagreeing.
    cardEyebrow: 'Guide',
    cardCta: 'Read guide',
  },
  // The forum — every published player review on the site, grouped by casino.
  //
  // ONLY the strings that are not editable in the admin panel live here. The
  // heading, eyebrow, intro, empty state and both meta strings come from
  // Sites → Forum page and are defaulted server-side (SiteForum::resolved), so
  // duplicating them here would create a second source of truth that an editor
  // could not see or change.
  //
  // What remains is number formatting: labels whose text is inseparable from a
  // count, where a free-text field would let an editor write a plural that
  // disagrees with the figure beside it.
  /**
   * The COMMUNITY forum — sections, boards, discussions, member replies.
   *
   * Separate from `forum` below, which is the combined review feed that used to
   * live at /forum and now lives at /reviews. The two features share a word and
   * nothing else, so their wording is kept apart rather than merged into one
   * block that would have to hedge about which page it described.
   */
  communityForum: {
    title: 'Community Forum',
    intro:
      'Discussions started by our editors, answered by players. Ask about a withdrawal, compare terms, or say what actually happened when you cashed out.',
    metaTitle: 'Community Forum — Player Discussions',
    metaDescription:
      'Player discussions about casino withdrawals, bonus terms and account checks. Topics opened by our editors, answered by people who played.',
    cta: 'Browse discussions',
    ctaReviews: 'Read player reviews',

    tabCategories: 'Categories',
    tabLatest: 'Latest Posts',
    tabHot: 'Hot Threads',

    // Written as functions so the plural always agrees with the figure beside
    // it — a free-text string would let "1 posts" through.
    boardTotals: (posts: number, articles: number) =>
      `${posts.toLocaleString('en-GB')} ${posts === 1 ? 'post' : 'posts'} in ${articles.toLocaleString('en-GB')} ${articles === 1 ? 'discussion' : 'discussions'}`,
    threadTotals: (posts: number, views: number) =>
      `${posts.toLocaleString('en-GB')} ${posts === 1 ? 'reply' : 'replies'} · ${views.toLocaleString('en-GB')} views`,

    statPosts: 'Posts',
    statDiscussions: 'Discussions',
    statMembers: 'Members',
    /**
     * Unused: the "Online now" tile was removed from the forum index because
     * it read 0 almost permanently. Kept because the API still returns the
     * figure and restoring the tile should not also mean re-inventing its
     * label.
     */
    statOnline: 'Online now',

    noPostsYet: 'No posts yet',

    // Day one is an EMPTY forum, so this is a real state the page must handle
    // well rather than an afterthought.
    emptyTitle: 'The Forum Opens Soon',
    emptyBody:
      'We are setting up the first discussions. In the meantime, the player reviews on our casino pages are where the conversation is happening.',
    emptyCta: 'Read player reviews',

    // Category page
    pinned: 'Pinned',
    locked: 'Locked',
    /** Badge on a reply written by the editorial team rather than a member. */
    teamBadge: 'Editorial team',
    startedBy: 'Started by',
    noDiscussions: 'No discussions in this board yet.',
    noDiscussionsBody: 'Our editors open the topics here. Check back shortly, or browse another board.',

    // Article page
    replies: (n: number) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'reply' : 'replies'}`,
    views: (n: number) => `${n.toLocaleString('en-GB')} views`,
    noReplies: 'No replies yet — be the first.',
    replyHeading: 'Join the discussion',
    replyPlaceholder: 'Share what happened, or ask a question…',
    replyButton: 'Post reply',
    replyToPost: 'Reply',
    lockedNotice: 'This discussion is closed to new replies.',
    signInPrompt: 'Sign in to reply',
    signInBody: 'Replies come from verified members, which is what keeps this readable.',
    signInCta: 'Sign in or create an account',
    olderReplies: 'Older replies',
    newerReplies: 'Newer replies',
    reportPost: 'Report',

    // "Every post", not "your first few": there is no threshold to clear any
    // more, so promising one would be untrue — a member would wait for posts
    // to start appearing instantly and they never will.
    premoderationNotice:
      'A moderator reviews every post before it appears. This stops the spam that an open gambling forum attracts on day one.',
  },

  forum: {
    // Title Case, written into the strings rather than applied with a
    // `capitalize` utility: the class would also capitalise anything an editor
    // later interpolated, and these read as labels on a stat card, not sentences.
    statReviews: (n: number) => `${n} ${n === 1 ? 'Review' : 'Reviews'}`,
    statCasinos: (n: number) => `Across ${n} ${n === 1 ? 'Casino' : 'Casinos'}`,
    statAverage: (avg: number) => `${avg.toFixed(1)} Average Rating`,
    lastActivity: 'Last Review',
    readAll: (n: number) => `Read All ${n} ${n === 1 ? 'Review' : 'Reviews'}`,
    writeOne: 'Write A Review',
    threadRating: (avg: number, total: number) =>
      `${avg.toFixed(1)}/5 From ${total} ${total === 1 ? 'Review' : 'Reviews'}`,
  },
  reviews: {
    heading: 'Player Reviews',
    empty: 'No reviews yet — be the first to share your experience.',
    formTitle: 'Write A Review',
    formIntro: 'Your review appears on this page as soon as you post it.',
    nameLabel: 'Your name',
    emailLabel: 'Email (optional, never published)',
    ratingLabel: 'Rating',
    titleLabel: 'Headline (optional)',
    bodyLabel: 'Your review',
    namePlaceholder: 'First name or nickname',
    emailPlaceholder: 'you@example.com',
    titlePlaceholder: 'One line on how it went',
    bodyPlaceholder: 'What was your experience — payouts, support, verification?',
    submit: 'Submit Review',
    // Two outcomes, because the site can run pre- or post-moderation
    // (Sites -> Publish reviews immediately). The API reports which one
    // applied; promising the wrong one is a promise the page then breaks.
    success: 'Thanks — your review is now live. Scroll up to see it.',
    successPending: 'Thanks — your review has been submitted and will appear once approved.',
    error: 'That did not send. Please check the form and try again.',
    ratingSummary: (avg: number, total: number) =>
      `${avg.toFixed(1)} out of 5 from ${total} ${total === 1 ? 'review' : 'reviews'}`,
  },
  newsletter: {
    title: 'Stay on the safe side',
    subtitle: 'Occasional updates on verified casinos and offers with terms worth reading.',
    placeholder: 'Email for new casino reviews',
    // The field's ACCESSIBLE NAME, separate from the placeholder above. A
    // placeholder is NOT a label: it disappears on the first keystroke, so
    // this is the only name the field has once somebody starts typing — and
    // it should name the field, not do the selling the placeholder does.
    emailLabel: 'Email address',
    button: 'Subscribe',
    // Shown while the address is being checked. The subscribe request now
    // waits on a live address-validation call, so the button has to say so
    // rather than just dimming for a second or two.
    checking: 'Checking…',
        // The spam line is NOT optional wording. This is a double opt-in list: an
    // unconfirmed subscriber never receives anything again, and the verify mail
    // is the single most likely message to be filtered — new sender, one link,
    // no history. Telling people where to look is the difference between a
    // signup and a dead row.
    success:
      'Thanks! Check your inbox to confirm your address and finish signing up. '
      + 'No email? Check your spam or junk folder.',
    // Shown when the API reports email_sent=false — the site is still
    // collecting addresses but its sending is switched off in the admin.
    // Promising an inbox (and a spam folder to search) for mail that will
    // never arrive is worse than not collecting the address at all.
    successNoEmail:
      "You're on the list. No confirmation email is being sent from this site right now.",
    error: 'That did not send. Check the address and try once more.',
  },
  footer: {
    // Short brand blurb in the footer, above the legal links.
    //
    // KEEP THIS UNDER ~72 CHARACTERS. The footer's brand column is
    // (1152 - 32 padding - 40 gap) / 2 = 540px at the sm: breakpoint where the
    // grid becomes two columns, and the text renders at 14px — about 77
    // characters to a line. Anything longer wraps to a second line, which is
    // what this wording was trimmed to fix. It still wraps on a phone, where a
    // single column is ~340px; that is unavoidable for any real sentence and is
    // the correct behaviour there.
    tagline:
      'An independent guide to casinos that treat players fairly — 18+.',
    // Registered postal address, shown under the copyright line as on the
    // sibling sites. The admin's Legal identity address wins when it is set
    // (layout.tsx); this is what shows until then. Keep the two identical.
    postalAddress: '25 Regent Street, London SW1Y 4PH, United Kingdom',
    disclaimer:
      'Gambling should stay entertainment, never a way to make money. Strictly 18+. Set a limit before you play and walk away when you reach it.',
  },
  // Labels on the phone-only hide / show toggle above each chip list.
  collapse: {
    casinoCategories: 'Casino categories',
    bonusTypes: 'Bonus types',
  },
  errors: {
    notFound: 'That page does not exist.',
    apiError: 'We could not load this content. Please try again shortly.',
  },
} as const
