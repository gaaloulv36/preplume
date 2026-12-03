## Why it matters

In coding, system design and technical Q&A rounds, interviewers assess *how* you think at least as much as whether you reach the right answer. Silence gives them nothing to evaluate; a wrong answer delivered with false confidence is worse. Every senior engineer meets questions they cannot answer. The candidates who do well are those who reason in the open, handle gaps honestly and show how they would find out.

Saying "I don't know" well is a sign of seniority: it shows you know the edges of your knowledge, which is exactly what you need when designing systems that other people depend on.

## The framework

### Thinking aloud: Clarify → Plan → Narrate → Check

1. **Clarify.** Restate the problem and ask about constraints before solving. "Just to confirm: the input can be empty, and we care about time more than memory?" In system design: expected load, consistency needs, latency targets.
2. **Plan.** Outline your approach before you write code or draw boxes. "I'll start with a brute-force solution to make sure I understand it, then optimise with a hash map."
3. **Narrate decisions, not keystrokes.** Explain *why*, not *what*. "I'm using a dictionary here because lookups need to be constant time" rather than "now I'm typing a for loop".
4. **Check.** Walk through an example, test an edge case, state the complexity, and mention what you would improve with more time.

### Saying "I don't know": Admit → Reason → Bridge → Offer

1. **Admit it plainly.** "I haven't worked with that directly."
2. **Reason from what you do know.** "But I'd expect it to work like X, because it's solving the same problem as Y, which I've used."
3. **Bridge to adjacent experience.** "The closest thing I've done is … where we had a similar trade-off."
4. **Offer how you would find out.** "In practice I'd check the docs and write a quick spike to verify the behaviour under load."

This turns a gap into evidence of reasoning, honesty and learning ability.

### When you get stuck

Say so and describe where: "I'm stuck on how to avoid recomputing this. Let me think about what information I could cache." Interviewers often give hints; taking a hint well is a positive signal, not a failure.

## Do

- Ask clarifying questions in the first minutes; it is expected, not a weakness.
- Think in layers: get a working simple solution, then improve it.
- Name trade-offs as you go ("this is simpler but uses more memory").
- Check in occasionally: "Does this direction make sense, or would you like me to focus on something else?"
- Correct yourself openly when you spot a mistake. "Actually, that breaks for duplicate keys; let me fix it."
- Distinguish between "I know", "I believe" and "I'm guessing" in your language.

## Don't

- Don't go silent for long stretches. If you need to think, say "Let me think about this for a moment" and then share what you concluded.
- Don't bluff. Experienced interviewers will probe, and a confident wrong answer damages your credibility on everything else.
- Don't say only "I don't know" and stop; always follow it with reasoning or a way to find out.
- Don't narrate every keystroke; it fills time without showing judgement.
- Don't dismiss the interviewer's hint or argue with it before trying it.
- Don't apologise repeatedly. One acknowledgement is enough; then move forward.

## Phrases that work

- "Before I start, can I check a few assumptions?"
- "My first instinct is … but let me consider the edge cases."
- "I'm going to go with the simpler approach first and then optimise."
- "I don't know the exact answer, but here's how I'd reason about it."
- "I'm fairly confident about the first part; the second part is an educated guess."
- "Good point, I hadn't considered that. That changes my approach because …"

### Examples from the .NET and AI world

- "I don't know the exact internals of how the garbage collector compacts the large object heap, but I know it's treated differently from the small object heaps, which is why pooling large buffers matters."
- "I haven't used that vector database, but the questions I'd ask are its index type, filtering support and how it handles updates, because those are what mattered with the ones I have used."

## Practice prompts

1. Solve a small coding problem out loud while recording yourself (for example, finding the first non-repeating character in a string). Listen back and count the silences longer than ten seconds, and whether you clarified constraints first.
2. Pick three technical questions you cannot fully answer today (check your weakest topics in this app). For each, practise an Admit → Reason → Bridge → Offer answer out loud.
3. Ask someone to give you a system design prompt (such as "design a rate limiter for a public API") and spend the first five minutes only clarifying and planning aloud. Write down the clarifying questions you asked and which ones you missed.
