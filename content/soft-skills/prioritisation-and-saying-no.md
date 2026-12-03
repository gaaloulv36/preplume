## Why it matters

There is always more work than time. Senior engineers are expected to choose well, protect the team's focus and make trade-offs visible rather than silently working weekends or quietly dropping things. Interviewers ask "How do you prioritise?" and "Tell me about a time you had to say no" to see whether you reason about impact and cost, and whether you can push back without becoming the person who blocks everything.

## The framework

### Prioritise: Impact × Urgency ÷ Effort, then check dependencies

1. **List everything** competing for time, including the invisible work: on-call, reviews, tech debt, interviews.
2. **Estimate impact** in outcome terms: users affected, revenue, risk reduced, hours saved per week.
3. **Consider urgency and cost of delay.** A contract deadline, a security fix or a dependency for another team costs more each day it waits; a nice-to-have does not.
4. **Estimate effort roughly** (small / medium / large is usually enough).
5. **Check dependencies and risk.** Some low-impact items unblock high-impact ones; some high-risk items should go first so you learn early.
6. **Make the order visible** and agree it with the people who own the priorities (usually a product owner or manager).

Simple tools are enough: an impact/effort 2×2, or MoSCoW (must, should, could, won't) for scope within a release. The tool matters less than the conversation it enables.

### Saying no: the "No, but" / "Yes, if" pattern

A good no is really a trade-off offer.

1. **Acknowledge the request and its value.** "I can see why this matters for the client demo."
2. **Make the cost explicit.** "If we take it on this sprint, the payment retry work slips by about a week."
3. **Offer options.** "We could do a smaller version now, do it after the release, or swap it in for the reporting work."
4. **Let the right person decide**, and confirm the decision in writing.

"Not now" and "not this way" are often better than a flat "no".

## Do

- Ask "what problem are we solving, and what happens if we don't?" before accepting any urgent request.
- Distinguish between urgent and important; protect time for important, non-urgent work like reliability and debt.
- Make capacity visible (a board, a sprint plan) so trade-offs are obvious to everyone, not just you.
- Re-prioritise openly when new information arrives, and tell people whose work moved.
- Keep a small buffer for the unexpected; plans at 100% capacity always fail.
- In interview stories, quantify the trade-off and show what you deliberately did *not* do.

## Don't

- Don't say yes to everything and then miss commitments; that destroys trust faster than a clear no.
- Don't prioritise by who shouts loudest or most recently.
- Don't say no without an alternative or an explanation.
- Don't make product priority decisions alone that belong to the product owner; give them the information and your recommendation.
- Don't treat technical debt as something you only fix in secret. Make its cost visible and negotiate time for it.
- Don't confuse being busy with being effective.

## Phrases that work

- "Happy to help. What's the deadline driving this, and what happens if it lands next sprint instead?"
- "If we add this, something else has to move. Which of these matters more to you?"
- "I can do a smaller version by Friday, or the full version in two weeks."
- "Not now, but let's put it on the list for the next planning session."
- "My recommendation is to do X first, because it unblocks Y and reduces the risk on Z."
- "Just so we're aligned: we're pausing A to deliver B, and I'll update the stakeholders."

### Prioritising under pressure

In an incident or crunch, narrow the goal: restore service before finding root cause; ship the critical path before polish. Say out loud what you are deliberately deferring, so it isn't forgotten.

## Practice prompts

1. Prepare a STAR story about prioritising under pressure: [FILL IN: a time several urgent things competed for your time]. Make the Action explicit about the criteria you used and what you chose not to do.
2. Role-play: a senior stakeholder asks you directly to add "a quick AI chatbot" to the product before a conference in two weeks, while your team is mid-way through a migration. Write your response using the "No, but / Yes, if" pattern.
3. List the work currently competing for your attention [FILL IN: your actual list] and place each item on an impact/effort 2×2. Write one sentence justifying your top choice as you would to a manager.
