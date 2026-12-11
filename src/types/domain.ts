import type { Enums, Tables } from '@/types/database'

/**
 * Types métier dérivés du schéma (doc 04 §4.3).
 *
 * `database.ts` est généré et parle le langage des tables ; ce fichier parle
 * celui du produit. C'est ici qu'on nomme les formes que les RPC renvoient en
 * `json` — côté généré, elles ne sont typées que `Json`, ce qui ne protège
 * personne. Les fonctions des dossiers `api/` de chaque feature sont chargées
 * de valider ce qu'elles reçoivent avant de le présenter sous ces types.
 */

export type TripStatus = Enums<'trip_status'>
export type CategoryKind = Enums<'category_kind'>
export type CategoryStatus = Enums<'category_status'>
export type VoteMode = Enums<'vote_mode'>
export type AvailabilityStatus = Enums<'availability_status'>

export type Trip = Tables<'trips'>
export type Participant = Tables<'participants'>
export type Category = Tables<'categories'>
export type Option = Tables<'options'>
export type Vote = Tables<'votes'>
export type Comment = Tables<'comments'>
export type Availability = Tables<'availabilities'>
/**
 * Une ligne de `budget_answers`. La RLS n'en renvoie jamais qu'une : la
 * sienne (ADR-006).
 */
export type BudgetAnswer = Tables<'budget_answers'>

/**
 * Valeur d'un vote en mode approbation.
 * -1 « non » · 0 « peut-être » · 1 « oui » (doc 03 §3.4).
 */
export type ApprovalValue = -1 | 0 | 1

export const approvalValues = [1, 0, -1] as const satisfies readonly ApprovalValue[]

export function isApprovalValue(value: number): value is ApprovalValue {
  return value === -1 || value === 0 || value === 1
}

/**
 * Les trois états d'un jour peint, dans l'ordre des pinceaux à l'écran.
 *
 * `satisfies` garantit que cette liste reste alignée sur l'enum Postgres : si
 * une valeur y était ajoutée, la compilation casserait ici plutôt qu'à
 * l'exécution, au moment de valider une réponse du serveur.
 */
export const availabilityStatuses = [
  'yes',
  'maybe',
  'no',
] as const satisfies readonly AvailabilityStatus[]

/** Retour de `app_create_trip`. */
export type CreatedTrip = {
  trip_id: string
  slug: string
  participant_id: string
  display_name: string
}

/** Retour de `app_join_trip`. */
export type JoinedTrip = {
  trip_id: string
  participant_id: string
  display_name: string
  is_organizer: boolean
  /** `false` quand l'appareil était déjà participant : l'adhésion est idempotente. */
  created: boolean
}

/** Une catégorie telle qu'exposée par l'aperçu, sans ses propositions. */
export type TripPreviewCategory = {
  id: string
  label: string
  kind: CategoryKind
}

/**
 * Retour de `app_trip_preview` : ce qu'on montre AVANT d'entrer son prénom.
 * Volontairement sans propositions ni votes (doc 03 §3.7).
 */
export type TripPreview = {
  trip_id: string
  slug: string
  title: string
  description: string | null
  cover_emoji: string | null
  status: TripStatus
  participant_count: number
  is_participant: boolean
  categories: TripPreviewCategory[]
}

/** Une ligne de `app_category_results`, déjà classée par score décroissant. */
export type OptionResult = {
  option_id: string
  title: string
  yes_count: number
  maybe_count: number
  no_count: number
  score: number
  voter_count: number
}

/** Catégorie enrichie de ses propositions, forme attendue par l'écran de vote. */
export type CategoryWithOptions = Category & {
  options: Option[]
}

/** Un palier de la courbe d'accessibilité : à ce montant, combien suivent. */
export type BudgetCurvePoint = {
  amount: number
  followers: number
}

/**
 * Retour de `app_budget_summary` — la seule chose qu'on sache jamais des
 * montants des autres. Aucun prénom, aucun identifiant, sous aucun état.
 *
 * - `answer_first` : on n'a pas encore donné son montant ;
 * - `insufficient` : moins de 3 réponses (RM-10) ;
 * - `ready` : les agrégats et la courbe.
 */
export type BudgetSummary =
  | { status: 'answer_first' | 'insufficient'; respondents: number; answered: boolean }
  | {
      status: 'ready'
      respondents: number
      answered: boolean
      min: number
      median: number
      max: number
      step: number
      curve: BudgetCurvePoint[]
    }

/**
 * Une décision, telle que l'écran la lit — une ligne de `decisions` dont le
 * `payload` a été validé (migration 9). Une seule des formes est remplie :
 *
 * - `optionId` + `title` : une proposition, dont le titre a été recopié au
 *   moment de trancher ;
 * - `range` : un créneau de la catégorie dates ;
 * - `amount` : un budget ;
 * - `freeText` : autre chose que ce qui était sur la table.
 */
export type Decision = {
  categoryId: string
  optionId: string | null
  title: string | null
  range: { start: string; end: string } | null
  amount: number | null
  freeText: string | null
  decidedAt: string
}

/**
 * Ce que l'organisateur retient en clôturant. Le type dit ce qui est
 * possible : un créneau n'existe que pour les dates, un montant que pour le
 * budget — `app_close_category` refuse le reste.
 */
export type CloseChoice =
  | { kind: 'option'; optionId: string }
  | { kind: 'range'; start: string; end: string }
  | { kind: 'amount'; amount: number }
  | { kind: 'text'; text: string }

/**
 * Retour de `app_trip_participation` : par catégorie, qui s'est prononcé.
 * Pour le budget, `respondents` est toujours vide — seul le nombre sort
 * (ADR-006).
 */
export type TripParticipation = Record<string, { respondents: string[]; count: number }>
