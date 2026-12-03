## Why it matters

Companies increasingly want engineers who understand *why* they are building something, not just how. Product-minded engineers ask better questions, cut unnecessary scope, spot cheaper solutions and catch problems before users do. In interviews, product thinking shows up in system design ("Who are the users and what do they need?"), in behavioural rounds ("Tell me about a feature you shaped") and especially in AI roles, where the hardest question is often whether an LLM is the right tool at all.

## The framework

Use **Problem → User → Outcome → Smallest test → Cost**.

1. **Problem.** What problem are we solving, and how do we know it is real? Look for evidence: support tickets, usage data, user interviews, lost deals. "Users want AI search" is a solution; "users can't find answers in our documentation and open tickets instead" is a problem.
2. **User.** Who exactly has the problem, how often, and what do they do today? The workaround tells you a lot about how painful the problem is.
3. **Outcome and metric.** What would change if we succeeded, and how would we measure it? Choose one primary metric (for example, a reduction in support tickets on a topic) and guardrail metrics that must not get worse (latency, cost, error rate, customer satisfaction).
4. **Smallest test.** What is the cheapest way to learn whether this works? A prototype, a feature flag for a small group, a manual process behind the scenes, an A/B test. Build the minimum that tests the riskiest assumption.
5. **Cost of ownership.** Every feature has to be run, monitored, secured and maintained. For AI features, include model and token costs, latency, evaluation effort and the risk of wrong answers.

### Product thinking for AI features

Before building an LLM feature, ask:

- Would a simpler approach work (search, rules, a better form)?
- What happens when the model is wrong, and who notices?
- How will we evaluate quality before and after launch?
- What is the cost per request at the expected volume?
- What data is sent to the model, and is that acceptable?

Asking these questions is not being negative; it is how good AI features get built.

### Shaping scope

Engineers often contribute most to product decisions by proposing scope options: "We could solve 80% of this with a simpler version in a week; the remaining edge cases would take a month." Giving product owners such options is a strong signal of senior product sense.

## Do

- Ask "What problem does this solve?" and "How will we know it worked?" early, politely and often.
- Use the product yourself, read support tickets and, where possible, listen to user research sessions.
- Propose metrics and instrumentation as part of the design, not as an afterthought.
- Offer cheaper alternatives when the requested solution is expensive.
- Follow up after launch: check the metrics and share what you learned, even when the result is disappointing.
- Respect the product manager's role; contribute evidence and options, not unilateral decisions.

## Don't

- Don't treat requirements as fixed when they are based on assumptions you can test cheaply.
- Don't gold-plate: building for a scale or flexibility nobody needs yet is a product mistake as well as an engineering one.
- Don't build an AI feature because it is fashionable; start from the user problem.
- Don't measure only output (features shipped) instead of outcomes (problems solved).
- Don't ignore operational cost; a feature that is expensive to run can be a net loss.
- Don't overstep: product thinking means informing decisions, not taking over product management.

## Phrases that work

- "Before we design this, can we clarify which user problem we're solving?"
- "How will we know in a month whether this was worth building?"
- "There's a simpler version that gets most of the value. Want me to sketch both?"
- "What's the riskiest assumption here, and how could we test it cheaply?"
- "If the model gets this wrong, what's the impact for the user?"
- "Here's what the metrics showed after launch, and what I'd suggest next."

### Interview story angles

Good stories show you changing *what* was built, not just how: reducing scope, choosing a non-AI solution, adding a metric that revealed a problem, or killing a feature that wasn't working. For example: [FILL IN: a time you questioned or reshaped a requirement and what happened].

## Practice prompts

1. Take a feature you have worked on [FILL IN: a feature] and write its Problem, User, Outcome metric, Smallest test and Cost of ownership in five sentences. Note which one you knew least about at the time.
2. A product owner asks for "an AI assistant that answers customer questions about their orders". List five questions you would ask before estimating, and propose the smallest version that tests the riskiest assumption.
3. For an LLM feature of your choice, define one primary success metric and three guardrail metrics (for example latency, cost per request and the rate of incorrect answers), and explain how you would measure each.
