export interface InventoryItem {
  id: number;
  rankPosition: number;
  name: string;
  description: string | null;
  currentQuantity: number;
  position: number;
}

export interface Quest {
  id: number;
  code: string;
  title: string;
  instructions: string;
  xpReward: number;
  levelId: number;
  rankPosition: number;
  proofLabel: string | null;
  completionLimit: number | null;
  limitScope: 'UNLIMITED' | 'DAY' | 'EVENT' | string;
  limitNotes: string | null;
  validationMode: 'PHOTO' | 'STAMP' | string;
  surprise: boolean;
  standName: string;
  startsAt: string | null;
  endsAt: string | null;
  available: boolean;
  capacity: number | null;
  spotsLeft: number | null;
}

export interface AdventurerQuest extends Quest {
  completed: boolean;
  completedAt: string | null;
  proofSubmitted: boolean;
}

export interface Reward {
  id: number;
  title: string;
  levelName: string;
  minXp: number;
  active: boolean;
  canRedeem: boolean;
  eligible: boolean;
  alreadyRedeemed: boolean;
  remainingToday: number | null;
}

export interface Passport {
  name: string;
  publicCode: string;
  totalXp: number;
  levelName: string;
  nextLevelName: string | null;
  nextLevelMinXp: number | null;
  progressPercent: number;
  ageGroup: 'ADULT' | 'MINOR' | null;
  contactConsent: boolean;
  rewards: Reward[];
}

export type CredentialValidation =
  | {valid: true; credentials: {publicCode: string; password: string}}
  | {valid: false; field: 'publicCode' | 'password'; message: string};

export interface QuestFilters {
  query: string;
  status: 'all' | 'completed' | 'pending';
  level: number | 'all';
  stand: string;
}

export function normalizeParticipantPrefix(participantPrefix: unknown = 'AV'): string {
  if (typeof participantPrefix !== 'string') return 'AV';
  const prefix = participantPrefix.trim().toUpperCase();
  return /^[A-Z]{1,8}$/.test(prefix) ? prefix : 'AV';
}

export function normalizeCredentials(publicCode: string, password: string, participantPrefix = 'AV'): CredentialValidation {
  const prefix = normalizeParticipantPrefix(participantPrefix);
  const match = publicCode.trim().match(new RegExp(`^${prefix}-(\\d{1,5})$`, 'i'));
  if (!match) {
    return {valid: false, field: 'publicCode', message: `Informe o código no formato ${prefix}-00001.`};
  }
  if (!/^\d{4}$/.test(password)) {
    return {valid: false, field: 'password', message: 'A senha deve conter exatamente 4 números.'};
  }
  return {
    valid: true,
    credentials: {publicCode: `${prefix}-${match[1].padStart(5, '0')}`, password},
  };
}

export function buildPassport(adventurer: any, progress: any): Passport {
  const currentLevel = progress?.currentLevel ?? adventurer?.currentLevel ?? adventurer?.level;
  const nextLevel = progress?.nextLevel ?? null;
  const totalXp = Number(progress?.totalXp ?? adventurer?.totalXp ?? 0);
  const currentMinXp = Number(currentLevel?.minXp ?? 0);
  const nextLevelMinXp = nextLevel?.minXp == null ? null : Number(nextLevel.minXp);
  let progressPercent = 100;

  if (nextLevelMinXp !== null) {
    const levelRange = nextLevelMinXp - currentMinXp;
    const rawPercent = levelRange > 0 ? ((totalXp - currentMinXp) / levelRange) * 100 : 0;
    progressPercent = Math.min(100, Math.max(0, Math.round(rawPercent)));
  }

  return {
    name: adventurer?.name || adventurer?.nickname || 'Aventureiro',
    publicCode: adventurer?.publicCode || '',
    totalXp,
    levelName: currentLevel?.name || (typeof currentLevel === 'string' ? currentLevel : 'Sem nível'),
    nextLevelName: nextLevel?.name || null,
    nextLevelMinXp,
    progressPercent,
    ageGroup: adventurer?.ageGroup === 'ADULT' || adventurer?.ageGroup === 'MINOR' ? adventurer.ageGroup : null,
    contactConsent: adventurer?.contactConsent === true,
    rewards: Array.isArray(progress?.rewards) ? [...progress.rewards] : [],
  };
}

export function mergeQuests(catalog: Quest[], adventurerQuests: any[]): AdventurerQuest[] {
  const ownById = new Map<number, any>();
  for (const ownQuest of adventurerQuests) {
    const id = Number(ownQuest?.questId ?? ownQuest?.quest?.id ?? ownQuest?.id);
    if (Number.isFinite(id)) ownById.set(id, ownQuest);
  }

  return catalog.map((quest) => {
    const ownQuest = ownById.get(quest.id);
    const completedAt = ownQuest?.completedAt ?? ownQuest?.validatedAt ?? null;
    return {
      ...quest,
      completed: Boolean(
        ownQuest?.completed || ownQuest?.status === 'COMPLETED' || completedAt,
      ),
      completedAt,
      proofSubmitted: Boolean(
        ownQuest?.proofSubmitted || ownQuest?.photoProofUrl || ownQuest?.proofUrl || ownQuest?.proof?.url,
      ),
    };
  });
}

function searchableText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
}

export function filterQuests(quests: AdventurerQuest[], filters: QuestFilters): AdventurerQuest[] {
  const query = searchableText(filters.query.trim());
  return quests.filter((quest) => {
    if (filters.status === 'completed' && !quest.completed) return false;
    if (filters.status === 'pending' && quest.completed) return false;
    if (filters.level !== 'all' && quest.levelId !== filters.level) return false;
    if (filters.stand !== 'all' && quest.standName !== filters.stand) return false;
    if (!query) return true;
    return searchableText(`${quest.code} ${quest.title} ${quest.instructions} ${quest.standName}`).includes(query);
  });
}

export function formatRewardStatus(reward: Reward): string {
  if (reward.alreadyRedeemed) return 'Já retirado com a equipe';
  if (!reward.active) return 'Indisponível no momento';
  if (reward.remainingToday === 0) return 'Esgotado hoje';
  if (!reward.eligible) return 'Ainda não elegível';
  if (!reward.canRedeem) return 'Retirada indisponível no momento';
  if (reward.remainingToday !== null && reward.remainingToday <= 5) return 'Últimas unidades · retirada presencial';
  return 'Disponível para retirada presencial';
}

export function formatQuestStatus(quest: AdventurerQuest, authenticated: boolean): string {
  if (quest.completed) return 'Concluída';
  if (!quest.available || quest.spotsLeft === 0) return 'Indisponível';
  return authenticated ? 'Pendente' : 'Disponível';
}

export function formatInventoryQuantity(quantity: number): string {
  if (quantity === 0) return 'Esgotado';
  return `${quantity} ${quantity === 1 ? 'unidade' : 'unidades'}`;
}

export function formatCapacity(quest: Quest): string {
  if (!quest.available) return 'Indisponível no momento';
  if (quest.spotsLeft === 0) return 'Nenhuma vaga restante';
  if (quest.spotsLeft !== null) {
    return quest.capacity !== null
      ? `${quest.spotsLeft} de ${quest.capacity} vagas restantes`
      : `${quest.spotsLeft} vagas restantes`;
  }
  if (quest.completionLimit === null) return 'Vagas ilimitadas';
  if (quest.limitScope === 'DAY') return `${quest.completionLimit} vagas por dia`;
  if (quest.limitScope === 'EVENT') return `${quest.completionLimit} vagas no evento`;
  return `${quest.completionLimit} vagas disponíveis`;
}

export function formatValidation(quest: Quest): string {
  const mode = quest.validationMode === 'PHOTO' ? 'Foto' : 'Presencial';
  const proof = quest.proofLabel?.trim();
  if (!proof) return mode;
  const normalizedProof = searchableText(proof);
  if (normalizedProof === searchableText(mode) || (mode === 'Presencial' && normalizedProof.includes('presencial'))) {
    return proof;
  }
  return `${mode} — ${proof}`;
}

export function formatQuestSummary(total: number, completed: number): string {
  const pending = total - completed;
  const completedText = completed === 0 ? 'Nenhuma concluída' : `${completed} ${completed === 1 ? 'concluída' : 'concluídas'}`;
  const pendingText = pending === 0 ? 'nenhuma pendente' : `${pending} ${pending === 1 ? 'pendente' : 'pendentes'}`;
  return `${completedText} · ${pendingText}`;
}

export function shouldShowQuestEmpty(status: 'idle' | 'loading' | 'ready' | 'error', resultCount: number): boolean {
  return status === 'ready' && resultCount === 0;
}
