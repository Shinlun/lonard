// Reference text: the other languages must have the same keys
export const fr = {
  meta: {
    title: 'Lonard, le réseau social privé de votre famille',
    description: 'Actualités, calendrier, profils, arbre généalogique et assistant, réunis dans un espace privé où l\'on entre sur invitation.',
  },
  header: {
    home: 'Lonard, accueil',
    languages: 'Langue',
    contact: 'Contact',
    sections: 'Sections de la page',
    features: 'Fonctionnalités',
    assistant: 'Assistant',
    installation: 'Installation',
  },
  hero: {
    title: 'Le réseau social privé de votre famille',
    description: 'Actualités, calendrier, profils, arbre généalogique et assistant, réunis dans un espace où l\'on entre sur invitation.',
    seeFeatures: 'Voir les fonctionnalités',
    image: 'Page d\'accueil de Lonard, avec les prochains anniversaires, les membres et les actualités',
  },
  features: {
    post: {
      title: 'Actualités',
      description: 'Le fil de la famille, où chacun raconte ce qui se passe chez lui.',
      points: [
        'Texte, photos, vidéos et musique, seuls ou en album',
        'Commentaires, réactions et mentions',
        'Un événement du calendrier peut accompagner la publication',
        'Recherche par titre, contenu ou auteur',
      ],
      image: 'Publication avec des photos, des réactions et des commentaires de la famille',
    },
    calendar: {
      title: 'Calendrier',
      description: 'Les fêtes, les réunions et les dates à ne pas manquer.',
      points: [
        'Anniversaires ajoutés depuis les profils',
        'Anniversaires de mariage',
        'Événements avec invités, privés ou ouverts à toute la famille',
        'Répétition par jour, semaine, mois ou année',
      ],
      image: 'Calendrier du mois, avec les anniversaires et les événements de la famille',
    },
    member: {
      title: 'Membres',
      description: 'Une fiche pour chacun, des aïeux aux plus jeunes.',
      points: [
        'Dates, surnom, nom de naissance et photo',
        'Adresse, téléphone et e-mail',
        'Liens familiaux et publications de la personne',
        'Un proche peut gérer la fiche de quelqu\'un qui n\'a pas de compte',
      ],
      image: 'Fiche d\'un membre, avec ses informations, son contact et sa famille',
    },
    genealogy: {
      title: 'Généalogie',
      description: 'L\'arbre se construit à partir des liens entre les membres.',
      points: [
        'Parents, enfants, époux et conjoints',
        'Point de départ au choix, pour suivre une autre branche',
        'Zoom et déplacement dans l\'arbre',
        'Un clic sur une personne recentre l\'arbre sur elle',
      ],
      image: 'Arbre généalogique de la famille sur plusieurs générations',
    },
    assistant: {
      title: 'Demandez à Lonard',
      description: 'L\'assistant cherche dans ce que vous avez le droit de voir, ouvre la bonne page et prépare les modifications. Rien ne change sans votre confirmation.',
      points: [
        'Questions sur les membres, les liens de parenté et les événements',
        'Création et modification de profils, de liens et d\'événements',
        'Réglage de vos préférences',
        'Clé API commune à la famille, ou la vôtre',
      ],
      image: 'Conversation avec l\'assistant, qui répond à une question puis propose d\'ajouter un membre, à confirmer',
      note: 'Pour répondre, il envoie vos messages et les informations consultées à Anthropic, qui fournit l\'IA.',
    },
    notifications: {
      title: 'Notifications et e-mails',
      description: 'Pour suivre la famille sans devoir ouvrir l\'application tous les jours.',
      points: [
        'Alerte pour un commentaire, une réaction, une mention ou une invitation',
        'E-mail à chaque nouvelle publication',
        'Rappel la veille des événements',
        'Récapitulatif de la semaine, le dimanche',
      ],
      image: 'Liste des notifications : commentaires, réactions, mentions et invitations',
    },
    settings: {
      title: 'À la façon de chacun',
      description: 'Chaque membre règle Lonard comme il le souhaite.',
      points: [
        'Cinq couleurs, en thème clair ou sombre',
        'Cinq langues',
        'E-mails à activer un par un',
        'Visites guidées pour prendre l\'application en main',
        'Sur ordinateur comme sur téléphone',
      ],
      image: 'Paramètres, avec la couleur du thème, la langue et les e-mails',
    },
  },
  privacy: {
    title: 'Privé par principe',
    description: 'Chaque Lonard est réservé à une seule famille.',
    points: [
      'Comptes créés par la famille, aucune inscription libre',
      'Aucun profil ni fil public',
      'Pas de publicité, pas de pistage par des tiers',
      'Événements privés réservés à leurs invités',
    ],
  },
  installation: {
    title: 'Un Lonard pour votre famille',
    description: 'Une famille, un serveur, ses propres données. À vous de choisir qui s\'en occupe.',
    selfHosted: {
      title: 'Installez-le vous-même',
      price: 'Gratuit',
      description: 'Vous avez un serveur et un nom de domaine : le guide vous accompagne jusqu\'au premier compte.',
      points: [
        'Déploiement avec Docker',
        'Base PostgreSQL et stockage compatible S3',
        'Assistant facultatif, désactivé par défaut',
        'Code consultable sur GitHub, libre pour un usage non commercial',
      ],
      link: 'Guide d\'installation (en anglais)',
    },
    hosted: {
      title: 'Nous l\'hébergeons pour vous',
      price: 'Payant',
      description: 'Vous préférez ne pas gérer de serveur : écrivez-nous, nous en parlons ensemble.',
      points: [
        'Un espace réservé à votre famille',
        'Installation et mises à jour par nos soins',
        'Sauvegardes comprises',
      ],
      link: 'Nous contacter',
    },
  },
  footer: {
    question: 'Envie d\'un Lonard pour votre famille ?',
    install: 'Installer Lonard',
    seeCode: 'Voir le code',
  },
}

export type Texts = typeof fr
