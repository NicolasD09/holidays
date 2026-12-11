import type { TripProgress } from '@/features/trip/api/tripProgress'
import type { Category, Participant } from '@/types/domain'

/**
 * Les deux questions que pose le hub : « où dois-je aller maintenant ? » et
 * « qui manque encore ? ». Pures, donc testables sans React.
 */

/**
 * Une catégorie compte comme traitée dès **un** vote.
 *
 * C'est approximatif — on peut s'être prononcé sur 1 proposition sur 6 et
 * être compté à jour. Toute autre règle (tout voter ? la moitié ?) imposerait
 * une pression que le produit s'interdit (doc 05 §5.1-5), et transformerait
 * un tableau de bord en liste de devoirs.
 *
 * Une catégorie clôturée, ou sans aucune proposition, n'est jamais « à
 * voter » : il n'y a rien à y faire.
 */
export function isActionable(category: Category, progress: TripProgress): boolean {
  if (!isRelevant(category, progress)) return false
  return !progress[category.id]?.votedByMe
}

/**
 * Une catégorie où le participant a quelque chose à faire, ou à avoir fait.
 *
 * Le critère dépend du mode, et c'est le seul endroit qui le sait :
 * - **dates** : il y a toujours un calendrier à peindre, même vide. Une
 *   catégorie dates n'a aucune proposition, donc la mesurer en propositions la
 *   rendait invisible (doc 14 §14.2) ;
 * - **budget** : même chose, il y a toujours un montant à donner ;
 * - **partout ailleurs** : sans proposition, il n'y a rien sur quoi se
 *   prononcer.
 *
 * Une catégorie clôturée n'est jamais concernée : il n'y a plus rien à y faire.
 */
function isRelevant(category: Category, progress: TripProgress): boolean {
  if (category.status === 'closed') return false
  const entry = progress[category.id]
  if (!entry) return false
  if (category.vote_mode === 'availability' || category.vote_mode === 'amount') return true
  return entry.optionCount > 0
}

/** La prochaine catégorie où ce participant a quelque chose à faire. */
export function nextActionable(
  categories: Category[],
  progress: TripProgress,
  afterCategoryId?: string,
): Category | null {
  const start = afterCategoryId
    ? categories.findIndex((category) => category.id === afterCategoryId) + 1
    : 0

  // On repart du début après la dernière : le parcours boucle plutôt que de
  // s'arrêter net sur « suivant » quand il reste à faire plus haut.
  const ordered = [...categories.slice(start), ...categories.slice(0, start)]
  return ordered.find((category) => isActionable(category, progress)) ?? null
}

/** Combien de catégories ce participant a-t-il traitées, sur combien d'utiles ? */
export function countDone(
  categories: Category[],
  progress: TripProgress,
): { done: number; total: number } {
  const relevant = categories.filter((category) => isRelevant(category, progress))
  return {
    done: relevant.filter((category) => progress[category.id]?.votedByMe).length,
    total: relevant.length,
  }
}

/**
 * Qui a tout traité, et qui pas encore — soi compris.
 *
 * **Le budget n'y compte jamais.** On ignore qui a donné son montant, et c'est
 * voulu : « impossible de relancer nominativement sur le budget » est le prix
 * accepté de la sincérité (ADR-006). Le compter ici nommerait tout le monde,
 * toujours, faute de savoir. Sans autre catégorie, les deux listes sont vides.
 */
export function splitParticipation(
  categories: Category[],
  progress: TripProgress,
  participants: Participant[],
): { answered: Participant[]; missing: Participant[] } {
  const relevant = categories.filter(
    (category) => category.vote_mode !== 'amount' && isRelevant(category, progress),
  )
  const answered: Participant[] = []
  const missing: Participant[] = []
  if (relevant.length === 0) return { answered, missing }

  for (const participant of participants) {
    const done = relevant.every((category) =>
      progress[category.id]?.voterIds.includes(participant.id),
    )
    ;(done ? answered : missing).push(participant)
  }
  return { answered, missing }
}

/**
 * Les prénoms de ceux qui n'ont pas encore tout traité, hors soi-même. Même
 * règle que `splitParticipation`.
 */
export function missingParticipants(
  categories: Category[],
  progress: TripProgress,
  participants: Participant[],
  meId: string,
): string[] {
  return splitParticipation(categories, progress, participants)
    .missing.filter((participant) => participant.id !== meId)
    .map((participant) => participant.display_name)
}
