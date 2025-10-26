import {
  CodeIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  ListIcon,
  ListOrderedIcon,
  ListTodoIcon,
  QuoteIcon,
  TextIcon,
} from 'lucide-react'

export const blockTypeToBlockName: Record<
  string,
  { label: Record<string, string>, icon: React.ReactNode }
> = {
  paragraph: {
    label: {
      fr: 'Paragraphe',
      en: 'Paragraph',
      it: 'Paragrafo',
      kr: '문단',
      pl: 'Paragraf',
    },
    icon: <TextIcon className="size-4" />,
  },
  h1: {
    label: {
      fr: 'Titre 1',
      en: 'Heading 1',
      it: 'Titolo 1',
      kr: '제목 1',
      pl: 'Nagłówek 1',
    },
    icon: <Heading1Icon className="size-4" />,
  },
  h2: {
    label: {
      fr: 'Titre 2',
      en: 'Heading 2',
      it: 'Titolo 2',
      kr: '제목 2',
      pl: 'Nagłówek 2',
    },
    icon: <Heading2Icon className="size-4" />,
  },
  h3: {
    label: {
      fr: 'Titre 3',
      en: 'Heading 3',
      it: 'Titolo 3',
      kr: '제목 3',
      pl: 'Nagłówek 3',
    },
    icon: <Heading3Icon className="size-4" />,
  },
  number: {
    label: {
      fr: 'Liste numérotée',
      en: 'Numbered List',
      it: 'Lista numerata',
      kr: '번호 목록',
      pl: 'Lista numerowana',
    },
    icon: <ListOrderedIcon className="size-4" />,
  },
  bullet: {
    label: {
      fr: 'Liste à puces',
      en: 'Bulleted List',
      it: 'Lista puntata',
      kr: '점 목록',
      pl: 'Lista punktowana',
    },
    icon: <ListIcon className="size-4" />,
  },
  check: {
    label: {
      fr: 'Liste à coches',
      en: 'Check List',
      it: 'Lista checkbox',
      kr: '체크 목록',
      pl: 'Lista checkbox',
    },
    icon: <ListTodoIcon className="size-4" />,
  },
  code: {
    label: {
      fr: 'Bloc de code',
      en: 'Code Block',
      it: 'Blocco di codice',
      kr: '코드 블록',
      pl: 'Blok kodu',
    },
    icon: <CodeIcon className="size-4" />,
  },
  quote: {
    label: {
      fr: 'Citation',
      en: 'Quote',
      it: 'Citazione',
      kr: '인용',
      pl: 'Cytat',
    },
    icon: <QuoteIcon className="size-4" />,
  },
}
