## Why it matters

Every engineering team disagrees: about architecture, priorities, code style, deadlines. Interviewers ask about conflict because they want to know two things: will you speak up when something is wrong, and can you do it without damaging relationships? Someone who never disagrees is a risk; so is someone who disagrees with everything, or who cannot let go after a decision is made.

The ideal answer shows courage, curiosity and maturity: you raised the issue, you listened, you used evidence, and once a decision was made you committed to it.

## The framework

Use **Understand → Align → Evidence → Decide → Commit**.

1. **Understand their position, and the interest behind it.** A position is what someone wants ("use MongoDB"); an interest is why ("we need to ship the prototype quickly and the schema keeps changing"). Most disagreements are between positions; solutions live at the level of interests.
2. **Align on the goal.** Find the shared objective before debating solutions. "We both want this to be reliable at launch and cheap to change later."
3. **Bring evidence, not volume.** Benchmarks, a small spike, incident data, user research, a written comparison of options. Evidence depersonalises the debate.
4. **Decide how to decide.** If you still disagree, agree on who makes the call or what criteria settle it. Escalation is fine when it is transparent and framed as "help us decide", not "tell them they're wrong".
5. **Disagree and commit.** Once decided, support the decision fully, including in front of others. If new evidence appears later, raise it through the same channel.

### Shape of a strong interview story

- Situation: a real disagreement with real stakes (a design choice, a deadline, scope).
- Your action: how you sought to understand, what evidence you gathered, how you kept it respectful.
- Result: the decision and outcome, *including if your view didn't win*.
- Reflection: what you learned about the other person, about yourself or about the process.

Stories where you turned out to be wrong, or where the compromise was better than either original idea, are often the most convincing.

## Do

- Disagree in private first where possible, and with the person directly rather than about them.
- Restate their view in your own words before you argue against it: "So your concern is that the queue adds operational complexity we're not staffed for. Is that fair?"
- Use "I" statements and focus on the work: "I'm worried this approach makes rollback hard" rather than "your design is wrong".
- Propose a time-boxed experiment when opinions are evenly matched: "Let's spike both for two days and compare."
- Record the decision and the reasoning (an architecture decision record is perfect for this).
- Acknowledge publicly when the other person was right.

## Don't

- Don't tell a story where the other person is a villain and you are the hero. Interviewers hear that as blame.
- Don't pick a trivial disagreement (tabs versus spaces) or one that was never resolved.
- Don't escalate as a first move, or go around someone without telling them.
- Don't keep relitigating a decision after the team has committed.
- Don't confuse being passive with being collaborative: staying silent about a serious risk is not a virtue.
- Don't let a technical disagreement become personal, in either direction.

## Phrases that work

- "Help me understand what you're optimising for here."
- "I think we agree on the goal; where we differ is on how to get there."
- "Can we write down the options and the criteria, and see where that leads?"
- "I see it differently, and here's the data that makes me think so."
- "I still have a concern about X, but I'm happy to go with this and I'll help make it work."
- "In hindsight, their approach handled a case I hadn't considered."

### Conflict with a manager or stakeholder

The same framework applies, with more care around timing and framing. Present risks as information they need for their decision, offer options, and accept that they may weigh things differently because they see constraints you don't.

## Practice prompts

1. Prepare a STAR story about a technical disagreement: [FILL IN: a design or technology choice you disagreed with]. Make sure the Action shows how you understood the other person's interests, not just how you argued.
2. Prepare a second story where the decision went *against* you. Practise describing how you committed to it and what happened afterwards, without sounding bitter.
3. Role-play: a product manager insists on shipping an AI feature without guardrails to hit a demo date. Write the first three sentences you would say to open the conversation, using the align-on-the-goal step.
