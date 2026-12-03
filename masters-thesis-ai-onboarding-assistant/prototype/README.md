# Prototype — core assistant logic

`assistant.server.ts` is the server-side logic of the conversational assistant evaluated in the thesis. It is the one file where all four mechanisms meet, which is why it is the part of the prototype published here.

The surrounding application (React front end, authentication, the knowledge base documents and the team directory) is not included.

## How a question is handled

The order matters, and it is the design decision the thesis defends.

**1. Retrieval runs first, deterministically.** `matchDocumentsScored` scores every knowledge-base document by keyword and title overlap against the question, with light typo tolerance (`fuzzyEqual`, one edit) and a skip list of generic title words. A token matching a document's **title** contributes two strong points; the threshold is four.

**2. The gate decides whether the model is called at all.** If nothing clears the threshold, `fallbackAnswer` returns fixed text and the model is never invoked. This is the reason the gate sits in front of the model rather than inside it: a statement that a question is not covered cannot itself be hallucinated.

**3. Unresolved questions are classified.** `classifyGap` returns `doc_gap` or `human_routing` from two pattern sets — `HUMAN_ROUTING_PATTERNS` (the answer depends on who is asking, their team, or the situation) and `DOC_GAP_PATTERNS` (the same answer for everyone, and could be written into policy). Documentation-gap cues win over routing cues.

**4. Routing points somewhere concrete.** `suggestPerson` and `directoryOwner` resolve a named owner from the team directory, so a "needs a person" answer names one.

**5. Currency and entitlement are signalled, not calculated.** `isStale` / `humanAge` read the document's own last-confirmed date (threshold: 91 days); `CONTRACTOR_CAVEAT` marks material a role may not be entitled to act on.

## What the evaluation showed about this code

Two findings in the thesis are findings about **this file specifically**, and both are limitations rather than successes:

**The gate conditions on emptiness, not relevance.** Of nineteen unanswerable questions put to the assistant, ten were answered from a document that does not address them — among them a question about the metro answered from an account of client lunches. Two words matching a document title are enough to reach the threshold, one of them an auxiliary verb. The mechanism is visible in the code: tokens are kept when `length >= 4`, which admits words like *does*, and the nine entries in `TITLE_SKIP_TOKENS` are all domain words (`work`, `team`, `policy`, `process`, …) — no function word is excluded from title matching. **Relevance, not emptiness, is the quantity the gate needs.**

**The classifier has no category for knowledge that depends on the asker.** `classifyGap` implements an explicit–tacit binary. Knowledge that is tacit *and collective* — residing in organizational routines and shared norms — fits neither label, so such questions are forced into an ill-fitting one. Eleven of thirteen disagreements with a manual coding ran in this one direction.

Both are written up in Sections 4.5.7 and 4.5.8 of the thesis, and stated as revised propositions DP1b and DP2.

## Running it

Not runnable as published: the file expects the application's database client, knowledge-base tables and a `LOVABLE_API_KEY` environment variable. No keys are contained in this repository. The deterministic parts (`matchDocumentsScored`, `classifyGap`, `isStale`) are pure functions and can be exercised on their own.
