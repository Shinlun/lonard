import type { Texts } from './fr'

export const en: Texts = {
  meta: {
    title: 'Lonard, your family\'s private social network',
    description: 'News, calendar, profiles, family tree and assistant, together in a private, invite-only space.',
  },
  links: {
    newTab: '(opens in a new tab)',
  },
  screenshots: {
    enlarge: 'Enlarge the image',
    enlarged: 'Enlarged image',
    close: 'Close',
  },
  header: {
    home: 'Lonard, home',
    languages: 'Language',
    contact: 'Contact',
    sections: 'Page sections',
    features: 'Features',
    installation: 'Installation',
  },
  hero: {
    title: 'Your family\'s private social network',
    description: 'News, calendar, profiles, family tree and assistant, together in one invite-only space.',
    seeFeatures: 'See the features',
    image: 'Lonard home page, with upcoming birthdays, members and news',
  },
  features: {
    timeline: {
      title: 'Timeline',
      description: 'Where the family shares its news.',
      points: [
        'Photos, videos and music, in a post or an album',
        'Comments, reactions and mentions',
        'Advanced search to find a memory again',
      ],
      image: 'Timeline, with several posts from the family',
      phoneImage: 'Post on a phone, with photos, reactions and comments from the family',
    },
    calendar: {
      title: 'Calendar',
      description: 'Birthdays, celebrations and family get-togethers, all in one place.',
      points: [
        'Birthdays are added automatically from the profiles',
        'Events that are private or open to the whole family',
        'Recurring events',
      ],
      image: 'Calendar of the month, with family birthdays and events',
    },
    member: {
      title: 'Members',
      description: 'Everyone has their place in the family, from ancestors to the youngest.',
      points: [
        'Profile page: photo, dates and contact details',
        'Family ties between members',
        'Managed accounts: a relative looks after the profile of those who have no account, such as the youngest',
      ],
      image: 'Profile of a member, with their details, contact information and family',
    },
    genealogy: {
      title: 'Genealogy',
      description: 'The family tree draws itself, based on family ties.',
      points: [
        'Several generations on a single tree',
        'Parents, children and partners',
        'Every branch to explore',
      ],
      image: 'Family tree spanning several generations',
    },
    assistant: {
      title: 'Ask Lonard',
      description: 'Ask a question about the family or request a change: the assistant takes care of it, and nothing changes without your approval.',
      points: [
        'It answers questions about members, family ties and events',
        'It prepares additions and changes for you to approve',
        'It only sees what you are allowed to see',
      ],
      image: 'Conversation with the assistant, which answers a question, then offers to add a member and waits for confirmation',
      note: 'Optional. The assistant uses Anthropic\'s AI to process your requests.',
    },
    notifications: {
      title: 'Notifications and emails',
      description: 'Stay in the loop without opening Lonard every day. Everyone chooses what they receive.',
      points: [
        'Notifications for comments, reactions, mentions and invitations',
        'A reminder the day before an event',
        'A weekly recap by email',
      ],
      image: 'List of notifications: comments, reactions, mentions and invitations',
    },
    settings: {
      title: 'Make it your own',
      description: 'Everyone adapts Lonard to their taste.',
      points: [
        'Light or dark theme, in five colors',
        'Available in five languages',
        'On a computer or a phone',
      ],
      image: 'Settings, with the theme color, the language and the emails',
      phoneImage: 'The same settings on a phone',
    },
  },
  privacy: {
    title: 'Private by design',
    description: 'Your space is open to your family only.',
    points: [
      'The only way in is by invitation',
      'Nothing is public: no profiles, no posts',
      'No ads, no tracking',
    ],
  },
  installation: {
    title: 'Lonard for your family',
    description: 'Each family has its own space, with its own data. You choose who takes care of it.',
    selfHosted: {
      title: 'Install it yourself',
      price: 'Free',
      description: 'With a server and a domain name, the guide takes you all the way to your first account.',
      points: [
        'Installation with Docker',
        'Your data stays on your server',
        'Source code available, free for noncommercial use',
      ],
      link: 'Installation guide',
    },
    hosted: {
      title: 'We host it for you',
      price: 'Paid',
      description: 'Don\'t feel like running a server? Write to us and we\'ll talk about it.',
      points: [
        'A space for your family only',
        'Installation and updates included',
        'Backups included',
      ],
      link: 'Contact us',
    },
  },
  footer: {
    question: 'Ready to bring your family together on Lonard?',
    install: 'Install Lonard',
    seeCode: 'See the code',
  },
}
