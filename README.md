# Designing an AI-Augmented Onboarding System

**Architecture and evaluation of a conversational knowledge assistant**

Master's thesis (two-year), Department of Computer and Systems Sciences (DSV), Stockholm University, 2026.
Programme: Strategic Information Systems Management. Supervisor: Jalal Nouri.

📄 **[Read the thesis (PDF)](thesis/Designing-an-AI-Augmented-Onboarding-System.pdf)**

**Experience the system https://nordlight-onboard-assistant.lovable.app**

---

## The problem

The knowledge a new employee needs is spread across documents, tools and colleagues, while remote and hybrid work removes many of the informal exchanges through which newcomers resolve small uncertainties. Conversational assistants answering from an organization's own documents are increasingly deployed in response.

That creates a practical problem: **newcomers cannot independently verify whether a fluent answer is accurate, current, or applicable to their role.** It creates a theoretical one too, since research on communicating system uncertainty has primarily studied users who have the domain knowledge to evaluate what a system tells them — which newcomers, by definition, lack.

## Research questions

**RQ1** — How should a conversational AI onboarding assistant communicate uncertainty, including when information may be outdated, and route unresolved questions between documentable knowledge and human judgment?

**RQ2** — How do new employees experience these design choices in realistic onboarding situations?

## Method

Design Science Research, chosen over an interview study of current practice or a controlled experiment, because the research question asks how a system *should* be designed and the target mechanisms are not combined in existing tools.

A layered onboarding architecture was designed and its core conversational assistant implemented. Sixteen participants worked through four onboarding situations in a fictional organization. Data collection combined interaction logs, end-of-situation decisions, a questionnaire and two follow-up interviews.

![Architecture](figures/fig_architecture.png)

## The four mechanisms

Three kinds of limit, four mechanisms. The epistemic limit needs two — one to decide whether to answer, one to decide where an unanswered question should go. The other two limits need one signal each.

| Mechanism | Limit it answers | How | Evaluation outcome |
|---|---|---|---|
| **Confidence gate** | Epistemic | Calculated. Where retrieval returns nothing, the model is not called and the response is fixed text | Supported |
| **Gap classifier** | Epistemic | Calculated. Labels an unresolved question a documentation gap or one needing a person | Supported |
| **Staleness signal** | Currency | Signalled. The answer carries the date its source was last confirmed, taken from metadata | Not established |
| **Access caveat** | Entitlement | Signalled. Marks material a role may not be entitled to act on | Not assessable |

The gate sits **before** the model, so the statement that a question is not covered cannot itself be generated in error.

## What the evaluation found

**Participants readily recognized the assistant's limits but struggled to act on them.** Clarity that it could not fully answer received the highest questionnaire mean (M = 4.12, Mdn = 4.5); help in deciding what to do next the lowest (M = 2.88, Mdn = 3.0). Over half of all recorded decisions ended with participants intending to check with a person.

**Routing by documentability alone does not work.** The system's classification agreed with a manual coding on 78.3% of unresolved questions (κ = 0.58). Eleven of the thirteen disagreements ran in one direction, and ten of those concerned questions about the newcomer's own position — who approves what, who should be looped in. That is a limit of codified organizational knowledge rather than of retrieval: a classifier built on an explicit–tacit binary has no category for knowledge that resides in organizational routines and shared norms.

**The staleness signal reached half the sample and its effect could not be established.** A signal that works by preventing an action cannot be evaluated by asking people how useful it was.

### Design knowledge produced

Four design propositions were set out before implementation and revised against the evidence. One split in two during the evaluation, giving five revised statements.

| | Revised proposition | Status |
|---|---|---|
| DP1a | An unresolved response should state the limit, the reason for it, and a named route out of it, in that order | Supported |
| DP1b | A gate conditioned on whether retrieval returned anything does not cover retrieval that returns an unrelated document. Relevance, not emptiness, is the quantity the gate needs | Supported |
| DP2 | Routing by documentability requires a model of the asker. Without one, a question that turns on the asker's own position should default to a person | Supported |
| DP3 | A signal that works by preventing an action cannot be evaluated by asking how useful it was. It requires a behavioral comparison | Not established |
| DP4 | (Unchanged — no contrast was created, so it was never placed where it could be tested) | Not assessable |

One further proposition is offered **for test rather than as a finding**: where a user cannot verify an output, a signal intended to calibrate reliance may raise it. Both interviewees read an admission of ignorance as evidence of candor, where Kim et al. (2024) found first-person uncertainty *reduced* reliance among users who could check the answer. Two elicited accounts cannot settle this; verifiability is proposed as the boundary condition separating the two results.

## Limitations

Sixteen participants, no baseline condition, and a fictional setting in which participants had no personal stake in the outcomes. A single coder. Participants did not all encounter the same artifact: language model calls began failing part-way through data collection, so 52 of 138 responses came from the deterministic fallback.

These are set out in full in Section 5.5 of the thesis. They are listed here rather than left to be discovered, which is the same commitment the artifact itself is built on.

## Repository contents

```
thesis/      The full thesis as submitted (PDF)
prototype/   Core server logic of the conversational assistant — see prototype/README.md
figures/     Architecture figure and the figure-generating scripts — see figures/README.md
data/        Aggregate results only — see data/README.md for why
```

## Author

Xueqin Tian (Echo) · Stockholm
