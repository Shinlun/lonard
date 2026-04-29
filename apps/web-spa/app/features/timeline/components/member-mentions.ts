import type { MemberSchema } from '@lonestone/openapi-generator'
import type { MentionOption } from '@lonestone/ui/components/layout/MarkdownEditor'

export interface MemberMentionOption extends MentionOption {
  memberId: string
  firstName: string
  lastName: string
  nickname?: string | null
}

export interface MentionTrigger {
  query: string
  startIndex: number
}

export interface MarkdownMention {
  displayText: string
  markdownText: string
}

export function formatMemberDisplayName(member: Pick<MemberSchema, 'firstName' | 'lastName'>): string {
  return `${member.firstName} ${member.lastName}`
}

export function buildMemberMentionLink(member: Pick<MemberSchema, 'id' | 'firstName'>): string {
  return `[@${member.firstName}](/members/${member.id})`
}

export function getMarkdownTextPreview(markdown: string, maxLength: number): string {
  const text = markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/([*_`~#>])/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  if (text.length <= maxLength) {
    return text
  }

  return `${text.slice(0, maxLength).trim()}...`
}

export function parseMarkdownMentions(markdown: string): { displayValue: string, mentions: MarkdownMention[] } {
  const mentions: MarkdownMention[] = []
  const displayValue = markdown.replace(/\[(@[^\]]+)\]\((\/members\/[^)]+)\)/g, (markdownText: string, displayText: string) => {
    mentions.push({ displayText, markdownText })
    return displayText
  })

  return { displayValue, mentions }
}

export function applyMarkdownMentions(displayValue: string, mentions: MarkdownMention[]): string {
  let markdown = ''
  let searchStartIndex = 0

  for (const mention of mentions) {
    const mentionIndex = displayValue.indexOf(mention.displayText, searchStartIndex)

    if (mentionIndex === -1) {
      continue
    }

    markdown += displayValue.slice(searchStartIndex, mentionIndex)
    markdown += mention.markdownText
    searchStartIndex = mentionIndex + mention.displayText.length
  }

  return `${markdown}${displayValue.slice(searchStartIndex)}`
}

export function getMentionTrigger(value: string, caretIndex: number): MentionTrigger | undefined {
  const textBeforeCaret = value.slice(0, caretIndex)
  const match = /(?:^|\s)@([\p{L}\p{N}_-]*)$/u.exec(textBeforeCaret)

  if (!match || match.index === undefined) {
    return undefined
  }

  return {
    query: match[1] ?? '',
    startIndex: match.index + match[0].lastIndexOf('@'),
  }
}

export function mapMemberToMentionOption(member: MemberSchema): MemberMentionOption {
  const label = formatMemberDisplayName(member)

  return {
    id: member.id,
    memberId: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
    nickname: member.nickname,
    label,
    subtitle: member.nickname ?? undefined,
    avatarUrl: member.avatar,
    href: `/members/${member.id}`,
    insertText: `@${member.firstName}`,
  }
}

export function mapMembersToMentionOptions(members: MemberSchema[] | undefined): MemberMentionOption[] {
  return members?.map(mapMemberToMentionOption) ?? []
}
