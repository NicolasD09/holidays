import type { Participant } from '@/types/domain'

const EMOJIS = ['🦊', '🐼', '🐸', '🦉', '🐙', '🦁', '🐨', '🐧', '🦄', '🐢', '🐝', '🦜']
/** Pastels : l'emoji reste lisible dessus en thème clair comme en sombre. */
const COLORS = ['#fecaca', '#fed7aa', '#fde68a', '#bbf7d0', '#a5f3fc', '#bfdbfe', '#ddd6fe', '#fbcfe8']

/**
 * L'avatar d'un participant, dérivé de son identifiant : rien à choisir, rien
 * à stocker. Une valeur en base, si un jour il y en a une, l'emporte.
 */
export function avatarFor(
  participant: Pick<Participant, 'id' | 'avatar_emoji' | 'avatar_color'>,
): { emoji: string; color: string } {
  // FNV-1a : stable d'un appareil à l'autre, c'est tout ce qu'on lui demande.
  let hash = 0x811c9dc5
  for (const char of participant.id) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0
  }

  return {
    emoji: participant.avatar_emoji ?? EMOJIS[hash % EMOJIS.length]!,
    color: participant.avatar_color ?? COLORS[(hash >>> 8) % COLORS.length]!,
  }
}
