## Why it matters

Senior engineers are paid partly for their ability to help other people make good decisions. Product owners, sales, executives and customers depend on you to translate technical reality (risk, cost, uncertainty) into something they can act on. Interviewers test this directly ("Explain how an API works to my grandmother") and indirectly, by watching how you explain your own projects.

If you cannot explain why a refactor matters, it will never get prioritised. If you cannot explain why an LLM feature sometimes gives wrong answers, someone will promise customers it never does.

## The framework

Use **Outcome → Options → Recommendation → Ask**.

1. **Outcome first.** Start with what the listener cares about: users, money, risk, time. "If we ship as planned, there's a real chance checkout slows down on Black Friday."
2. **Explain only as much mechanism as the decision needs.** Use one analogy, not five. "Right now every page asks the database the same question again and again. A cache is like keeping the answer on a sticky note."
3. **Options with trade-offs.** Two or three options, each with cost, benefit and risk in their terms. "Option A: two extra weeks, solves it properly. Option B: three days, buys us this season, but we'll pay it back later."
4. **Recommendation.** Say what you would do and why. Stakeholders want your judgement, not just a menu.
5. **Ask.** End with the decision or input you need. "Can we agree on Option B and schedule A for next quarter?"

### Translating common technical topics

| Technical | Stakeholder framing |
| --- | --- |
| Technical debt | "Every change in this area takes about twice as long as it should; fixing it makes future features cheaper and safer." |
| Estimates | Give a range and a confidence level: "Most likely three weeks; could be five if the legacy integration fights us." |
| LLM hallucination | "The model predicts plausible text; it doesn't look things up unless we make it. We reduce wrong answers by grounding it in our documents and checking outputs." |
| Latency / scaling | "How long a customer waits, and what happens when ten times more of them arrive at once." |
| Security risk | Likelihood and impact: "Unlikely, but if it happens, customer data is exposed and we'd have to notify them." |

### Check understanding

Ask the listener to play it back or ask what decision they would make. "Does that give you what you need to decide?" is better than "Does that make sense?", which almost everyone answers with "yes".

## Do

- Find out what the person cares about before you explain: deadline, budget, customer, risk.
- Use concrete numbers and ranges instead of adjectives ("about 200 ms slower" rather than "quite slow").
- Use visuals for anything with more than three moving parts: a simple box-and-arrow sketch beats a paragraph.
- Be honest about uncertainty, and say what you will do to reduce it ("I'll know more after a two-day spike").
- Write a short follow-up summary of the decision so everyone remembers the same thing.
- Respect their expertise: a product owner knows the customer better than you do.

## Don't

- Don't open with the architecture or the acronyms. "So we have a Kubernetes cluster with…" loses most listeners immediately.
- Don't simplify until it becomes untrue. Analogies should clarify, not mislead.
- Don't present a problem without at least one proposed path forward.
- Don't hide bad news or bury it in detail; state it plainly and early.
- Don't be condescending ("It's quite technical, you wouldn't follow"). If they don't follow, the explanation needs work.
- Don't give a single-point estimate you know is optimistic just to end the meeting.

## Phrases that work

- "The short version is … do you want the detail behind it?"
- "What this means for customers is …"
- "There are two ways we can go. The trade-off is speed now versus cost later."
- "My recommendation is … because …"
- "I'm about 70% confident in that estimate; the main unknown is …"
- "What would help you most: a decision today, or a fuller comparison by Friday?"

## Practice prompts

1. Explain to a product owner, in under two minutes, why a feature built on an LLM needs an evaluation set before launch. Use one analogy and end with a clear ask.
2. Pick a real piece of technical debt you know about [FILL IN: an area of a system you have worked on] and write a three-sentence business case for fixing it, with no jargon.
3. Explain the difference between synchronous and asynchronous processing (for example, a queue between two services) to someone from sales, then ask them to explain it back. Note where they got confused.
