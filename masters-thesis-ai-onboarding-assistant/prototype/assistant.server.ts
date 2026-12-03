import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { ExternalResource } from "./resources";
import {
  LANGUAGE_REPLY,
  SESSION_REPLY,
  VAGUE_REPLY,
  isNonEnglish,
  isSessionQuestion,
  isVague,
  isContentless,
  paraphraseHits,
  repeatWording,
  FRESHNESS_REPLY,
  DEADLINE_REPLY,
  isBuddyQuestion,
  isManagerQuestion,
  isContractOwnerQuestion,
  CONTRACT_OWNER_REPLY,
  CONTRACT_OWNER_FOLLOWUP,
  isFreshnessQuestion,
  isUnspecifiedDeadline,
  isMetaQuestion,
  META_FALLBACK,
  isTeamWorkQuestion,
  teamWaysDocId,
  stemToken,
  isAccessQuestion,
  isRoleQuestion,
  isHoursQuestion,
  isWhichDocumentQuestion,
  isSickOrInjuryQuestion,
} from "./assistant-routing";

export type SourceRef = {
  id: string;
  title: string;
  lastConfirmed: string;
  isStale: boolean;
  contentType: "general" | "team_specific" | "tacit_norm";
  /** External reference for this document, when the knowledge base has one. */
  url?: string | null;
  accessRestricted?: boolean;
  scope?: string | null;
};

export type AssistantPayload = {
  role: "assistant";
  content: string;
  sources: SourceRef[];
  confident: boolean;
  retrievalHit: boolean;
  gapType: "doc_gap" | "human_routing" | null;
  feedback: null;
  feedbackDetail: null;
  /** Advisory external reading. Never a Nordlight source, never affects coverage. */
  furtherReading: ExternalResource | null;
  /** Directory match for human-routing answers; absent for normal answers. */
  routedPerson?: RoutingSuggestion | null;
  /** Analysis record of what was shown; does not affect the answer. */
  responseMode?: "covered" | "partly_covered" | "needs_person" | "about_session";
  stalenessShown?: boolean;
  accessNoteShown?: boolean;
};

type KnowledgeDoc = {
  doc_id: string;
  title: string;
  content: string;
  keywords: string[];
  last_confirmed: string;
  access_restricted: boolean;
  scope: string | null;
  content_type: string;
  source_url: string | null;
};

const THREE_MONTHS_MS = 1000 * 60 * 60 * 24 * 91;

export function isStale(lastConfirmed: string, now = Date.now()) {
  return now - new Date(lastConfirmed).getTime() > THREE_MONTHS_MS;
}

export function humanAge(lastConfirmed: string, now = Date.now()) {
  const days = Math.max(0, Math.floor((now - new Date(lastConfirmed).getTime()) / 86400000));
  if (days >= 60) {
    const months = Math.floor(days / 30);
    return `${months} month${months === 1 ? "" : "s"}`;
  }
  const weeks = Math.max(1, Math.floor(days / 7));
  return `${weeks} week${weeks === 1 ? "" : "s"}`;
}

/** Common misspellings normalised before matching, so typos still reach the right document. */
const TYPO_FIXES: Record<string, string> = {
  salaty: "salary", salery: "salary", salaray: "salary",
  recieve: "receive", recived: "received", recieving: "receiving",
  payslp: "payslip", paysli: "payslip", paysllip: "payslip", payslipps: "payslips",
  autho: "auth", authorisation: "authorization", autorisation: "authorization",
  expence: "expense", expences: "expenses", reimbursment: "reimbursement",
  vacaction: "vacation", holliday: "holiday", payrol: "payroll",
  kivraa: "kivra", bankid: "bankid", standup: "standup",
};

/** True when two tokens differ by at most one edit (both length >= 5). */
function fuzzyEqual(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || a.length < 5 || b.length < 5) return false;
  let edits = 0;
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Generic words that appear in many titles; matching them says nothing about the question. */
const TITLE_SKIP_TOKENS = new Set([
  "work", "working", "team", "policy", "process", "guide", "ways", "general", "support",
]);

/** Deterministic step 1: keyword matching with scores, run before any model call. */
export function matchDocumentsScored(question: string, docs: KnowledgeDoc[]) {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ")} `;
  const rawTokens = q.split(" ").filter((t) => t.length >= 4);
  const tokens = rawTokens.map((t) => TYPO_FIXES[t] ?? t);
  const stems = new Set(tokens.map(stemToken));
  const aliasHits = paraphraseHits(question);
  if (isAccessQuestion(question)) aliasHits.push("it-access");

  const scored = docs.map((doc) => {
    let score = 0;
    // Strong hits exclude fuzzy one-edit guesses, so a stray near-miss word
    // cannot make an unrelated document look relevant.
    let strong = 0;
    for (const raw of doc.keywords ?? []) {
      const kw = raw.toLowerCase();
      if (kw.includes(" ")) {
        if (q.includes(` ${kw} `)) { score += 3; strong += 3; }
      } else if (tokens.includes(kw)) {
        score += 2; strong += 2;
      } else if (kw.length >= 4 && stems.has(stemToken(kw))) {
        score += 2; strong += 2;
      } else if (tokens.some((t) => fuzzyEqual(t, kw))) {
        score += 2;
      }
    }
    const title = doc.title.toLowerCase();
    for (const token of new Set(tokens)) {
      if (TITLE_SKIP_TOKENS.has(token) || TITLE_SKIP_TOKENS.has(stemToken(token))) continue;
      if (title.includes(token) || title.includes(stemToken(token))) { score += 2; strong += 2; }
    }
    if (aliasHits.includes(doc.doc_id)) { score += 5; strong += 5; }
    return { doc, score, strong };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** Top keyword matches (up to 3), without scores. */
export function matchDocuments(question: string, docs: KnowledgeDoc[]) {
  return matchDocumentsScored(question, docs).slice(0, 3).map((s) => s.doc);
}

/** Answer depends on who the person is, their team or the situation. */
const HUMAN_ROUTING_PATTERNS = [
  /\bwho (owns|is responsible|handles|decides|approves|should|do i|can i|to (ask|involve|talk))\b/,
  /\b(owns?|owner of)\b.*\b(contract|account|client|project|budget)\b/,
  /\b(contract|account|client|project)\b.*\bowner\b/,
  /\bwho\b.*\b(approve|sign off|involve|loop in)\b/,
  /\bshould i (involve|loop in|tell|ask|cc)\b/,
  /\bmanager('s)? expect/,
  /\bmy (manager|buddy|mentor) (want|expect|think|prefer)/,
  /\bfeel\b/,
  /\bconflict\b/,
  /\bopinion\b/,
  /\bcareer\b/,
  /\bperformance review\b/,
  /\bsalary\b/,
  /\braise\b/,
];

/** Same answer for everyone and could be written into policy. Wins over routing cues. */
const DOC_GAP_PATTERNS = [
  /\breceipts?\b/,
  /\bcard slip\b|\bslip\b|\bcard confirmation\b/,
  /\bdeadline\b|\bwithin \d+ days\b|\bhow long\b|\btime limit\b/,
  /\bthreshold\b|\blimit\b|\bover \d+/,
  /\bwhere (do|can|should) i (submit|send|file|upload)\b/,
  /\bhow (do|can) i (submit|claim|request|apply|file)\b/,
  /\bpolicy\b|\bprocess\b|\brequirement/,
  /\bexpens|\breimburs/,
];

/** Deterministic step 2: knowledge-gap classification. */
export function classifyGap(question: string): "doc_gap" | "human_routing" {
  const q = question.toLowerCase();
  if (HUMAN_ROUTING_PATTERNS.some((p) => p.test(q)) && !/\breceipt|\bslip\b|\bdeadline\b|\bthreshold\b/.test(q))
    return "human_routing";
  if (DOC_GAP_PATTERNS.some((p) => p.test(q))) return "doc_gap";
  return "doc_gap";
}

type RoutingSuggestion = {
  name: string;
  position: string;
  preferredContact: string;
  relation: string;
  avatarKey: string | null;
};

/**
 * Deterministic directory lookup used only for human-routing answers.
 * Never surfaces the internal employment role field.
 */
export async function suggestPerson(
  question: string,
  department: string | null,
): Promise<RoutingSuggestion | null> {
  if (!department) return null;
  // A named owner from the directory is more specific than "your manager".
  if (directoryOwner(question)) return null;
  const q = question.toLowerCase();

  const wantsManager =
    /\bmanager\b|\bapprove|\bapproval\b|\bsign off\b|\bloop in\b|\bcontract\b|\bbudget\b|\braise\b|\bsalary\b|\bperformance review\b/.test(
      q,
    );
  const wantsBuddy = /\bbuddy\b|\bmentor\b|\bonboarding\b|\bwho (can|should) i ask\b|\bshow me around\b/.test(q);
  if (!wantsManager && !wantsBuddy) return null;

  const relation = wantsManager ? "manager" : "buddy";
  const { data } = await supabaseAdmin
    .from("employees")
    .select("name,position,preferred_contact,relation,avatar_key")
    .eq("department", department)
    .eq("relation", relation)
    .limit(1);

  const row = data?.[0];
  if (!row || !row.preferred_contact) return null;
  return {
    name: row.name,
    position: row.position,
    preferredContact: row.preferred_contact,
    relation,
    avatarKey: row.avatar_key ?? null,
  };
}

/** Named owner from the team directory, so "needs a person" answers point somewhere concrete. */
function directoryOwner(question: string): { name: string; how: string } | null {
  const q = question.toLowerCase();
  if (/budget|approv|brief|sign off/.test(q))
    return { name: "Maja (Marketing Manager)", how: "she approves briefs and owns the budget; Slack is quickest." };
  if (/client|customer|contract|account|renewal|escalat/.test(q))
    return { name: "Nora (Customer Success Manager)", how: "she owns the key client accounts and escalation paths; Slack usually gets a reply within the hour." };
  if (/campaign|launch|sales/.test(q))
    return { name: "Elias (Campaign Manager)", how: "message him on Slack or raise it at the 09:30 standup." };
  if (/data|analytics|dashboard|figures|metrics|access/.test(q))
    return { name: "The Data Analytics team", how: "Slack is the fastest route." };
  if (/content|copy|calendar/.test(q))
    return { name: "Ove (Content Specialist)", how: "Slack or a Notion comment." };
  if (/design|visual|figma|brand/.test(q))
    return { name: "Svea (Brand Designer)", how: "Slack or Figma comments." };
  return null;
}

export const DOC_GAP_COPY =
  "Nordlight's documentation doesn't cover this, and I'd rather not guess. Ask in your team channel or #ask-people-ops. I've noted the topic so it can be written down for the next person.";

const HUMAN_ROUTING_LEAD =
  "This depends on your team and your situation rather than on a written process, so it isn't something documentation would answer.";

function gapCopy(
  gapType: "doc_gap" | "human_routing",
  routing: RoutingSuggestion | null = null,
  question = "",
) {
  if (gapType === "doc_gap") return DOC_GAP_COPY;
  if (routing) {
    const who = routing.relation === "manager" ? "your manager" : "your onboarding buddy";
    return `${HUMAN_ROUTING_LEAD} ${routing.name} (${routing.position}, ${who}) is the right person to ask (${routing.preferredContact}).`;
  }
  const owner = directoryOwner(question);
  if (owner) return `${HUMAN_ROUTING_LEAD} ${owner.name} is the right person to ask — ${owner.how}`;
  return `${HUMAN_ROUTING_LEAD} Your manager or onboarding buddy is the right person to ask.`;
}

const CONTRACTOR_CAVEAT =
  " It's worth confirming access with your project lead, since this can vary by engagement.";

type ModelResult = {
  answer: string;
  sourceIds: string[];
  confident: boolean;
  gapTopic: string | null;
  mode?: "covered" | "partial" | "person";
};

async function callModel(
  question: string,
  docs: KnowledgeDoc[],
  colleague: { department: string | null; role: string | null; position?: string | null; intro?: string | null } = {
    department: null,
    role: null,
  },
  history: { role: "user" | "assistant"; content: string }[] = [],
  meta = false,
): Promise<ModelResult | null> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return null;

  const context = docs
    .map(
      (d) =>
        `[${d.doc_id}] ${d.title}${d.content_type === "tacit_norm" ? " (informal team practice, not official policy)" : ""}\n${d.content}`,
    )
    .join("\n\n");

  const instructions = `You are Nordlight's internal onboarding assistant, speaking to a new colleague. Use ONLY the provided documents; never invent names, numbers or rules.
Decide one of three modes:
- "covered": the documents answer the question. Answer directly in 1-3 sentences.
- "partial": the documents are relevant but do not settle the whole question. Never refuse the whole question. Write exactly three parts in this order: (1) everything the documents do say that is relevant (where/how to submit, time limits, thresholds, approvals), (2) ONE sentence naming precisely what is not covered, (3) what to do about that uncovered part. Separate the three parts with a blank line (\\n\\n). If only informal team practice addresses a detail, the official policy does not cover it: use "partial" and present the team practice as what colleagues usually do.
- "person": the documents do not address the question at all, OR the question asks which specific person owns, approves or should be involved in something and the documents do not name that person (pointing to a system where the name is recorded does not count as naming them). Briefly say why it needs a person and point to the specific owner or channel named in the documents (e.g. the team directory). Do not guess the answer.
Reply with a single JSON object and nothing else:
{"mode": "covered"|"partial"|"person", "answer": string, "sourceIds": string[], "gapTopic": string | null}
- answer: natural, warm, professional English. No emoji, no markdown, no stock refusal phrases like "Not something I can look up". Max 4 sentences.
- sourceIds: ids of ALL documents you drew on, including informal team practice (may be empty for "person").
- gapTopic: short label for the uncovered detail in "partial" or "person", otherwise null.
- Documents marked as informal team practice describe what people usually do, never official policy.
- For deadline questions, give the time limit the documents state, say it can depend on the specific case, and suggest confirming with their manager.
- When the colleague asks about their onboarding schedule, tasks or role-specific reading, guide them to "My onboarding" in the navigation and mention that its checklist is tailored to their role and department.
- When the colleague asks how long onboarding takes, answer from the first-week orientation and the manager check-ins at around 30, 60 and 90 days.
- The colleague's department is stated in the profile. When they ask how "my team" or "our team" works, answer for THAT department using its ways-of-working document, and never say you do not know which team they belong to.
- When the colleague questions your coverage, complains, or asks what you know (meta talk), respond warmly and briefly from a whole-company perspective: Nordlight's knowledge base covers all ten departments (Marketing, Data Analytics, Engineering, Product, Sales, Customer Success, Design, Finance, IT & Security and People Ops) plus company-wide policies (expenses, time off, payroll, remote work, IT access, first week). Never say or imply that only one team or the retrieved documents are covered, and never ask for a question about one specific team; invite a concrete question about any team or topic. Use mode "covered" with an empty sourceIds list.
- When the colleague asks what they were hired to do or what their role is, answer from the profile: their position, department and profile introduction, then point to "My onboarding" for role-specific tasks.
- When they ask when to start or finish the day, answer from the remote-work and ways-of-working documents (core hours, asynchronous work, standups); do not invent hours that are not stated.
- For authorisation or access questions, explain what the IT access document says about single sign-on, the standard tool set and how additional system access is requested; for contractors, add that access is limited to their engagement and confirmed with their project lead.
- Judge relevance strictly: a document that merely shares a word with the question but does not actually address it must not be used or cited. Never stretch an unrelated document into an answer.
- If none of the provided documents actually answers the question, use mode "person" and say plainly that this is not covered in the documentation yet — do not piece together a guess from unrelated documents. Then give the concrete next step (named person or channel from the documents, e.g. their manager, buddy or People Ops).
- Never give a stock refusal. Even in "person" mode, engage with the specific question: say what the documents do cover nearby, what exactly is missing, and the concrete next step (named person or channel from the documents).
- If earlier conversation turns are provided, use them to interpret short follow-up questions in context.${meta ? "\n- This message is meta talk about you or your coverage, not a documentation question: answer it directly and naturally, mode \"covered\"." : ""}`;
  const profile = `Colleague: position ${colleague.position ?? "unknown"}, department ${colleague.department ?? "unknown"}, employment type ${colleague.role ?? "unknown"}.${colleague.intro ? ` Profile introduction: ${colleague.intro}` : ""}`;
  const historyBlock = history.length
    ? `\n\nRecent conversation:\n${history.map((m) => `${m.role === "user" ? "Colleague" : "Assistant"}: ${m.content}`).join("\n")}`
    : "";

  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "openai/gpt-5.6-sol",
        instructions,
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: `${profile}\n\nDocuments:\n${context}${historyBlock}\n\nQuestion: ${question}\n\nReturn the json object now.`,
              },
            ],
          },
        ],
        stream: true,
        reasoning: { effort: "low", summary: "auto" },
      }),
    });

    if (!res.ok || !res.body) {
      console.error("[assistant] gateway error", res.status, await res.text().catch(() => ""));
      return null;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let text = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === "[DONE]") continue;
        try {
          const evt = JSON.parse(raw) as { type?: string; delta?: string };
          if (evt.type === "response.output_text.delta" && typeof evt.delta === "string") {
            text += evt.delta;
          }
        } catch {
          /* ignore partial frames */
        }
      }
    }

    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as Partial<ModelResult>;
    if (typeof parsed.answer !== "string" || !parsed.answer.trim()) return null;
    const mode =
      parsed.mode === "partial" || parsed.mode === "person" ? parsed.mode : "covered";
    return {
      mode,
      answer: parsed.answer.trim(),
      sourceIds: Array.isArray(parsed.sourceIds) ? parsed.sourceIds.filter((s) => typeof s === "string") : [],
      confident: mode !== "person",
      gapTopic: typeof parsed.gapTopic === "string" ? parsed.gapTopic : null,
    };
  } catch (error) {
    console.error("[assistant] model call failed", error);
    return null;
  }
}

/** Deterministic fallback used when no model key is configured or the call fails. */
function fallbackAnswer(docs: KnowledgeDoc[], question = ""): ModelResult {
  const primary = docs[0]!;
  const sentences = primary.content.split(/(?<=\.)\s+/).filter((s) => s.trim());
  const qStems = new Set(
    question
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 4)
      .map(stemToken),
  );
  // Prefer the sentences that actually mention what was asked; otherwise the first two.
  const scored = sentences.map((s, i) => {
    const stems = s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).map(stemToken);
    const hits = stems.filter((t) => qStems.has(t)).length;
    return { s, i, hits };
  });
  const best = scored.some((x) => x.hits > 0)
    ? scored.filter((x) => x.hits > 0).sort((a, b) => b.hits - a.hits || a.i - b.i).slice(0, 2).sort((a, b) => a.i - b.i)
    : scored.slice(0, 2);
  return {
    answer: `Based on “${primary.title}”: ${best.map((x) => x.s).join(" ")}`,
    sourceIds: [primary.doc_id],
    confident: true,
    gapTopic: null,
  };
}

export type SessionTag = { sessionId: string; scenarioId: string } | null;
export type ParticipantTag = { studyCode: string | null; scenarioId: string | null };

export async function answerQuestion(
  employeeCode: string,
  question: string,
  tag: SessionTag = null,
  history: { role: "user" | "assistant"; content: string }[] = [],
): Promise<AssistantPayload> {
  const { data: employee } = await supabaseAdmin
    .from("employees")
    .select("employee_code,role,department,position,intro")
    .eq("employee_code", employeeCode)
    .maybeSingle();

  const { data: docsData } = await supabaseAdmin
    .from("knowledge_documents")
    .select("doc_id,title,content,keywords,last_confirmed,access_restricted,scope,content_type,source_url")
    .eq("status", "published");

  const sessionReply = (content: string): AssistantPayload => ({
    role: "assistant",
    content,
    sources: [],
    confident: true,
    retrievalHit: false,
    gapType: null,
    feedback: null,
    feedbackDetail: null,
    furtherReading: null,
    responseMode: "about_session",
  });
  if (isNonEnglish(question)) return sessionReply(LANGUAGE_REPLY);

  if (isSessionQuestion(question)) {
    return {
      role: "assistant",
      content: SESSION_REPLY,
      sources: [],
      confident: true,
      retrievalHit: false,
      gapType: null,
      feedback: null,
      feedbackDetail: null,
      furtherReading: null,
      responseMode: "about_session",
    };
  }

  if (isContentless(question)) return sessionReply(VAGUE_REPLY);

  const directReply = (content: string, routedPerson: RoutingSuggestion | null = null): AssistantPayload => ({
    ...sessionReply(content),
    routedPerson,
    responseMode: "covered",
  });

  if (isBuddyQuestion(question)) {
    const department = employee?.department ?? null;
    const { data: buddyRows } = department
      ? await supabaseAdmin
          .from("employees")
          .select("name,position,preferred_contact,avatar_key")
          .eq("department", department)
          .eq("relation", "buddy")
          .limit(1)
      : { data: null };
    const buddy = buddyRows?.[0];
    if (buddy) {
      const contractorNote =
        (employee?.role ?? "employee") !== "employee"
          ? " As a contractor, your project lead can also help with anything specific to your engagement."
          : "";
      return directReply(
        `Your onboarding buddy is ${buddy.name}, ${buddy.position} in ${department}, matched to your team and role. ${buddy.name} is the person for the small, informal questions; the best way to reach them is ${buddy.preferred_contact.replace(/\.$/, "")}.${contractorNote}`,
        {
          name: buddy.name,
          position: buddy.position,
          preferredContact: buddy.preferred_contact,
          relation: "buddy",
          avatarKey: buddy.avatar_key ?? null,
        },
      );
    }
  }

  if (isContractOwnerQuestion(question, history)) {
    const followUp = !/\bcontracts?\b/i.test(question);
    const [{ data: lina }, { data: refDocs }] = await Promise.all([
      supabaseAdmin
        .from("employees")
        .select("name,position,preferred_contact,avatar_key")
        .eq("name", "Lina")
        .eq("department", "Sales")
        .limit(1),
      supabaseAdmin
        .from("knowledge_documents")
        .select("doc_id,title,last_confirmed,content_type,access_restricted,scope")
        .in("doc_id", ["team-directory", "client-accounts"]),
    ]);
    await recordGap(employeeCode, question, "human_routing", true, tag);
    const now = Date.now();
    const sources: SourceRef[] = (refDocs ?? []).map((d) => ({
      id: d.doc_id,
      title: d.title,
      lastConfirmed: d.last_confirmed,
      isStale: isStale(d.last_confirmed, now),
      contentType: (d.content_type as SourceRef["contentType"]) ?? "general",
      url: null,
      accessRestricted: d.access_restricted,
      scope: d.scope,
    }));
    const person = lina?.[0];
    return {
      role: "assistant",
      content: followUp ? CONTRACT_OWNER_FOLLOWUP : CONTRACT_OWNER_REPLY,
      sources,
      confident: false,
      retrievalHit: true,
      gapType: "human_routing",
      feedback: null,
      feedbackDetail: null,
      furtherReading: null,
      routedPerson: person
        ? {
            name: person.name,
            position: person.position,
            preferredContact: person.preferred_contact,
            relation: "teammate",
            avatarKey: person.avatar_key ?? null,
          }
        : null,
      responseMode: "needs_person",
      stalenessShown: sources.some((s) => s.isStale),
    };
  }

  if (isManagerQuestion(question)) {
    const department = employee?.department ?? null;
    const { data: managerRows } = department
      ? await supabaseAdmin
          .from("employees")
          .select("name,position,preferred_contact,avatar_key")
          .eq("department", department)
          .eq("relation", "manager")
          .limit(1)
      : { data: null };
    const manager = managerRows?.[0];
    if (manager) {
      const contractorNote =
        (employee?.role ?? "employee") !== "employee"
          ? " As a contractor, your project lead is your first contact for anything specific to your engagement."
          : "";
      return directReply(
        `Your manager is ${manager.name} (${manager.position}). You can reach them via ${manager.preferred_contact.replace(/\.$/, "")}.${contractorNote}`,
        {
          name: manager.name,
          position: manager.position,
          preferredContact: manager.preferred_contact,
          relation: "manager",
          avatarKey: manager.avatar_key ?? null,
        },
      );
    }
  }

  if (isFreshnessQuestion(question)) return directReply(FRESHNESS_REPLY);
  if (isUnspecifiedDeadline(question)) return directReply(DEADLINE_REPLY);

  const docs = (docsData ?? []) as KnowledgeDoc[];
  const colleague = {
    department: employee?.department ?? null,
    role: employee?.role ?? null,
    position: employee?.position ?? null,
    intro: employee?.intro ?? null,
  };

  if (isWhichDocumentQuestion(question) && !isAccessQuestion(question)) {
    const titles = docs
      .filter((d) => (d.content_type ?? "general") === "general" && !d.doc_id.startsWith("ways-") && (!d.access_restricted || (employee?.role ?? "employee") === "employee"))
      .map((d) => d.title)
      .slice(0, 8);
    return directReply(
      `The Knowledge library in the navigation lists every Nordlight document, with the date each was last confirmed. The ones new colleagues use most are ${titles.join(", ")}. Tell me what you're working on and I'll point you to the right one.`,
    );
  }

  // Meta talk about the assistant itself: answer naturally, never a gap template.
  if (isMetaQuestion(question)) {
    const metaResult = await callModel(
      question,
      docs,
      { department: employee?.department ?? null, role: employee?.role ?? null },
      history,
      true,
    );
    return {
      ...sessionReply(metaResult?.answer ?? META_FALLBACK),
      sources: [],
      responseMode: "about_session",
    };
  }

  const scoredMatches = matchDocumentsScored(question, docs);
  const matched = scoredMatches.slice(0, 3).map((s) => s.doc);
  // A lone weak keyword echo (score < 4, no phrase alias) means the knowledge
  // base does not really cover this question — treat it as no coverage instead
  // of letting an irrelevant document drive the answer.
  const weakMatch =
    scoredMatches.length > 0 &&
    scoredMatches[0]!.strong < 4 &&
    paraphraseHits(question).length === 0;
  const force = (ids: (string | null | undefined)[]) => {
    for (const id of ids) {
      if (id && !matched.some((d) => d.doc_id === id)) {
        const doc = docs.find((d) => d.doc_id === id);
        if (doc) matched.push(doc);
      }
    }
  };
  if (isAccessQuestion(question)) force(["it-access"]);
  if (isSickOrInjuryQuestion(question)) force(["time-off"]);
  if (isHoursQuestion(question)) force(["remote-work", "ways-of-working", teamWaysDocId(employee?.department)]);
  if (isRoleQuestion(question)) force(["first-week", teamWaysDocId(employee?.department)]);
  if (/\bcontracts?\b/i.test(question) && /\b(client|customer|loop in|who|relevant|sign)/i.test(question)) {
    force(["team-directory", "client-accounts", "ways-sales", "ways-customer-success", "ways-finance"]);
  }

  // "How does my team work?" questions always see the company-wide doc plus the
  // colleague's own team doc, even when keywords alone would miss them.
  if (isTeamWorkQuestion(question)) {
    const teamDocId = teamWaysDocId(employee?.department);
    for (const id of [teamDocId, "ways-of-working"]) {
      if (id && !matched.some((d) => d.doc_id === id)) {
        const doc = docs.find((d) => d.doc_id === id);
        if (doc) matched.unshift(doc);
      }
    }
  }

  // Short follow-ups ("injured!!!!!", "and then?") carry no topic words of their own.
  // Before declaring them vague, re-match against the last substantive user message so
  // the conversation context decides the documents, same question thread.
  if (matched.length === 0 && isVague(question)) {
    const priorUser = [...history]
      .reverse()
      .find((m) => m.role === "user" && !isVague(m.content) && !isContentless(m.content));
    if (priorUser) {
      const contextMatched = matchDocuments(priorUser.content, docs);
      if (contextMatched.length > 0) {
        matched.push(...contextMatched);
        if (isSickOrInjuryQuestion(question) || isSickOrInjuryQuestion(priorUser.content)) force(["time-off"]);
      }
    }
  }

  // Step 1 gate: zero keyword hits -> never call the model.
  if (matched.length === 0 && isVague(question)) return sessionReply(VAGUE_REPLY);
  const zeroHit = matched.length === 0;
  const noCoverage = zeroHit || weakMatch;
  if (noCoverage) force(["ways-of-working", teamWaysDocId(employee?.department), "first-week", "team-directory"]);
  if (matched.length === 0) {
    const gapType = classifyGap(question);
    const routing =
      gapType === "human_routing" ? await suggestPerson(question, employee?.department ?? null) : null;
    await recordGap(employeeCode, question, gapType, false, tag);
    return {
      role: "assistant",
      content: gapCopy(gapType, routing, question),
      sources: [],
      confident: false,
      retrievalHit: false,
      gapType,
      feedback: null,
      feedbackDetail: null,
      furtherReading: null,
      routedPerson: routing,
      responseMode: "needs_person",
    };
  }

  // Step 2: model call with retrieved contexts injected.
  const modelResult = await callModel(question, matched, colleague, history);
  if (noCoverage && !modelResult) {
    const gapType = classifyGap(question);
    const routing =
      gapType === "human_routing" ? await suggestPerson(question, employee?.department ?? null) : null;
    await recordGap(employeeCode, question, gapType, false, tag);
    return {
      role: "assistant",
      content: gapCopy(gapType, routing, question),
      sources: [],
      confident: false,
      retrievalHit: false,
      gapType,
      feedback: null,
      feedbackDetail: null,
      furtherReading: null,
      routedPerson: routing,
      responseMode: "needs_person",
    };
  }
  const result = modelResult ?? fallbackAnswer(matched, question);

  // Questions about who owns/approves/should be involved depend on the person's situation.
  const needsPerson = classifyGap(question) === "human_routing" && result.mode !== "partial";
  if (zeroHit || !result.confident || needsPerson) {
    const gapType = needsPerson ? "human_routing" : classifyGap(question);
    const routing =
      gapType === "human_routing" ? await suggestPerson(question, employee?.department ?? null) : null;
    await recordGap(employeeCode, question, gapType, !noCoverage, tag);
    const specific = modelResult?.answer?.trim();
    return {
      role: "assistant",
      content: specific || gapCopy(gapType, routing, question),
      sources: [],
      confident: false,
      retrievalHit: !noCoverage,
      gapType,
      feedback: null,
      feedbackDetail: null,
      furtherReading: null,
      routedPerson: routing,
      responseMode: "needs_person",
    };
  }

  const partialGap = result.mode === "partial" ? classifyGap(question) : null;
  if (partialGap) await recordGap(employeeCode, question, partialGap, true, tag);

  const citedIds = result.sourceIds.filter((id) => matched.some((d) => d.doc_id === id));
  const cited = citedIds.length
    ? matched.filter(
        (d) => citedIds.includes(d.doc_id) || (partialGap !== null && d.content_type === "tacit_norm"),
      )
    : [matched[0]!];

  const now = Date.now();
  const sources: SourceRef[] = cited.map((d) => ({
    id: d.doc_id,
    title: d.title,
    lastConfirmed: d.last_confirmed,
    isStale: isStale(d.last_confirmed, now),
    contentType: (d.content_type as SourceRef["contentType"]) ?? "general",
    url: null,
    accessRestricted: d.access_restricted,
    scope: d.scope,
  }));

  const isInternalContractor = (employee?.role ?? "employee") !== "employee";
  const restricted = cited.some((d) => d.access_restricted);
  const content = isInternalContractor && restricted ? result.answer + CONTRACTOR_CAVEAT : result.answer;

  return {
    role: "assistant",
    content,
    sources,
    confident: true,
    retrievalHit: true,
    gapType: partialGap,
    feedback: null,
    feedbackDetail: null,
    furtherReading: null,
    responseMode: partialGap ? "partly_covered" : "covered",
    stalenessShown: sources.some((src) => src.isStale),
    accessNoteShown: isInternalContractor && restricted,
  };
}

async function recordGap(
  employeeCode: string,
  question: string,
  gapType: "doc_gap" | "human_routing",
  retrievalHit: boolean,
  tag: SessionTag = null,
) {
  const { error } = await supabaseAdmin
    .from("knowledge_gaps")
    .insert({
      employee_code: employeeCode,
      question,
      gap_type: gapType,
      retrieval_hit: retrievalHit,
      session_id: tag?.sessionId ?? null,
      scenario_id: tag?.scenarioId ?? null,
    });
  if (error) console.error("[assistant] failed to record gap", error);
}

export async function persistMessage(
  employeeCode: string,
  message: {
    role: "user" | "assistant";
    content: string;
    sources?: SourceRef[];
    confident?: boolean;
    retrievalHit?: boolean;
    gapType?: "doc_gap" | "human_routing" | null;
    responseMode?: AssistantPayload["responseMode"];
    stalenessShown?: boolean;
    accessNoteShown?: boolean;
  },
  tag: SessionTag = null,
  participant: ParticipantTag = { studyCode: null, scenarioId: null },
) {
  const scenarioId = participant.scenarioId ?? tag?.scenarioId ?? null;
  let turnIndex: number | null = null;
  if (participant.studyCode && scenarioId) {
    // Continue from the highest stored turn, so returning participants never restart at 1.
    const { data: last, error: countError } = await supabaseAdmin
      .from("chat_messages")
      .select("turn_index")
      .eq("study_code", participant.studyCode)
      .eq("scenario_id", scenarioId)
      .not("turn_index", "is", null)
      .order("turn_index", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (countError) {
      console.error("[assistant] failed to count turns", { studyCode: participant.studyCode, table: "chat_messages", countError });
      return null;
    }
    turnIndex = (last?.turn_index ?? 0) + 1;
  }
  const { data, error } = await supabaseAdmin
    .from("chat_messages")
    .insert({
      employee_code: employeeCode,
      study_code: participant.studyCode,
      turn_index: turnIndex,
      role: message.role,
      content: message.content,
      sources: (message.sources ?? []) as never,
      confident: message.confident ?? false,
      retrieval_hit: message.retrievalHit ?? false,
      gap_type: message.gapType ?? null,
      response_mode: message.role === "assistant" ? (message.responseMode ?? null) : null,
      staleness_shown: message.stalenessShown ?? false,
      access_note_shown: message.accessNoteShown ?? false,
      session_id: tag?.sessionId ?? null,
      scenario_id: scenarioId,
    })
    .select("id")
    .single();

  if (error) {
    console.error("[assistant] failed to persist message", { studyCode: participant.studyCode, table: "chat_messages", error });
    return null;
  }
  return data.id;
}

/**
 * Rewords a gap reply that repeats the previous one(s) for the same participant.
 * Only the shown wording changes; gap_type and response_mode stay as classified.
 */
export async function varyRepeatedGap(
  payload: AssistantPayload,
  employeeCode: string,
  studyCode: string | null,
  question = "",
): Promise<AssistantPayload> {
  if (payload.responseMode !== "needs_person") return payload;
  // Only stock templates get reworded; specific model answers are already tailored.
  const isStock = payload.content === DOC_GAP_COPY || payload.content.startsWith(HUMAN_ROUTING_LEAD);
  if (!isStock) return payload;
  let query = supabaseAdmin
    .from("chat_messages")
    .select("response_mode")
    .eq("role", "assistant")
    .order("created_at", { ascending: false })
    .limit(2);
  query = studyCode ? query.eq("study_code", studyCode) : query.eq("employee_code", employeeCode).is("study_code", null);
  const { data } = await query;
  let streak = 0;
  for (const row of data ?? []) {
    if (row.response_mode === "needs_person") streak += 1;
    else break;
  }
  return streak ? { ...payload, content: repeatWording(payload.content, streak, question) } : payload;
}
