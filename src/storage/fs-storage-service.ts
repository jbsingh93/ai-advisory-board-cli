/**
 * Filesystem-backed StorageService.
 *
 * Each entity is one JSON file (or a JSONL append-only log for token usage).
 * Writes are atomic; settings/members/principles also snapshot the previous
 * version under .snapshots/ before overwrite.
 */
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import {
  AdvisoryBoardMember,
  AppSettings,
  Board,
  BusinessContext,
  BusinessProfile,
  ActionItem,
  CalibrationRecord,
  BlindSpot,
  Decision,
  DecisionSession,
  DEFAULT_SETTINGS,
  Discussion,
  Principle,
  SkillGenerationRun,
  SparringMessage,
  SparringSession,
  StorageService,
  TokenUsageLog,
  UserPrompt,
} from './types.js';
import {
  appendJsonl,
  readJson,
  readJsonlAll,
  writeJsonAtomic,
} from './io.js';
import { ensureWorkspaceDirs, paths, ResolvedWorkspace } from './paths.js';
import { nowIso } from '../core/utils.js';
import { UserError } from '../core/errors.js';

export class FsStorageService implements StorageService {
  private readonly workspace: ResolvedWorkspace;
  private readonly p: ReturnType<typeof paths>;

  constructor(workspace: ResolvedWorkspace) {
    this.workspace = workspace;
    ensureWorkspaceDirs(workspace.root);
    this.p = paths(workspace.root);
  }

  getWorkspaceId(): string {
    return this.workspace.id;
  }

  getWorkspaceRoot(): string {
    return this.workspace.root;
  }

  getWorkspaceScope(): 'home' | 'project' {
    return this.workspace.scope;
  }

  // ============================================================
  // Settings
  // ============================================================

  async loadSettings(): Promise<AppSettings> {
    const data = readJson<Partial<AppSettings>>(this.p.settings, {});
    return { ...DEFAULT_SETTINGS, ...data };
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    writeJsonAtomic(this.p.settings, settings, { snapshotDir: this.p.snapshots });
  }

  // ============================================================
  // Board members
  // ============================================================

  async loadBoardMembers(): Promise<AdvisoryBoardMember[]> {
    return readJson<AdvisoryBoardMember[]>(this.p.members, []);
  }

  async saveBoardMember(member: AdvisoryBoardMember): Promise<void> {
    const all = await this.loadBoardMembers();
    if (all.some((m) => m.id === member.id)) {
      throw new UserError(`Member with id ${member.id} already exists`);
    }
    all.push(member);
    writeJsonAtomic(this.p.members, all, { snapshotDir: this.p.snapshots });
  }

  async updateBoardMember(member: AdvisoryBoardMember): Promise<void> {
    const all = await this.loadBoardMembers();
    const idx = all.findIndex((m) => m.id === member.id);
    if (idx === -1) {
      all.push({ ...member, updatedAt: nowIso() });
    } else {
      all[idx] = { ...member, updatedAt: nowIso() };
    }
    writeJsonAtomic(this.p.members, all, { snapshotDir: this.p.snapshots });
  }

  async deleteBoardMember(id: string): Promise<void> {
    const all = await this.loadBoardMembers();
    const next = all.filter((m) => m.id !== id);
    writeJsonAtomic(this.p.members, next, { snapshotDir: this.p.snapshots });
  }

  // ============================================================
  // Boards
  // ============================================================

  async loadBoards(): Promise<Board[]> {
    return readJson<Board[]>(this.p.boards, []);
  }

  async saveBoard(board: Board): Promise<void> {
    const all = await this.loadBoards();
    await this.validateBoardForPersist(board, all, false);
    all.push({ ...board, memberIds: [...new Set(board.memberIds)] });
    writeJsonAtomic(this.p.boards, all, { snapshotDir: this.p.snapshots });
  }

  async updateBoard(board: Board): Promise<void> {
    const all = await this.loadBoards();
    const idx = all.findIndex((b) => b.id === board.id);
    await this.validateBoardForPersist(board, all, true);
    const next: Board = { ...board, memberIds: [...new Set(board.memberIds)], updatedAt: nowIso() };
    if (idx === -1) all.push(next);
    else all[idx] = next;
    writeJsonAtomic(this.p.boards, all, { snapshotDir: this.p.snapshots });
  }

  async deleteBoard(id: string): Promise<void> {
    const all = await this.loadBoards();
    writeJsonAtomic(this.p.boards, all.filter((b) => b.id !== id), { snapshotDir: this.p.snapshots });
  }

  /**
   * Defensive persistence validation for boards: name bounds, description
   * bounds, slug uniqueness, and member existence. Empty `memberIds` is
   * permitted (a cascade-prune can empty a board — see
   * `pruneMemberFromBoards`); the ≥1-member rule is enforced at the
   * command/REST layer via `validateBoardFields`.
   */
  private async validateBoardForPersist(board: Board, all: Board[], isUpdate: boolean): Promise<void> {
    const name = board.name?.trim() ?? '';
    if (name.length < 1) throw new UserError('Board name is required.');
    if (name.length > 100) throw new UserError('Board name must be ≤ 100 characters.');
    if (board.description && board.description.length > 500) {
      throw new UserError('Board description must be ≤ 500 characters.');
    }
    if (!board.slug || !/^[a-z0-9-]+$/.test(board.slug)) {
      throw new UserError(`Board slug "${board.slug}" is invalid (expected kebab-case).`);
    }
    const slugClash = all.some((b) => b.id !== board.id && b.slug === board.slug);
    if (slugClash) throw new UserError(`Board slug "${board.slug}" is already in use.`);
    const nameClash = all.some(
      (b) => b.id !== board.id && b.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (nameClash) throw new UserError(`A board named "${name}" already exists.`);

    const members = await this.loadBoardMembers();
    const known = new Set(members.map((m) => m.id));
    const missing = [...new Set(board.memberIds)].filter((id) => !known.has(id));
    if (missing.length > 0) throw new UserError(`Board references unknown member id(s): ${missing.join(', ')}`);
    void isUpdate;
  }

  // ============================================================
  // Principles
  // ============================================================

  async loadPrinciples(): Promise<Principle[]> {
    return readJson<Principle[]>(this.p.principles, []);
  }

  async loadBlindSpots(): Promise<BlindSpot[]> {
    const raw = readJson<unknown>(this.p.blindSpots, []);
    return Array.isArray(raw)
      ? (raw as BlindSpot[]).filter((b) => b && typeof b.id === 'string' && typeof b.text === 'string')
      : [];
  }

  async saveBlindSpots(blindSpots: BlindSpot[]): Promise<void> {
    writeJsonAtomic(this.p.blindSpots, blindSpots, { snapshotDir: this.p.snapshots });
  }

  async savePrinciple(principle: Principle): Promise<void> {
    const all = await this.loadPrinciples();
    all.push(principle);
    writeJsonAtomic(this.p.principles, all, { snapshotDir: this.p.snapshots });
  }

  async updatePrinciple(principle: Principle): Promise<void> {
    const all = await this.loadPrinciples();
    const idx = all.findIndex((p) => p.id === principle.id);
    if (idx === -1) all.push({ ...principle, updatedAt: nowIso() });
    else all[idx] = { ...principle, updatedAt: nowIso() };
    writeJsonAtomic(this.p.principles, all, { snapshotDir: this.p.snapshots });
  }

  async deletePrinciple(id: string): Promise<void> {
    const all = await this.loadPrinciples();
    writeJsonAtomic(
      this.p.principles,
      all.filter((p) => p.id !== id),
      { snapshotDir: this.p.snapshots },
    );
  }

  // ============================================================
  // Decision sessions (one JSON file per session under decision-sessions/)
  // ============================================================

  async loadDecisionSessions(): Promise<DecisionSession[]> {
    if (!existsSync(this.p.decisionSessions)) return [];
    const files = readdirSync(this.p.decisionSessions)
      .filter((f) => f.endsWith('.json'))
      .sort();
    const out: DecisionSession[] = [];
    for (const f of files) {
      const session = readJson<DecisionSession | null>(join(this.p.decisionSessions, f), null);
      if (session) out.push(session);
    }
    out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return out;
  }

  async loadDecisionSessionById(id: string): Promise<DecisionSession | null> {
    const path = join(this.p.decisionSessions, `${id}.json`);
    if (!existsSync(path)) return null;
    return readJson<DecisionSession | null>(path, null);
  }

  async saveDecisionSession(session: DecisionSession): Promise<void> {
    if (!existsSync(this.p.decisionSessions)) mkdirSync(this.p.decisionSessions, { recursive: true });
    writeJsonAtomic(join(this.p.decisionSessions, `${session.id}.json`), session);
  }

  async updateDecisionSession(session: DecisionSession): Promise<void> {
    return this.saveDecisionSession({ ...session, updatedAt: nowIso() });
  }

  async deleteDecisionSession(id: string): Promise<void> {
    const path = join(this.p.decisionSessions, `${id}.json`);
    if (existsSync(path)) unlinkSync(path);
  }

  // ============================================================
  // Sparring sessions (sparring/<discussionId>/<sessionId>.json)
  // ============================================================

  async loadSparringSessionsForDiscussion(discussionId: string): Promise<SparringSession[]> {
    const dir = join(this.p.sparring, discussionId);
    if (!existsSync(dir)) return [];
    const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
    const out: SparringSession[] = [];
    for (const f of files) {
      const session = readJson<SparringSession | null>(join(dir, f), null);
      if (session) out.push(session);
    }
    out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return out;
  }

  async loadSparringSessionById(sessionId: string): Promise<SparringSession | null> {
    if (!existsSync(this.p.sparring)) return null;
    const discussionDirs = readdirSync(this.p.sparring, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    for (const did of discussionDirs) {
      const candidate = join(this.p.sparring, did, `${sessionId}.json`);
      if (existsSync(candidate)) {
        return readJson<SparringSession | null>(candidate, null);
      }
    }
    return null;
  }

  async saveSparringSession(session: SparringSession): Promise<void> {
    const dir = join(this.p.sparring, session.discussionId);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeJsonAtomic(join(dir, `${session.id}.json`), session);
  }

  async updateSparringSession(session: SparringSession): Promise<void> {
    return this.saveSparringSession({ ...session, updatedAt: nowIso() });
  }

  async deleteSparringSession(sessionId: string): Promise<void> {
    if (!existsSync(this.p.sparring)) return;
    const discussionDirs = readdirSync(this.p.sparring, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    for (const did of discussionDirs) {
      const candidate = join(this.p.sparring, did, `${sessionId}.json`);
      if (existsSync(candidate)) {
        unlinkSync(candidate);
        return;
      }
    }
  }

  async saveSparringMessage(sessionId: string, message: SparringMessage): Promise<void> {
    const session = await this.loadSparringSessionById(sessionId);
    if (!session) {
      throw new Error(`Sparring session ${sessionId} not found`);
    }
    session.messages.push(message);
    session.updatedAt = nowIso();
    await this.saveSparringSession(session);
  }

  // ============================================================
  // Business context / profile
  // ============================================================

  async loadBusinessContext(): Promise<BusinessContext[]> {
    return readJson<BusinessContext[]>(this.p.businessContext, []);
  }

  async saveBusinessContext(context: BusinessContext): Promise<void> {
    const all = await this.loadBusinessContext();
    all.push(context);
    writeJsonAtomic(this.p.businessContext, all, { snapshotDir: this.p.snapshots });
  }

  async updateBusinessContext(context: BusinessContext): Promise<void> {
    const all = await this.loadBusinessContext();
    const idx = all.findIndex((c) => c.id === context.id);
    if (idx === -1) all.push({ ...context, updatedAt: nowIso() });
    else all[idx] = { ...context, updatedAt: nowIso() };
    writeJsonAtomic(this.p.businessContext, all, { snapshotDir: this.p.snapshots });
  }

  async deleteBusinessContext(id: string): Promise<void> {
    const all = await this.loadBusinessContext();
    writeJsonAtomic(this.p.businessContext, all.filter((c) => c.id !== id), { snapshotDir: this.p.snapshots });
  }

  async loadBusinessProfile(): Promise<BusinessProfile | null> {
    if (!existsSync(this.p.businessProfile)) return null;
    return readJson<BusinessProfile | null>(this.p.businessProfile, null);
  }

  async saveBusinessProfile(profile: BusinessProfile): Promise<void> {
    writeJsonAtomic(this.p.businessProfile, profile, { snapshotDir: this.p.snapshots });
  }

  // ============================================================
  // Discussions (one JSON file per discussion under discussions/)
  // ============================================================

  async loadDiscussions(): Promise<Discussion[]> {
    if (!existsSync(this.p.discussions)) return [];
    const files = readdirSync(this.p.discussions)
      .filter((f) => f.endsWith('.json'))
      .sort();
    const out: Discussion[] = [];
    for (const f of files) {
      const d = readJson<Discussion | null>(join(this.p.discussions, f), null);
      if (d) out.push(d);
    }
    out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return out;
  }

  async loadDiscussionPage(
    options: { limit?: number; offset?: number; includeArchived?: boolean } = {},
  ): Promise<{ discussions: Discussion[]; totalCount: number; hasMore: boolean }> {
    const all = await this.loadDiscussions();
    const filtered = options.includeArchived ? all : all.filter((d) => !d.archivedAt);
    const offset = options.offset ?? 0;
    const limit = options.limit ?? 20;
    const slice = filtered.slice(offset, offset + limit);
    return { discussions: slice, totalCount: filtered.length, hasMore: offset + limit < filtered.length };
  }

  async loadDiscussionById(id: string): Promise<Discussion | null> {
    const path = join(this.p.discussions, `${id}.json`);
    if (!existsSync(path)) return null;
    return readJson<Discussion | null>(path, null);
  }

  async saveDiscussion(discussion: Discussion): Promise<void> {
    const path = join(this.p.discussions, `${discussion.id}.json`);
    writeJsonAtomic(path, discussion);
  }

  async updateDiscussion(discussion: Discussion): Promise<void> {
    return this.saveDiscussion(discussion);
  }

  async deleteDiscussion(id: string): Promise<void> {
    const path = join(this.p.discussions, `${id}.json`);
    if (existsSync(path)) unlinkSync(path);
  }

  async archiveDiscussion(id: string): Promise<void> {
    const d = await this.loadDiscussionById(id);
    if (!d) throw new Error(`Discussion ${id} not found`);
    d.archivedAt = nowIso();
    await this.saveDiscussion(d);
  }

  async unarchiveDiscussion(id: string): Promise<void> {
    const d = await this.loadDiscussionById(id);
    if (!d) throw new Error(`Discussion ${id} not found`);
    d.archivedAt = undefined;
    await this.saveDiscussion(d);
  }

  // ============================================================
  // Action items (kanban)
  // ============================================================

  async loadActionItems(): Promise<ActionItem[]> {
    return readJson<ActionItem[]>(this.p.actionItems, []);
  }

  async saveActionItem(item: ActionItem): Promise<void> {
    const all = await this.loadActionItems();
    all.push(item);
    writeJsonAtomic(this.p.actionItems, all);
  }

  async updateActionItem(item: ActionItem): Promise<void> {
    const all = await this.loadActionItems();
    const idx = all.findIndex((i) => i.id === item.id);
    if (idx === -1) all.push({ ...item, updatedAt: nowIso() });
    else all[idx] = { ...item, updatedAt: nowIso() };
    writeJsonAtomic(this.p.actionItems, all);
  }

  async deleteActionItem(id: string): Promise<void> {
    const all = await this.loadActionItems();
    writeJsonAtomic(this.p.actionItems, all.filter((i) => i.id !== id));
  }

  // ============================================================
  // Decisions (Phase 9 — one JSON file per decision under decisions/)
  // ============================================================

  async loadDecisions(): Promise<Decision[]> {
    if (!existsSync(this.p.decisions)) return [];
    const files = readdirSync(this.p.decisions)
      .filter((f) => f.endsWith('.json'))
      .sort();
    const out: Decision[] = [];
    for (const f of files) {
      const d = readJson<Decision | null>(join(this.p.decisions, f), null);
      if (d) out.push(d);
    }
    out.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
    return out;
  }

  async loadDecisionById(id: string): Promise<Decision | null> {
    // Ids are UUIDs; anything else (e.g. "../settings") must not reach the filesystem.
    if (!/^[A-Za-z0-9-]+$/.test(id)) return null;
    const path = join(this.p.decisions, `${id}.json`);
    if (!existsSync(path)) return null;
    return readJson<Decision | null>(path, null);
  }

  async saveDecision(d: Decision): Promise<void> {
    if (!existsSync(this.p.decisions)) mkdirSync(this.p.decisions, { recursive: true });
    writeJsonAtomic(join(this.p.decisions, `${d.id}.json`), d);
  }

  async updateDecision(d: Decision): Promise<void> {
    return this.saveDecision({ ...d, updatedAt: nowIso() });
  }

  async deleteDecision(id: string): Promise<void> {
    const path = join(this.p.decisions, `${id}.json`);
    if (existsSync(path)) unlinkSync(path);
  }

  // ============================================================
  // Calibration ledger (Phase 9 — append-only JSONL, per-day file)
  // ============================================================

  async appendCalibrationRecord(rec: CalibrationRecord): Promise<void> {
    const date = rec.createdAt.slice(0, 10);
    appendJsonl(join(this.p.calibration, `${date}.jsonl`), rec);
  }

  async loadCalibrationRecords(options: { since?: string } = {}): Promise<CalibrationRecord[]> {
    if (!existsSync(this.p.calibration)) return [];
    const since = options.since ?? '0000-00-00';
    const files = readdirSync(this.p.calibration)
      .filter((f) => f.endsWith('.jsonl') && f.replace('.jsonl', '') >= since)
      .sort();
    const out: CalibrationRecord[] = [];
    for (const f of files) {
      out.push(...readJsonlAll<CalibrationRecord>(join(this.p.calibration, f)));
    }
    out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return out;
  }

  // ============================================================
  // Skill generation runs
  // ============================================================

  async loadSkillRuns(actionItemId: string): Promise<SkillGenerationRun[]> {
    const dir = join(this.p.skillRuns, actionItemId);
    if (!existsSync(dir)) return [];
    const files = readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort();
    const runs: SkillGenerationRun[] = [];
    for (const f of files) {
      const run = readJson<SkillGenerationRun | null>(join(dir, f), null);
      if (run) runs.push(run);
    }
    return runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  async saveSkillRun(run: SkillGenerationRun): Promise<void> {
    const dir = join(this.p.skillRuns, run.actionItemId);
    writeJsonAtomic(join(dir, `${run.id}.json`), run);
  }

  async getSkillRun(runId: string): Promise<SkillGenerationRun | null> {
    if (!existsSync(this.p.skillRuns)) return null;
    const actionDirs = readdirSync(this.p.skillRuns, { withFileTypes: true });
    for (const dirent of actionDirs) {
      if (!dirent.isDirectory()) continue;
      const candidate = join(this.p.skillRuns, dirent.name, `${runId}.json`);
      if (existsSync(candidate)) {
        return readJson<SkillGenerationRun | null>(candidate, null);
      }
    }
    return null;
  }

  async deleteSkillRun(runId: string): Promise<void> {
    if (!existsSync(this.p.skillRuns)) return;
    const actionDirs = readdirSync(this.p.skillRuns, { withFileTypes: true });
    for (const dirent of actionDirs) {
      if (!dirent.isDirectory()) continue;
      const candidate = join(this.p.skillRuns, dirent.name, `${runId}.json`);
      if (existsSync(candidate)) {
        unlinkSync(candidate);
        return;
      }
    }
  }

  // ============================================================
  // Token usage logs (append-only JSONL, per-day file)
  // ============================================================

  async appendTokenUsageLog(log: TokenUsageLog): Promise<void> {
    const date = log.createdAt.slice(0, 10);
    appendJsonl(join(this.p.tokenUsage, `${date}.jsonl`), log);
  }

  async loadTokenUsageLogs(options: { since?: string; limit?: number } = {}): Promise<TokenUsageLog[]> {
    if (!existsSync(this.p.tokenUsage)) return [];
    const since = options.since ?? '0000-00-00';
    const files = readdirSync(this.p.tokenUsage)
      .filter((f) => f.endsWith('.jsonl') && f.replace('.jsonl', '') >= since)
      .sort();
    const out: TokenUsageLog[] = [];
    for (const f of files) {
      out.push(...readJsonlAll<TokenUsageLog>(join(this.p.tokenUsage, f)));
    }
    out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (options.limit) return out.slice(0, options.limit);
    return out;
  }

  // ============================================================
  // User-customised prompts
  // ============================================================

  async loadPrompts(): Promise<UserPrompt[]> {
    return readJson<UserPrompt[]>(this.p.prompts, []);
  }

  async savePrompt(prompt: UserPrompt): Promise<void> {
    const all = await this.loadPrompts();
    all.push(prompt);
    writeJsonAtomic(this.p.prompts, all);
  }

  async updatePrompt(prompt: UserPrompt): Promise<void> {
    const all = await this.loadPrompts();
    const idx = all.findIndex((p) => p.id === prompt.id);
    if (idx === -1) all.push({ ...prompt, updatedAt: nowIso() });
    else all[idx] = { ...prompt, updatedAt: nowIso() };
    writeJsonAtomic(this.p.prompts, all);
  }

  async deletePrompt(id: string): Promise<void> {
    const all = await this.loadPrompts();
    writeJsonAtomic(this.p.prompts, all.filter((p) => p.id !== id));
  }
}
