/**
 * Home-page copy (spec section 9.1). No metric values live here: the results strip reads them from
 * the metrics JSON files.
 *
 * NOTE: the spec asks for one sentence per SDG "from the presentation". The presentation was not
 * provided, so the SDG sentences below are drafts to be replaced with the presentation wording.
 */

export interface UseCase {
  id: string
  title: string
  text: string
  image: string
  alt: string
}

export const USE_CASES: UseCase[] = [
  {
    id: 'learning',
    title: 'Online Learning',
    text: 'Notice confusion or disengagement that a student’s typed replies may hide, so educators can step in earlier.',
    image: '/images/usecase-learning.jpg',
    alt: 'Students studying with laptops in a library',
  },
  {
    id: 'mental',
    title: 'Mental Health Support',
    text: 'Help surface signs of distress across check-in messages and video sessions, supporting professionals, never replacing them.',
    image: '/images/usecase-mental.jpg',
    alt: 'Person meditating on a riverbank',
  },
  {
    id: 'customer',
    title: 'Customer Feedback',
    text: 'Read the emotion behind reviews, chats and calls to prioritise frustrated customers and improve service.',
    image: '/images/usecase-customer.jpg',
    alt: 'Customer service team working at computers',
  },
  {
    id: 'assistant',
    title: 'Smart Assistants',
    text: 'Let voice and chat assistants adapt their tone and responses to how the user seems to feel.',
    image: '/images/usecase-assistant.jpg',
    alt: 'Smart speaker with its light ring glowing blue',
  },
  {
    id: 'social',
    title: 'Social Media Analysis',
    text: 'Track emotional trends across posts and images at scale for research and public-wellbeing monitoring.',
    image: '/images/usecase-social.jpg',
    alt: 'Smartphone screen with social media app icons',
  },
  {
    id: 'research',
    title: 'Multimodal Research',
    text: 'Two evaluated single-modality models form a baseline for future work on true face-and-text fusion.',
    image: '/images/usecase-research.jpg',
    alt: 'Researcher analysing data on a computer',
  },
]

export const SDGS = [
  {
    number: 3,
    title: 'Good Health and Well-being',
    color: '#4C9F38',
    text: 'Emotion-aware tools can help recognise stress and low mood earlier and complement mental-health support services.',
  },
  {
    number: 4,
    title: 'Quality Education',
    color: '#C5192D',
    text: 'Recognising confusion or disengagement in online classes helps educators personalise support for every learner.',
  },
  {
    number: 9,
    title: 'Industry, Innovation and Infrastructure',
    color: '#FD6925',
    text: 'Reusable, openly evaluated emotion-recognition components contribute to innovative, human-centred digital services.',
  },
] as const

export const TEXT_EMOTIONS_DISPLAY = [
  'happiness', 'love', 'fun', 'enthusiasm', 'relief', 'surprise', 'neutral',
  'boredom', 'empty', 'worry', 'sadness', 'anger', 'hate',
]
