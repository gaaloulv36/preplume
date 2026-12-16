# Fields Phase 4: Marketing — Design

**Date:** 2026-12-17
**Builds on:** the fields foundation, and the Mechanical and Electrical phases. Mostly content. It makes `marketing` ready, with no features. This is the first business field.

## Content

Six sections, one topic each, about 72 original cards (about 12 per topic):

| Section (id) | Topic (id) | Card ids | Covers |
|---|---|---|---|
| Strategy & Brand (`mkt-strategy`) | `mkt-strategy-brand` | `mks-NN` | segmentation, targeting and positioning, value proposition, brand equity and architecture, market research, competitive analysis, marketing mix, brand vs performance |
| Digital Channels & Campaigns (`mkt-digital`) | `mkt-digital-channels` | `mkd-NN` | SEO, paid search, paid social, email and lifecycle, marketing automation, affiliates and influencers, landing pages, campaign planning |
| Analytics & Experimentation (`mkt-analytics`) | `mkt-analytics-metrics` | `mka-NN` | CAC, LTV, payback, ROAS vs ROI, funnels and cohorts, attribution models, incrementality, marketing mix modelling, A/B tests, consent and privacy |
| Content, Copy & Social (`mkt-content`) | `mkt-content-social` | `mkc-NN` | content strategy, editorial planning, copywriting, creative briefs, community management, PR and crisis response, AI-assisted content |
| Product Marketing & Growth (`mkt-growth`) | `mkt-product-growth` | `mkg-NN` | go-to-market, messaging, pricing and packaging, sales enablement, activation and retention, referral loops, product-led vs sales-led |
| Case Questions & Budgeting (`mkt-cases`) | `mkt-cases-budget` | `mkx-NN` | launch a product, fix a falling campaign, split a budget, enter a market, B2B vs B2C plans, present results to a CFO |

Rules (as for the other fields):
- Every card has a `shortAnswer` (≤ 3 sentences, 10–80 words, ≤ 400 characters) and a `level`. Full answers are 120–300 words.
- Level mix: about 18% junior, 38% mid, 30% senior, 14% olympian. The global share stays within 10–15% for both sets.
- All writing is original. Frameworks (STP, 4Ps, AIDA, Jobs to be Done) may be named and explained in our own words.

Rules specific to Marketing:
- **No invented statistics.** Don't state benchmarks as facts ("email returns 36:1", "the average CTR is 2%"). Numbers in worked examples are labelled as examples, and their arithmetic must be right.
- **Show the judgement.** Many questions have no single right answer. Those cards say what the answer depends on, and what a strong candidate would ask first.
- **Time-sensitive claims.** Avoid details of ad platforms, cookies and analytics tools that change often. Where one is needed, word it so it stays true.
- **Privacy law.** Statements about consent, GDPR and ePrivacy must be correct, and must not read as legal advice.
- **Personal experience.** Cards like "tell me about a campaign you ran" use `[FILL IN: …]` markers and never invent results.
- **Case cards** (`mkx`) follow one outline: Clarify, Diagnose or size, Plan, Budget, Measure, Risks.

## Job Match

Use specific phrases such as "performance marketing", "paid search", "Google Ads", "Meta Ads", "marketing automation", "HubSpot", "brand strategy", "demand generation", "go-to-market strategy", "SEO specialist", "media buying".

Software ads must not match. Front-end ads mention "SEO", "Google Analytics", "A/B testing", "content", "landing pages" and "conversion", so none of those is used alone. A test covers a front-end ad containing all of them.

## Platform

- Marketing becomes `ready`, so no field is coming soon any more. Tests that use a real coming-soon field move to fixtures, and the picker, switcher and README copy must read correctly with none left.
- No other code changes are expected.

## Review

An independent reviewer reads every card as a senior marketer. They check metric definitions, arithmetic, statistical claims about A/B tests and attribution, privacy statements and invented benchmarks.

## Non-goals

Interactive case practice with scoring; calculation practice; field-specific behavioral cards.
