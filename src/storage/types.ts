/**
 * Domain types ported from sage-council with simplifications applied per
 * Part 6 of PLAN.md (Action Board scope cut: kanban + skill-only solve).
 */

// ============================================================
// Members & Boards
// ============================================================

export interface AdvisoryBoardMember {
  id: string;
  name: string;
  title: string;
  expertise: string[];
  persona: string;
  voiceGuide?: string;
  avatar?: string;
  isActive: boolean;
  /** Per-member tool override (Part 5.19). Null/undefined → use defaults. */
  allowedTools?: string[];
  disallowedTools?: string[];
  createdAt: string; // ISO-8601
  updatedAt: string;
}

export interface Board {
  id: string;
  name: string;
  /** Kebab-case, unique within the workspace; derived from name. CLI addressing. */
  slug: string;
  description?: string;
  /** Ordered references into members.json. */
  memberIds: string[];
  createdAt: string;
  updatedAt: string;
  /** Soft-delete: hidden from pickers, kept for history. */
  archivedAt?: string;
}

// ============================================================
// Discussions
// ============================================================

export interface Response {
  memberId: string;
  memberName: string;
  content: string;
  timestamp: string;
  order: number;
  roundNumber: number;
  turnNumber: number;
  isFollowUp: boolean;
  referencedMembers: string[];
  sentiment: 'positive' | 'neutral' | 'negative' | 'constructive';
  topicTags: string[];
  structuredData?: ResponseStructuredData;
}

export interface ResponseStructuredData {
  keyPoints?: string[];
  questionsForOthers?: string[];
  actionSteps?: string[];
  confidence?: number;
  // ---- Phase 9 Gap 2 — calibrated judgment signals ----
  /** The member's single clearest call/stance. */
  recommendation?: string;
  /** Calibrated, base-rate-anchored probability 0-100 (50 discouraged as a dodge). */
  probability?: number;
  /** The outside-view base rate the member anchored to. */
  referenceClass?: string;
  /** What the member predicts the OTHER members will recommend (Surprisingly-Popular). */
  metaPrediction?: string;
  /** 1-3 falsifiers the member would update on. */
  whatWouldChangeMyMind?: string[];
  /** Member self-eval P(my recommendation is right), 0-1. */
  pTrue?: number;
  /** True when the member lacks the info to judge (respected, not penalized). */
  abstain?: boolean;
}

export interface OrchestratorState {
  phase: 'initial' | 'continuation' | 'consensus' | 'concluded';
  reasoning: string;
  consensusLevel: number;
  topicExploration: number;
  repetitionDetected: boolean;
  shouldContinue: boolean;
  nextSpeaker?: string;
  conversationQuality: 'poor' | 'fair' | 'good' | 'excellent';
}

export interface OrchestratorDecision {
  action: 'continue' | 'conclude' | 'redirect' | 'request_user_input';
  reasoning: string;
  nextSpeaker?: string;
  suggestedDirection?: string;
  consensusReached: boolean;
  confidence: number;
  userInputRequest?: UserInteractionRequest;
}

export interface UserInteractionRequest {
  id: string;
  type: 'clarification' | 'decision' | 'preference' | 'information';
  question: string;
  context: string;
  requestingMembers: string[];
  urgency: 'low' | 'medium' | 'high';
  createdAt: string;
  options?: string[];
}

export interface UserResponse {
  id: string;
  requestId: string;
  content: string;
  selectedOption?: string;
  timestamp: string;
  roundNumber: number;
  type?:
    | 'advisory_board_requested'
    | 'follow_up_question'
    | 'sparring_injection'
    | 'initial_question'
    | 'continuation';
  prompt?: string;
  targetType?: 'all' | 'specific' | 'subset';
  selectedMemberId?: string;
  selectedMemberIds?: string[];
  /** When type === 'sparring_injection', the round/turn the injected insight
   *  refers back to in the main timeline, plus the user's original sparring
   *  trigger input (the message that prompted the deep-dive). */
  sourceRoundNumber?: number;
  sourceTurnNumber?: number;
  sparringTriggerInput?: string;
  /** When type === 'sparring_injection', the SparringSession id that produced
   *  the insight. Useful for the UI to deep-link back to the original session. */
  sparringSessionId?: string;
}

export interface ConversationRound {
  roundNumber: number;
  responses: Response[];
  orchestratorDecision: OrchestratorDecision;
  startedAt: string;
  completedAt?: string;
  userInteractionRequest?: UserInteractionRequest;
  userResponse?: UserResponse;
  followUpQuestion?: string;
  followUpTargetType?: 'all' | 'specific' | 'subset';
  followUpSelectedMemberId?: string;
  followUpSelectedMemberIds?: string[];
  /** Members who joined the discussion in this round (mid-discussion adds). */
  addedMemberIds?: string[];
}

export interface ConversationSummary {
  keyPoints: string[];
  consensus: string[];
  disagreements: string[];
  actionableInsights: string[];
  participationBreakdown: ParticipationMetrics[];
  overallQuality: number;
  generatedAt: string;
}

export interface ParticipationMetrics {
  memberId: string;
  memberName: string;
  totalResponses: number;
  averageLength: number;
  topicsCovered: string[];
  influence: number;
}

/**
 * Snapshot of a discussion participant's identity, captured at join time. Lets
 * historical transcripts render correctly even after the underlying member is
 * renamed or deleted. Append-only (LangGraph-style history integrity).
 */
export interface DiscussionParticipant {
  memberId: string;
  /** Snapshot at join time. */
  name: string;
  /** Snapshot — drives agent dispatch even if the member is later renamed. */
  slug: string;
  /** Snapshot for display. */
  title: string;
  /** 1 for founding members; N for mid-discussion joins. */
  joinedAtRound: number;
  /** Set for mid-discussion joins — how the newcomer was brought up to speed. */
  catchUpMode?: 'full' | 'summary' | 'fresh';
  /** Optional: if a member is dropped from later rounds. */
  removedAtRound?: number;
}

export interface Discussion {
  id: string;
  question: string;
  /**
   * Optional human-friendly display name. When set, UIs/CLI show this instead
   * of the (immutable) original `question`. Renaming a discussion sets this —
   * we never mutate `question`, since it's the prompt members were actually
   * asked and is replayed as context on continue/follow-up.
   */
  title?: string;
  selectedMemberIds?: string[];
  boardId?: string;
  boardName?: string;
  /** Authoritative, append-only participant snapshot (see {@link DiscussionParticipant}). */
  participants?: DiscussionParticipant[];
  responses: Response[];
  rounds: ConversationRound[];
  orchestratorState: OrchestratorState;
  summary?: ConversationSummary;
  /** Phase 9 Gap 1 — the decision frame computed before round 1. */
  frame?: DiscussionFrame;
  /** Phase 9 Gap 1 — the Board Verdict synthesized on conclude. */
  verdict?: BoardVerdict;
  totalTurns: number;
  maxTurns: number;
  pendingUserRequest?: UserInteractionRequest;
  userResponses: UserResponse[];
  createdAt: string;
  completedAt?: string;
  archivedAt?: string;
}

// ============================================================
// Decision Intelligence (Phase 9 — Gaps 1·2·3)
// ============================================================
// Spec: docs/development/DECISION_INTELLIGENCE.md
// Research basis: docs/research/99-SYNTHESIS.md + 99b-REASONING-MODELS-UPDATE.md

/**
 * The decision frame computed once before round 1 (Gap 1 §3.1). Catches the #1
 * Decision-Quality failure (solving the wrong problem) and feeds the stakes-gated
 * thinking dial (`doorType`) + the wicked-domain confidence discount.
 */
export interface DiscussionFrame {
  /** The decision restated crisply. */
  decision: string;
  /** 3-7 real options; false dichotomies flagged. */
  alternatives: string[];
  /** What a good answer optimizes for. */
  criteria: string[];
  /** Constraints taken as given. */
  heldFixed: string[];
  /** Fast-feedback domain? Discount confidence when wicked (Kahneman & Klein). */
  domainValidity: 'kind' | 'wicked';
  /** Reversibility (Bezos) — drives stakes + review cadence. */
  doorType: 'one-way' | 'two-way';
  horizon?: string;
  generatedAt: string;
}

/**
 * A semantic grouping of members who landed on the same stance (Gap 2 §2.3).
 * Output of `clusterStances` — semantic entropy across members, not the word
 * "agree".
 */
export interface StanceCluster {
  label: string;
  memberNames: string[];
  representativeStance: string;
}

/**
 * The honest, dispersion-based aggregation of a round's member judgments
 * (Gap 2 §2.3). Replaces the word-counting heuristics. Confidence comes from
 * consistency/dispersion, never self-report.
 */
export interface AggregationResult {
  /** Pooled, down-shrunk, mildly-extremized panel probability 0-100. */
  panelProbability: number;
  /** WEP/ICD-203 verbal band (e.g. "likely", "toss-up"). */
  verbalBand: string;
  /** The winning stance label. */
  winningStance: string;
  /** Stdev of member probabilities — the spread. */
  dispersion: number;
  /** True on the dangerous "confident but split" case (high mean + high dispersion). */
  lowConfidenceFlag: boolean;
  clusters: StanceCluster[];
  /** Members outside the winning cluster. */
  dissenters: string[];
  /** Stance elevated by the Surprisingly-Popular algorithm, when computable. */
  surprisinglyPopularStance?: string;
  method: 'surprisingly-popular' | 'confidence-weighted';
  /** How many members contributed a usable probability. */
  sampleSize: number;
  generatedAt: string;
}

/**
 * Red-team / pre-mortem output (Gap 1 §3.2). Produced by a separate ephemeral
 * agent (cross-agent, never self-critique).
 */
export interface PreMortem {
  failureModes: Array<{ mode: string; mitigation: string; earlyWarningSignpost: string }>;
  keyAssumptions: Array<{ assumption: string; status: 'solid' | 'caveated' | 'unsupported' }>;
  strongestCounterCase: string;
  generatedAt: string;
}

/**
 * The headline artifact (Gap 1 §3.4). Decision-Quality-structured synthesis
 * with a forced recommendation + dispersion-based confidence.
 */
export interface BoardVerdict {
  frameEcho: { decision: string; doorType: 'one-way' | 'two-way'; domainValidity: 'kind' | 'wicked' };
  /** The call, one sentence (Rumelt: diagnosis → policy → action). */
  recommendation: string;
  rationale: string;
  /** DQ alternatives with their "what must be true". */
  alternatives: Array<{ label: string; whatMustBeTrue: string }>;
  /** Optional SAW table (progressive-disclosure UI). */
  evaluation?: {
    criteria: Array<{ name: string; weight: number }>;
    matrix: number[][];
    weightedTotals: Record<string, number>;
    weightSensitivityNote: string;
  };
  /** From Gap 2 aggregation, NOT self-report. */
  confidence: { panelProbability: number; verbalBand: string; dispersion: number; basis: string };
  /** Preserved verbatim even if outvoted. */
  dissent: Array<{ memberName: string; position: string; grounds: string; survivedCrossExam: boolean }>;
  premortem: { failureModes: Array<{ mode: string; mitigation: string; earlyWarningSignpost: string }> };
  scenarios?: Array<{ name: string; robustRecommendation: boolean }>;
  /** Falsification signals to watch (feeds Gap 3 signalsToWatch). */
  whatWouldChangeThis: string[];
  verifiedClaims?: string[];
  unverifiedClaims?: string[];
  commitment: { owner?: string; triggers: string[] };
  weakestLink: {
    element: 'frame' | 'alternatives' | 'information' | 'values' | 'reasoning' | 'commitment';
    note: string;
  };
  /** 0-100 PROCESS quality (separate from outcome — anti-resulting). */
  decisionQualitySelfRating: number;
  generatedAt: string;
}

/**
 * A known blind spot of the user (Dalio, Life 3.6c: "write down your blind
 * spots and keep them where you can see them"). The decision coach checks every
 * situation against this list.
 */
export interface BlindSpot {
  id: string;
  /** The blind spot as a trait or pattern, e.g. "says yes to work under revenue pressure". */
  text: string;
  /** Where it was seen, so it stays grounded in real cases. */
  evidence?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * A first-class decision record (Gap 3 §4.1). Closes the loop: advice → an
 * actual call → a tracked outcome → a calibration score.
 */
export interface Decision {
  id: string;
  source: { discussionId?: string; decisionSessionId?: string };
  title: string;
  /** The actual call the user committed to. */
  decisionText: string;
  doorType: 'one-way' | 'two-way';
  domainValidity: 'kind' | 'wicked';
  /** Snapshot of the verdict's call. */
  verdictRecommendation?: string;
  confidenceAtDecision?: { panelProbability: number; verbalBand: string };
  /** From verdict.whatWouldChangeThis. */
  signalsToWatch: string[];
  /**
   * Principles this decision rested on (ids). Dalio, Life 5.9b: notice your
   * criteria while you decide and write them down, so the outcome can later be
   * held up against them and the principle refined (5.9c).
   */
  principleIds?: string[];
  /** The criteria that decide this one, in the user's own words. */
  criteria?: string[];
  status: 'open' | 'acted' | 'resolved';
  outcome?: 'succeeded' | 'partial' | 'failed' | 'learning';
  outcomeNotes?: string;
  /**
   * 0-100 PROCESS quality, captured at decision time; NEVER overwritten by the
   * outcome (anti-"resulting", Annie Duke).
   */
  decisionQualityRating?: number;
  /** Computed at resolve. */
  brierScore?: number;
  perMemberBrier?: Record<string, number>;
  /** Door-type drives cadence: one-way → soon; two-way → later. */
  reviewDueAt?: string;
  decidedAt?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * One calibration ledger row, appended JSONL on resolve (Gap 3 §4.1 — mirrors
 * TokenUsageLog plumbing).
 */
export interface CalibrationRecord {
  id: string;
  decisionId: string;
  discussionId?: string;
  panelProbability: number;
  doorType: 'one-way' | 'two-way';
  decidedAt: string;
  resolvedAt: string;
  outcome: 'succeeded' | 'partial' | 'failed' | 'learning';
  brier: number;
  logScore: number;
  /** `dissented`: scored as 1 - probability, since the member argued for another option. */
  perMember?: Record<string, { probability: number; brier: number; dissented?: boolean }>;
  createdAt: string;
}

// ============================================================
// Action Board (kanban + skill-only solve, per Part 6)
// ============================================================

/**
 * Snapshot of the discussion context an action item was born from. Captured at
 * "add to action board" time so the Skill Planner / skill-creator get the
 * member's actual reasoning — not just the one-line step title — and so the UI
 * can link back to the source discussion. All fields optional + the whole
 * object optional: items added without a discussion (manual `aab actions add`)
 * carry no sourceContext, and older items predate the field.
 */
export interface ActionItemSourceContext {
  /** The original business question the discussion was convened on. */
  discussionQuestion?: string;
  /** The board member who suggested this step. */
  memberId?: string;
  memberName?: string;
  /** Member's role/title (e.g. "CFA, capital allocation") for planner context. */
  memberTitle?: string;
  /** Excerpt of the member's full response — the "why/how" behind the step. */
  memberReasoning?: string;
  /** Key points from the same response (structuredData.keyPoints). */
  relatedKeyPoints?: string[];
  /** Round the suggestion came from. */
  roundNumber?: number;
}

export interface ActionItem {
  id: string;
  discussionId?: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'in-progress' | 'completed';
  assignedTo?: string;
  dueDate?: string;
  /** Discussion provenance snapshot — see {@link ActionItemSourceContext}. */
  sourceContext?: ActionItemSourceContext;
  linkedSkill?: {
    name: string;
    runId: string;
    installedAt: string;
    installPath: string;
  };
  skillRunHistory?: string[];
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// Principles & Decision Coach
// ============================================================

export type PrincipleCategory =
  | 'life'
  | 'work'
  | 'relationships'
  | 'health'
  | 'finance'
  | 'meta';

export interface Principle {
  id: string;
  category: PrincipleCategory;
  title: string;
  description: string;
  behavior: string;
  antiPattern?: string;
  triggerQuestions?: string[];
  priority: number;
  examples?: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DecisionMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  principlesReferenced?: string[];
  /**
   * True when the coach actually consulted the Business Wiki (Read/Grep/Glob)
   * while producing this turn. Drives the `📚 wiki` transparency badge in the
   * UI. Only set on assistant turns. See `docs/development/COACH_WIKI_CONTEXT.md`.
   */
  usedWiki?: boolean;
  /**
   * Transparency detail for an assistant turn that used the wiki: which wiki
   * pages the coach Read and what it searched for. Populated alongside
   * `usedWiki`. Lets the UI expand the `📚 wiki` badge into "sources used".
   */
  wikiUsage?: {
    /** Wiki-relative paths the coach `Read` (e.g. `wiki/entities/globex.md`). */
    sourcesRead: string[];
    /** `Grep` patterns / `Glob` globs it ran against the wiki. */
    queries: string[];
  };
  /**
   * Transparency detail for a USER turn whose words were ingested back into the
   * wiki (write side). Recorded asynchronously after the merge agent runs, so it
   * may appear a moment after the turn. `producedPages`/`updatedPages` empty +
   * present means "processed, nothing new".
   */
  wikiIngest?: {
    producedPages: string[];
    updatedPages: string[];
    notes?: string;
  };
  createdAt: string;
}

export interface DecisionSession {
  id: string;
  title?: string;
  situation: string;
  messages: DecisionMessage[];
  appliedPrinciples: string[];
  decision?: string;
  outcome?: string;
  reflection?: string;
  status: 'active' | 'decided' | 'reflected';
  /**
   * Per-session "Use Business Wiki" toggle. When true, the coach is wired to the
   * Knowledge Wiki both ways: it reads business facts / the user's own ingested
   * thoughts on-demand, and the user's coach messages are ingested back into the
   * wiki. Default false (hermetic principles-mirror). Flippable mid-session.
   * This per-session toggle is the sole control — no global opt-in.
   * See `docs/development/COACH_WIKI_CONTEXT.md`.
   */
  useBusinessWiki?: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// Sparring (1:1 deep dive)
// ============================================================

export interface SparringSource {
  title: string;
  url: string;
}

export interface SparringMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  sources: SparringSource[];
  createdAt: string;
}

export interface SparringSession {
  id: string;
  discussionId: string;
  memberId: string;
  memberName: string;
  anchorRoundNumber: number;
  anchorTurnNumber: number;
  anchorResponsePreview: string;
  title?: string;
  messages: SparringMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface SparringInjectionContext {
  sourceRoundNumber?: number;
  sourceTurnNumber?: number;
  sparringTriggerInput?: string;
}

// ============================================================
// Business context
// ============================================================

export interface BusinessContext {
  id: string;
  category:
    | 'company'
    | 'industry'
    | 'goals'
    | 'challenges'
    | 'team'
    | 'market'
    | 'product'
    | 'strategy'
    | 'tools';
  title: string;
  description: string;
  confidence: number;
  extractedFrom: string;
  relevantKeywords: string[];
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export interface BusinessProfile {
  companyName: string;
  industry: string;
  companySize: 'solo' | 'small' | 'medium' | 'large' | 'enterprise';
  stage: 'idea' | 'startup' | 'growth' | 'mature' | 'enterprise';
  products: string[];
  targetMarket: string;
  topGoals: string[];
  blockers: string[];
  tools: string[];
  customTools: string;
  completedAt?: string;
}

// ============================================================
// Settings
// ============================================================

export type ClaudeModel =
  | 'claude-opus-4-7'
  | 'claude-sonnet-4-6'
  | 'claude-sonnet-4-5'
  | 'claude-haiku-4-5-20251001';

export interface UsageBudgetSettings {
  monthlyBudgetUsd?: number;
  warningThresholdPercent: number;
}

/**
 * Aliases recognized by the `claude` CLI's --model flag. We default everything
 * to `inherit` so the user's parent Claude Code session model is used; specific
 * roles (research, fast) can opt into a different alias.
 */
export type ClaudeModelAlias = 'opus' | 'sonnet' | 'haiku' | 'inherit';

export interface KnowledgeWikiSettings {
  enabled: boolean;
  autoIngestDiscussions: boolean;
  autoIngestUserResponses: boolean;
  /**
   * Phase 8 master toggle: ingest EVERY user utterance (initial question,
   * follow-ups, HITL/board responses, 1:1 sparring messages) into the wiki via
   * the user-fact **merge** agent (`ingestUserFacts`). Dedups semantically,
   * per-fact, after reading the wiki — never via a deterministic gate. When
   * `true`, this supersedes `autoIngestUserResponses` for HITL replies (the
   * HITL reply becomes one `kind` among the four). Default true.
   * See `docs/development/USER_INPUT_INGEST.md`.
   */
  autoIngestUserInputs: boolean;
  ingestModel: ClaudeModelAlias | ClaudeModel;
  queryModel: ClaudeModelAlias | ClaudeModel;
  lintStaleDays: number;
  maxAgentPagesPerCall: number;
  pageBodySoftCap: number;
  summarySoftCap: number;
  exposeToMemberAgents: boolean;
  exposeToOrchestrator: boolean;
  recommendFoam: boolean;
  slugMapInIndex: boolean;
  maxAliasesGlobal: number;
  /**
   * When true, the CLI deterministically retrieves the most relevant wiki pages
   * (keyword overlap against slug/title/summary/tags) and injects short excerpts
   * into the member message *before* the agent runs. The agent still has
   * Read/Grep/Glob as a fallback. This makes the agent an advisor, not a wiki
   * search engine — fewer tool calls, lower latency, no `index.md` mega-reads.
   * Default true.
   */
  injectRetrievedContext: boolean;
  /** How many pages the CLI pre-fetches and injects per member call. Default 8. */
  retrievalMaxPages: number;
  /** Per-page excerpt cap (chars) for injected context. Default 2000. */
  retrievalExcerptChars: number;
  /**
   * Soft size ceiling (bytes) for `wiki/index.md`. Above this, `aab doctor` and
   * `aab knowledge lint` flag it — agents should never `Read` the full index.
   * Default 204800 (200 KB).
   */
  indexSizeWarnBytes: number;
}

export const DEFAULT_KNOWLEDGE_WIKI_SETTINGS: KnowledgeWikiSettings = {
  enabled: true,
  autoIngestDiscussions: true,
  autoIngestUserResponses: true,
  autoIngestUserInputs: true,
  ingestModel: 'haiku',
  queryModel: 'sonnet',
  lintStaleDays: 90,
  maxAgentPagesPerCall: 10,
  pageBodySoftCap: 4000,
  summarySoftCap: 200,
  exposeToMemberAgents: true,
  exposeToOrchestrator: true,
  recommendFoam: true,
  slugMapInIndex: true,
  maxAliasesGlobal: 100,
  injectRetrievedContext: true,
  retrievalMaxPages: 8,
  retrievalExcerptChars: 2000,
  indexSizeWarnBytes: 200 * 1024,
};

/**
 * Decision Intelligence (Phase 9) — Gaps 1·2·3. Each layer is independently
 * flag-gated so a partial ship is always safe. Defaults ON per the
 * "quality > cost" standing priority; `enabled: false` reverts to pre-Phase-9
 * behavior. Spec: docs/development/DECISION_INTELLIGENCE.md §1.1.
 */
export interface DecisionIntelligenceSettings {
  /** Master flag. */
  enabled: boolean;
  // ---- Gap 2 (honest confidence & consensus) ----
  /** Round-1 members blind to peers (anti-anchoring, C1). */
  independentRound1: boolean;
  /** Run the Frame pass before round 1 (Gap 1, but gated here for cohesion). */
  framePass: boolean;
  aggregation: 'surprisingly-popular' | 'confidence-weighted';
  /** Resample members k× for self-consistency (cost — default off). */
  calibratedMode: boolean;
  /** k (only used when calibratedMode). */
  calibratedSamples: number;
  // ---- Gap 1 (Board Verdict) ----
  /** Pre-mortem / red-team pass before verdict. */
  redTeam: boolean;
  /** Verify load-bearing claims (Tier 2 — default off). */
  chainOfVerification: boolean;
  /** Generate the Board Verdict on conclude. */
  verdict: boolean;
  verdictModel: ClaudeModelAlias | ClaudeModel;
  verdictThinkingEffort: 'low' | 'medium' | 'high';
  // ---- Gap 3 (close the loop) ----
  /** Promote verdict → open Decision on conclude. */
  autoCreateDecision: boolean;
  /** Ingest resolved outcomes back into the wiki as pastLessons. */
  feedOutcomesToWiki: boolean;
}

export const DEFAULT_DECISION_INTELLIGENCE_SETTINGS: DecisionIntelligenceSettings = {
  enabled: true,
  independentRound1: true,
  framePass: true,
  aggregation: 'surprisingly-popular',
  calibratedMode: false,
  calibratedSamples: 3,
  redTeam: true,
  chainOfVerification: false,
  verdict: true,
  verdictModel: 'opus',
  verdictThinkingEffort: 'high',
  autoCreateDecision: true,
  feedOutcomesToWiki: true,
};

export interface AppSettings {
  boardTitle: string;
  maxMembersPerDiscussion: number;
  maxTurnsPerDiscussion: number;
  orchestratorPromptStyle: 'analytical' | 'creative' | 'balanced';
  autoSummarization: boolean;
  consensusThreshold: number;
  enableUserInteraction: boolean;
  userInteractionTimeout: number;
  clarificationThreshold: number;
  /** Default model for board members, orchestrator, summary, etc. */
  primaryModel: ClaudeModelAlias | ClaudeModel;
  /** Heavier model for research-grounded calls (skill task research, sparring). */
  researchModel: ClaudeModelAlias | ClaudeModel;
  /** Cheaper model for fast classification. */
  fastModel: ClaudeModelAlias | ClaudeModel;
  /** Per-call budget cap passed via --max-budget-usd. */
  perCallBudgetUsd?: number;
  budgetSettings?: UsageBudgetSettings;
  /** Locale for narrative-event messages and date formatting. */
  locale?: string;
  /** Knowledge Wiki (Phase 1.5) — replaces BusinessContext. */
  knowledgeWiki?: KnowledgeWikiSettings;
  /** Decision Intelligence (Phase 9) — Gaps 1·2·3. */
  decisionIntelligence?: DecisionIntelligenceSettings;
  /**
   * Active board id (Phase 7). When set, `aab discuss start` convenes this
   * board's roster by default. `undefined` ⇒ "All active members" (the
   * implicit default board). Per-workspace (lives in settings.json).
   */
  activeBoardId?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  boardTitle: 'AI Advisory Board',
  maxMembersPerDiscussion: 5,
  maxTurnsPerDiscussion: 10,
  orchestratorPromptStyle: 'balanced',
  autoSummarization: true,
  consensusThreshold: 75,
  enableUserInteraction: true,
  userInteractionTimeout: 30,
  clarificationThreshold: 60,
  primaryModel: 'sonnet',
  researchModel: 'opus',
  fastModel: 'haiku',
  perCallBudgetUsd: 5.0,
  budgetSettings: { warningThresholdPercent: 80 },
  locale: 'en',
  knowledgeWiki: { ...DEFAULT_KNOWLEDGE_WIKI_SETTINGS },
  decisionIntelligence: { ...DEFAULT_DECISION_INTELLIGENCE_SETTINGS },
};

// ============================================================
// Skill generation runs (Action Board solve output)
// ============================================================

export interface SkillPackageFile {
  path: string;
  content: string;
}

export interface SkillCapabilityProfile {
  generatedAt: string;
  microSteps: Array<{ id: string; title: string; description: string; requiredCapabilities: string[] }>;
  requiredCapabilities: Array<{
    id: string;
    label: string;
    category: string;
    rationale: string;
    inferredTools?: string[];
    fallbackSummary?: string;
  }>;
  confirmedAvailableCapabilityIds: string[];
  unavailableCapabilityIds: string[];
  fallbackPlans: Array<{
    capabilityId: string;
    mode: 'artifact-draft' | 'manual-handoff' | 'ask-user-choice';
    preferredOutputFormat?: 'markdown' | 'docx' | 'txt' | 'json';
    instruction?: string;
  }>;
  notes?: string;
}

export interface AgentEnvironment {
  targetPlatform?: 'claude-code' | 'claude-cowork' | 'openclaw';
  mcpServers: string[];
  cliTools: string[];
  envVariables: string[];
  notes?: string;
}

export interface SkillGenerationRun {
  id: string;
  actionItemId: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  startedAt: string;
  completedAt?: string;
  costUsd: number;
  cacheHitRate: number;
  durationMs: number;
  files: SkillPackageFile[];
  installPath?: string;
  metadata: {
    skillName: string;
    confirmedCapabilityProfile?: SkillCapabilityProfile;
    agentEnvironment?: AgentEnvironment;
    decompositionSubtaskCount?: number;
    researchSourceCount?: number;
    singleLoopTurnCount?: number;
    criticScore?: number;
    criticPassed?: boolean;
    repairAttempts?: number;
    securityReview?: { mode: 'loose' | 'strict'; recommendation: 'loose' | 'strict' | 'defer' };
    triggerEvaluation?: {
      precision: number;
      recall: number;
      shouldTrigger: string[];
      shouldNotTrigger: string[];
    };
    potencyPassFileCount?: number;
  };
}

// ============================================================
// Token usage
// ============================================================

export interface TokenUsageLog {
  id: string;
  discussionId?: string;
  roundNumber?: number;
  turnNumber?: number;
  feature: string;
  operationType: string;
  model: string;
  tokens: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    cacheReadTokens?: number;
    cacheCreationTokens?: number;
    totalTokenCount: number;
  };
  costUsd: number;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

// ============================================================
// User-customisable prompts
// ============================================================

export interface UserPrompt {
  id: string;
  promptKey: string;
  promptName: string;
  promptDescription: string;
  promptTemplate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// Storage interface (Phase 0 surface; expands per phase)
// ============================================================

export interface StorageService {
  // Settings
  loadSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;

  // Members
  loadBoardMembers(): Promise<AdvisoryBoardMember[]>;
  saveBoardMember(member: AdvisoryBoardMember): Promise<void>;
  updateBoardMember(member: AdvisoryBoardMember): Promise<void>;
  deleteBoardMember(id: string): Promise<void>;

  // Boards (member groups)
  loadBoards(): Promise<Board[]>;
  saveBoard(board: Board): Promise<void>;
  updateBoard(board: Board): Promise<void>;
  deleteBoard(id: string): Promise<void>;

  // Blind spots (Dalio, Life 3.6c): the user's known weaknesses, checked by the coach
  loadBlindSpots(): Promise<BlindSpot[]>;
  saveBlindSpots(blindSpots: BlindSpot[]): Promise<void>;

  // Principles
  loadPrinciples(): Promise<Principle[]>;
  savePrinciple(principle: Principle): Promise<void>;
  updatePrinciple(principle: Principle): Promise<void>;
  deletePrinciple(id: string): Promise<void>;

  // Decision sessions (principle-based coaching)
  loadDecisionSessions(): Promise<DecisionSession[]>;
  loadDecisionSessionById(id: string): Promise<DecisionSession | null>;
  saveDecisionSession(session: DecisionSession): Promise<void>;
  updateDecisionSession(session: DecisionSession): Promise<void>;
  deleteDecisionSession(id: string): Promise<void>;

  // Sparring sessions (1:1 deep dive)
  loadSparringSessionsForDiscussion(discussionId: string): Promise<SparringSession[]>;
  loadSparringSessionById(sessionId: string): Promise<SparringSession | null>;
  saveSparringSession(session: SparringSession): Promise<void>;
  updateSparringSession(session: SparringSession): Promise<void>;
  deleteSparringSession(sessionId: string): Promise<void>;
  saveSparringMessage(sessionId: string, message: SparringMessage): Promise<void>;

  // Business context / profile
  loadBusinessContext(): Promise<BusinessContext[]>;
  saveBusinessContext(context: BusinessContext): Promise<void>;
  updateBusinessContext(context: BusinessContext): Promise<void>;
  deleteBusinessContext(id: string): Promise<void>;
  loadBusinessProfile(): Promise<BusinessProfile | null>;
  saveBusinessProfile(profile: BusinessProfile): Promise<void>;

  // Discussions
  loadDiscussions(): Promise<Discussion[]>;
  loadDiscussionPage(options?: { limit?: number; offset?: number; includeArchived?: boolean }): Promise<{
    discussions: Discussion[];
    totalCount: number;
    hasMore: boolean;
  }>;
  loadDiscussionById(id: string): Promise<Discussion | null>;
  saveDiscussion(discussion: Discussion): Promise<void>;
  updateDiscussion(discussion: Discussion): Promise<void>;
  deleteDiscussion(id: string): Promise<void>;
  archiveDiscussion(id: string): Promise<void>;
  unarchiveDiscussion(id: string): Promise<void>;

  // Action items (kanban)
  loadActionItems(): Promise<ActionItem[]>;
  saveActionItem(item: ActionItem): Promise<void>;
  updateActionItem(item: ActionItem): Promise<void>;
  deleteActionItem(id: string): Promise<void>;

  // Decisions (Phase 9 — one JSON file per decision under decisions/)
  loadDecisions(): Promise<Decision[]>;
  loadDecisionById(id: string): Promise<Decision | null>;
  saveDecision(d: Decision): Promise<void>;
  updateDecision(d: Decision): Promise<void>;
  deleteDecision(id: string): Promise<void>;

  // Calibration ledger (Phase 9 — append-only JSONL, per-day file)
  appendCalibrationRecord(rec: CalibrationRecord): Promise<void>;
  loadCalibrationRecords(opts?: { since?: string }): Promise<CalibrationRecord[]>;

  // Skill runs
  loadSkillRuns(actionItemId: string): Promise<SkillGenerationRun[]>;
  saveSkillRun(run: SkillGenerationRun): Promise<void>;
  getSkillRun(runId: string): Promise<SkillGenerationRun | null>;
  deleteSkillRun(runId: string): Promise<void>;

  // Token usage (append-only JSONL)
  appendTokenUsageLog(log: TokenUsageLog): Promise<void>;
  loadTokenUsageLogs(options?: { since?: string; limit?: number }): Promise<TokenUsageLog[]>;

  // User-customised prompts
  loadPrompts(): Promise<UserPrompt[]>;
  savePrompt(prompt: UserPrompt): Promise<void>;
  updatePrompt(prompt: UserPrompt): Promise<void>;
  deletePrompt(id: string): Promise<void>;

  // Workspace info
  getWorkspaceId(): string;
  getWorkspaceRoot(): string;
}
