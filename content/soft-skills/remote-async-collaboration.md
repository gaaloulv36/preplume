## Why it matters

Many engineering teams now work remotely or across time zones, and even office-based teams depend heavily on written communication. Interviewers for remote or distributed roles want evidence that you can work independently, stay visible without being micromanaged, and keep others unblocked when you are not online at the same time. Poor async habits cause delays measured in days: a question left vague, a decision made in a call nobody wrote down, a pull request without context.

## The framework

Effective async work rests on four habits: **Write clearly → Default to public → Make progress visible → Choose the right channel**.

1. **Write clearly and completely.** Each message should be understandable without a follow-up. State the context, the question or decision needed, the options and a deadline. Assume the reader is busy and in a different time zone.
2. **Default to public channels and shared documents.** Discussions in team channels, design docs and tickets create a searchable record and let others join in. Use direct messages for personal or sensitive matters.
3. **Make progress visible.** Short written updates (what I did, what's next, what's blocking me), draft pull requests early, and decision logs keep people informed without meetings.
4. **Choose the right channel.** Use async writing for updates, proposals and decisions that can wait a day. Use a call for conflict, sensitive feedback, brainstorming or when a thread has gone back and forth more than a few times. Then write down the outcome.

### The anatomy of a good async message

> **Context:** The nightly import job failed twice this week due to timeouts on the customer API.
> **Question:** Should we add retries with backoff, or move the import to a queue-based job?
> **Options:** Retries: half a day, low risk. Queue: about three days, also fixes the peak-load issue.
> **My recommendation:** Retries now, queue next sprint.
> **Need by:** Thursday, so it ships before the month-end run.

### Building trust remotely

Trust in remote teams comes from reliability and visibility: doing what you said, when you said, and making it easy to see. Add deliberate human contact too: cameras on for some meetings, informal chats, recognising others' work publicly.

## Do

- Write pull request descriptions that explain *why*, how to test, and what reviewers should focus on.
- Record important decisions (an architecture decision record or a short summary in the ticket) with the reasoning.
- Share your working hours and response expectations, and respect other people's.
- Unblock others before you sign off for the day: answer pending questions, review waiting pull requests.
- Use short recorded videos or diagrams for things that are hard to explain in text.
- Over-communicate during incidents: regular timestamped updates in one agreed channel.

## Don't

- Don't send "Hi, do you have a minute?" and wait. Ask the actual question in the first message.
- Don't make decisions in calls and leave people who weren't there out of the loop.
- Don't stay silent when you are stuck; say so early with what you have tried.
- Don't expect instant replies across time zones, or treat slow replies as disengagement.
- Don't let long threads drag on; propose a short call and write a summary afterwards.
- Don't confuse being online with being productive; outcomes matter more than green status dots.

## Phrases that work

- "Quick context, then my question: …"
- "No need to reply today; I need a decision by Thursday."
- "Here's a summary of what we decided in the call, for anyone who missed it."
- "I'm blocked on X; I've tried A and B. Could someone with access to Y take a look?"
- "This thread is getting long. Shall we do a 15-minute call and I'll post the outcome?"
- "Status: done A, working on B, at risk: C because …"

### Interview story angles

Good stories for this topic include: a project you delivered with people in another time zone, a time written documentation prevented a problem, or a process you introduced to reduce meetings. For example: [FILL IN: a time clear written communication or async practice made a measurable difference in your work].

## Practice prompts

1. Rewrite a vague message you might typically send (for example, "The deployment is broken, any ideas?") into a complete async message using the context / question / options / recommendation / deadline structure.
2. Prepare a STAR story about working effectively with a distributed team: [FILL IN: a project or situation]. Make the Action specific about the communication habits you used.
3. Write the pull request description you would want to receive for a change that adds a retry policy to an HTTP client in a .NET service, including why, how to test and what to review carefully.
