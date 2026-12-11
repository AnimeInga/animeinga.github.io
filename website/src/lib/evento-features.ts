export const EVENT_FEATURES = [
  'ACCOUNTS',
  'ADULT_PROFILE',
  'SPONSOR_STANDS',
  'QUESTS',
  'REWARDS',
  'RANKING',
  'LIVE_TV',
  'TALKS',
  'TALK_REVIEWS',
  'NPS',
  'QUIZZES',
  'LEADS',
  'RAFFLE',
] as const;

export type EventFeature = (typeof EVENT_FEATURES)[number];
export type EventFeatures = Record<EventFeature, boolean>;

export interface ContentFeatures {
  talks?: boolean;
  reviews?: boolean;
  nps?: boolean;
}

export function featuresFromConfig(input: any): EventFeatures {
  const source = input?.data?.features ?? input?.features ?? input ?? {};
  return Object.fromEntries(EVENT_FEATURES.map((feature) => [feature, source?.[feature] === true])) as EventFeatures;
}

const globalFeatureByContent = {
  talks: 'TALKS',
  reviews: 'TALK_REVIEWS',
  nps: 'NPS',
} as const;

export function canUseContentFeature(
  config: EventFeatures,
  content: ContentFeatures | {features?: ContentFeatures} | null | undefined,
  feature: keyof typeof globalFeatureByContent,
): boolean {
  const local = content && 'features' in content ? content.features : content;
  return config[globalFeatureByContent[feature]] && local?.[feature] === true;
}

export function canUseAdultArea(passport: any, features: EventFeatures): boolean {
  return passport?.ageGroup === 'ADULT' && (features.ADULT_PROFILE || features.LEADS);
}
