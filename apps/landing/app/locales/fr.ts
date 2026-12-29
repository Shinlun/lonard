// Reference text: the other languages must have the same keys
export const fr = {
  meta: {
    title: 'Lonard, le réseau social privé de votre famille',
    description: 'Actualités, calendrier, profils, arbre généalogique et assistant, réunis dans un espace privé où l\'on entre sur invitation.',
  },
  links: {
    newTab: '(s\'ouvre dans un nouvel onglet)',
  },
  screenshots: {
    enlarge: 'Agrandir l\'image',
    enlarged: 'Image agrandie',
    close: 'Fermer',
  },
  header: {
    home: 'Lonard, accueil',
    languages: 'Langue',
    contact: 'Contact',
    sections: 'Sections de la page',
    features: 'Fonctionnalités',
    installation: 'Installation',
  },
  hero: {
    title: 'Le réseau social privé de votre famille',
    description: 'Actualités, calendrier, profils, arbre généalogique et assistant, réunis dans un espace où l\'on entre sur invitation.',
    seeFeatures: 'Voir les fonctionnalités',
    image: 'Page d\'accueil de Lonard, avec les prochains anniversaires, les membres et les actualités',
  },
  features: {
    timeline: {
      title: 'Actualités',
      description: 'Le fil où la famille se donne des nouvelles.',
      points: [
        'Photos, vidéos et musique, en publication ou en album',
        'Commentaires, réactions et mentions',
        'Recherche avancée pour retrouver un souvenir',
      ],
      image: 'Fil d\'actualités, avec plusieurs publications de la famille',
      phoneImage: 'Publication sur un téléphone, avec des photos, des réactions et des commentaires de la famille',
    },
    calendar: {
      title: 'Calendrier',
      description: 'Les anniversaires, les fêtes et les réunions de famille, au même endroit.',
      points: [
        'Les anniversaires s\'ajoutent tout seuls depuis les profils',
        'Événements privés ou ouverts à toute la famille',
        'Événements récurrents',
      ],
      image: 'Calendrier du mois, avec les anniversaires et les événements de la famille',
    },
    member: {
      title: 'Membres',
      description: 'Chacun a sa place dans la famille, des aïeux aux plus jeunes.',
      points: [
        'Fiche de profil : photo, dates et coordonnées',
        'Liens familiaux entre les membres',
        'Comptes en gestion : un proche s\'occupe du profil de ceux qui n\'ont pas de compte, comme les plus jeunes',
      ],
      image: 'Fiche d\'un membre, avec ses informations, son contact et sa famille',
    },
    genealogy: {
      title: 'Généalogie',
      description: 'L\'arbre de la famille se dessine tout seul, à partir des liens familiaux.',
      points: [
        'Plusieurs générations sur un même arbre',
        'Parents, enfants et conjoints',
        'Chaque branche à explorer',
      ],
      image: 'Arbre généalogique de la famille sur plusieurs générations',
    },
    assistant: {
      title: 'Demandez à Lonard',
      description: 'Posez une question sur la famille ou demandez une modification : l\'assistant s\'en charge, et rien ne change sans votre accord.',
      points: [
        'Il répond sur les membres, les liens de parenté et les événements',
        'Il prépare les ajouts et les modifications, que vous validez',
        'Il ne voit que ce que vous avez le droit de voir',
      ],
      image: 'Conversation avec l\'assistant, qui répond à une question puis propose d\'ajouter un membre, à confirmer',
      note: 'Optionnel. L\'assistant utilise l\'IA d\'Anthropic pour traiter vos demandes.',
    },
    notifications: {
      title: 'Notifications et e-mails',
      description: 'Restez au courant sans ouvrir Lonard tous les jours. Chacun choisit ce qu\'il reçoit.',
      points: [
        'Notifications pour les commentaires, les réactions, les mentions et les invitations',
        'Rappel la veille des événements',
        'Récapitulatif de la semaine par e-mail',
      ],
      image: 'Liste des notifications : commentaires, réactions, mentions et invitations',
    },
    settings: {
      title: 'À la façon de chacun',
      description: 'Chacun adapte Lonard à ses goûts.',
      points: [
        'Thème clair ou sombre, en cinq couleurs',
        'Disponible en cinq langues',
        'Sur ordinateur comme sur téléphone',
      ],
      image: 'Paramètres, avec la couleur du thème, la langue et les e-mails',
      phoneImage: 'Les mêmes paramètres sur un téléphone',
    },
  },
  privacy: {
    title: 'Privé par principe',
    description: 'Votre espace n\'est ouvert qu\'à votre famille.',
    points: [
      'On y entre uniquement sur invitation',
      'Rien n\'est public : ni profil, ni publication',
      'Ni publicité, ni pistage',
    ],
  },
  installation: {
    title: 'Lonard pour votre famille',
    description: 'Chaque famille a son propre espace, avec ses propres données. À vous de choisir qui s\'en occupe.',
    selfHosted: {
      title: 'Installez-le vous-même',
      price: 'Gratuit',
      description: 'Avec un serveur et un nom de domaine, le guide vous accompagne jusqu\'à votre premier compte.',
      points: [
        'Installation avec Docker',
        'Vos données restent sur votre serveur',
        'Code source disponible, libre pour un usage non commercial',
      ],
      link: 'Guide d\'installation (en anglais)',
    },
    hosted: {
      title: 'Nous l\'hébergeons pour vous',
      price: 'Payant',
      description: 'Pas envie de gérer un serveur ? Écrivez-nous, on en parle.',
      points: [
        'Un espace réservé à votre famille',
        'Installation et mises à jour incluses',
        'Sauvegardes incluses',
      ],
      link: 'Nous contacter',
    },
  },
  footer: {
    question: 'Prêt à réunir votre famille sur Lonard ?',
    install: 'Installer Lonard',
    seeCode: 'Voir le code',
  },
}

export type Texts = typeof fr
