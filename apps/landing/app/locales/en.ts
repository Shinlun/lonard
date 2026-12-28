import type { Texts } from './fr'

export const en: Texts = {
  meta: {
    title: 'Lonard, your family\'s private social network',
    description: 'News, calendar, profiles, family tree and assistant, together in a private, invite-only space.',
  },
  header: {
    home: 'Lonard, home',
    languages: 'Language',
    contact: 'Contact',
    sections: 'Page sections',
    features: 'Features',
    assistant: 'Assistant',
    installation: 'Installation',
  },
  hero: {
    title: 'Your family\'s private social network',
    description: 'News, calendar, profiles, family tree and assistant, together in one invite-only space.',
    seeFeatures: 'See the features',
    image: 'Lonard home page, with upcoming birthdays, members and news',
  },
  features: {
    post: {
      title: 'Timeline',
      description: 'The family feed, where everyone shares what is going on in their life.',
      points: [
        'Text, photos, videos and music, on their own or in an album',
        'Comments, reactions and mentions',
        'Posts can be linked to a calendar event',
        'Search by title, content or author',
      ],
      image: 'Post with photos, reactions and comments from the family',
    },
    calendar: {
      title: 'Calendar',
      description: 'Celebrations, get-togethers and dates not to miss.',
      points: [
        'Birthdays added from the profiles',
        'Wedding anniversaries',
        'Events with guests, private or open to the whole family',
        'Repeat daily, weekly, monthly or yearly',
      ],
      image: 'Calendar of the month, with family birthdays and events',
    },
    member: {
      title: 'Members',
      description: 'A profile for everyone, from ancestors to the youngest.',
      points: [
        'Dates, nickname, birth name and photo',
        'Address, phone number and email',
        'Family ties and posts',
        'A relative can manage the profile of someone who has no account',
      ],
      image: 'Profile of a member, with their details, contact information and family',
    },
    genealogy: {
      title: 'Genealogy',
      description: 'The family tree builds itself from the ties between members.',
      points: [
        'Parents, children, spouses and partners',
        'Start from anyone to follow another branch',
        'Zoom and move around the tree',
        'Click a person to center the tree on them',
      ],
      image: 'Family tree spanning several generations',
    },
    assistant: {
      title: 'Ask Lonard',
      description: 'The assistant searches what you are allowed to see, opens the right page and prepares changes. Nothing changes until you confirm.',
      points: [
        'Questions about members, family ties and events',
        'Create and edit profiles, family ties and events',
        'Adjust your preferences',
        'One API key for the whole family, or your own',
      ],
      image: 'Conversation with the assistant, which answers a question, then offers to add a member and waits for confirmation',
      note: 'To answer, it sends your messages and the information it looks up to Anthropic, which provides the AI.',
    },
    notifications: {
      title: 'Notifications and emails',
      description: 'Keep up with the family without opening the app every day.',
      points: [
        'Alerts for comments, reactions, mentions and invitations',
        'An email for each new post',
        'A reminder the day before an event',
        'A recap of the week, every Sunday',
      ],
      image: 'List of notifications: comments, reactions, mentions and invitations',
    },
    settings: {
      title: 'Make it your own',
      description: 'Each member sets up Lonard the way they like.',
      points: [
        'Five colors, in a light or dark theme',
        'Five languages',
        'Emails you turn on one by one',
        'Guided tours to get to know the app',
        'On a computer or a phone',
      ],
      image: 'Settings, with the theme color, the language and the emails',
    },
  },
  privacy: {
    title: 'Private by design',
    description: 'Each Lonard is for one family only.',
    points: [
      'Accounts created by the family, no open sign-up',
      'No public profile or feed',
      'No ads, no third-party tracking',
      'Private events visible only to their guests',
    ],
  },
  installation: {
    title: 'A Lonard for your family',
    description: 'One family, one server, its own data. You choose who runs it.',
    selfHosted: {
      title: 'Install it yourself',
      price: 'Free',
      description: 'You have a server and a domain name: the guide takes you to your first account.',
      points: [
        'Deployed with Docker',
        'PostgreSQL database and S3-compatible storage',
        'Optional assistant, off by default',
        'Code available on GitHub, free for noncommercial use',
      ],
      link: 'Installation guide',
    },
    hosted: {
      title: 'We host it for you',
      price: 'Paid',
      description: 'You would rather not run a server: write to us and we will talk about it.',
      points: [
        'A space for your family only',
        'We install it and keep it up to date',
        'Backups included',
      ],
      link: 'Contact us',
    },
  },
  footer: {
    question: 'Want a Lonard for your family?',
    install: 'Install Lonard',
    seeCode: 'See the code',
  },
}
