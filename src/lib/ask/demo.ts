/**
 * Asking the map without a model: a demonstration. Where no model can be reached (no API key while
 * developing, no hosted function for the published site), the box still answers its four example
 * questions, from replies written ahead of time in the shape the model returns (types.ts).
 *
 * The words below were written by hand from the cards they cite, not generated on the spot. Everything the
 * map then does with a reply (the filter applied to the hotel list, the count, the red buildings, the
 * links to cards, going to a hotel) is the real thing.
 */
import type { AskReply, HotelFilter } from './types'

const none: Omit<HotelFilter, 'label'> = { builtFrom: null, builtTo: null, owner: null, operator: null, tenure: null, heritage: null, minRooms: null, maxRooms: null, minIssues: null, closed: null, names: null }

export const demoReplies: { question: string; reply: AskReply }[] = [
  {
    question: 'Which hotels are privately owned and were built by 1914?',
    reply: {
      answer: 'The red buildings are those on the 2024 survey’s list that are privately owned and stood by 1914. A building’s year is its lot’s on the City’s property record, so a building with no year there is left out.',
      inRecord: true,
      stops: ['who-owns', 'same-buildings'],
      sources: ['sro-tenant-survey-2024', 'cov-property-tax'],
      hotel: null,
      filter: { ...none, label: 'Privately owned, built by 1914', owner: ['Private'], builtTo: 1914 },
    },
  },
  {
    question: 'What did Expo 86 do to the rooms?',
    reply: {
      answer:
        'Before the fair opened, long-term tenants were evicted so their rooms could be let to visitors: an estimated 700 to 1,000 residents were put out, mostly in February and March 1986. At the Patricia, some fifty or sixty residents were given a week to go. Almost all the hotels went back to housing within a year, but the people who had lived in them did not all come back.',
      inRecord: true,
      stops: ['evictions', 'expo'],
      sources: ['olds-expo', 'tce-expo-86'],
      hotel: null,
      filter: null,
    },
  },
  {
    question: 'Which buildings have ten or more open by-law issues?',
    reply: {
      answer: 'The red buildings had ten or more unresolved by-law issues on the City’s public record on the day it was read. It is a snapshot of one day: the record counts open issues without saying what they are or how serious.',
      inRecord: true,
      stops: ['state-of-repair'],
      sources: ['cov-rental-standards'],
      hotel: null,
      filter: { ...none, label: 'Ten or more open by-law issues', minIssues: 10 },
    },
  },
  {
    question: 'Take me to the Europe Hotel',
    reply: {
      answer: 'The Europe Hotel stands at 43 Powell Street, where the building comes to a point. It is one of the boom’s hotels that can be gone to, with its front drawn from a photograph.',
      inRecord: true,
      stops: ['hotels-up-close'],
      sources: [],
      hotel: 'EUROPE HOTEL',
      filter: null,
    },
  },
]

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()

/** The prewritten reply to one of the example questions, if that is what was asked. */
export const demoReply = (question: string): AskReply | null => demoReplies.find((d) => plain(d.question) === plain(question))?.reply ?? null
