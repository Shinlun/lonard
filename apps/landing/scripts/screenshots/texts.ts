import type { Language } from '../../app/lib/languages.ts'

interface ScriptTexts {
  /** Question asked to the assistant */
  question: string
  /** Gives everything the assistant needs, so that it answers with the confirmation card */
  newMember: (parents: string) => string
  /** Left by the other accounts, to fill the notifications. The mention is Markdown. */
  comment: string
  mention: (mention: string) => string
  eventTitle: string
}

/** First and last names of the member requested from the assistant, never created. */
export const newMemberName = { firstName: 'Léa', lastName: 'Martin' }

const newMemberFullName = `${newMemberName.firstName} ${newMemberName.lastName}`

export const scriptTexts: Record<Language, ScriptTexts> = {
  fr: {
    question: 'Quels sont les trois prochains anniversaires ?',
    newMember: parents => `Ajoute ${newMemberFullName}, une fille née le 2 mars 2014. Ses parents : ${parents}. Je gère sa fiche.`,
    comment: 'Quelle belle journée !',
    mention: mention => `${mention} tu viens avec nous la prochaine fois ?`,
    eventTitle: 'Cousinade',
  },
  en: {
    question: 'What are the next three birthdays?',
    newMember: parents => `Add ${newMemberFullName}, a girl born on March 2, 2014. Her parents: ${parents}. I manage her profile.`,
    comment: 'What a lovely day!',
    mention: mention => `${mention} are you coming with us next time?`,
    eventTitle: 'Family reunion',
  },
  ko: {
    question: '다가오는 생일 세 개를 알려 줘',
    newMember: parents => `2014년 3월 2일에 태어난 여자아이 ${newMemberFullName}를 추가해 줘. 부모: ${parents}. 프로필은 내가 관리할게.`,
    comment: '정말 멋진 하루였네요!',
    mention: mention => `${mention} 다음에는 같이 가요!`,
    eventTitle: '가족 모임',
  },
}
