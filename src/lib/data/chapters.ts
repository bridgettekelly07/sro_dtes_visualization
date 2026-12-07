import type {
  Agency,
  Chapter,
  ChapterEvent,
  FactionId,
  Jurisdiction,
  LayerId,
} from './types'
import type { SourceId } from './sources'
import { eventChoices } from './choices'

/**
 * Shorthand for an event that has not been checked yet.
 * `check` lists the sources to verify it against. Once confirmed, add a
 * locator to the citation and set `verified: true` on the event.
 * `effects` start empty: they are game tuning, added once the simulation exists.
 * Recommendations are merged in from choices.ts.
 * A verified event passes its own `citations`, with locators, and `verified: true` in `extra`.
 */
function draft(
  id: string,
  year: number,
  title: string,
  summary: string,
  jurisdiction: Jurisdiction,
  agency: Agency,
  check: SourceId[],
  extra: Partial<Pick<ChapterEvent, 'endYear' | 'effects' | 'choices' | 'historicalChoiceId' | 'historicalChoiceVerified' | 'citations' | 'verified'>> = {},
): ChapterEvent {
  return {
    id,
    year,
    title,
    summary,
    jurisdiction,
    agency,
    effects: [],
    citations: check.map((sourceId) => ({ sourceId })),
    verified: false,
    // Recommendations live in choices.ts, keyed by event id. Events the office
    // cannot act on get none, even if drafts for them are shelved there.
    ...(agency === 'none' ? {} : eventChoices[id]),
    ...extra,
  }
}

const layers = (...ids: LayerId[]) => ids
const factions = (...ids: FactionId[]) => ids

/** Office titles are placeholders until the city's planning history is checked. */
const office = (title: string) => ({ title, verified: false })

export const chapters: Chapter[] = [
  {
    id: 'mill-and-terminus',
    index: 1,
    title: 'Mill and terminus',
    period: { start: 1865, end: 1887 },
    summary:
      'A sawmill, a saloon and a railway terminus establish the original centre of Vancouver on the south shore of Burrard Inlet.',
    sroThread:
      'No purpose-built rooming hotels yet. The area fills with a transient male workforce that will need them.',
    office: null,
    factions: [],
    body: [
      { text: 'In 1865 Captain Edward Stamp forms a company to cut lumber on the south shore of Burrard Inlet, and by June 1867 his mill is cutting for export. Its hands walk about five hours to New Westminster for a drink. That September John "Gassy Jack" Deighton paddles over with a barrel of whisky and opens a saloon beside the mill. The settlement that grows around it takes his nickname: Gastown.' },
      { text: 'Vancouver is incorporated on 6 April 1886. Two months later, on 13 June, a clearing fire burns it to the ground. The city rebuilds, and on 23 May 1887 the first Canadian Pacific Railway train arrives, the company having extended its line west from Port Moody.' },
      { text: 'None of the rooming hotels exist yet. What exists is the reason for them: a town of mills, docks and rail, worked by men who come and go with the seasons.', needsSource: true },
    ],
    layers: layers('shoreline-historic', 'rail-and-streetcar'),
    events: [
      draft('hastings-mill', 1865, 'Hastings Mill founded', 'Captain Edward Stamp forms a company in 1865 to produce lumber on Burrard Inlet. Stamp\'s Mill, later Hastings Mill, begins cutting for export in June 1867. It is the first commercial operation around which the settlement grows.', 'market', 'none', [], {
        endYear: 1867,
        verified: true,
        citations: [
          { sourceId: 'wiki-hastings-mill', note: 'Explains the two dates in circulation: the company dates from 1865, the first cutting from 1867.' },
          { sourceId: 'mcdonald-making-vancouver', locator: 'p. 7', note: 'Cited by the Wikipedia article for these dates. Not yet read directly.' },
        ],
      }),
      draft('gastown', 1867, 'Gastown begins', 'John "Gassy Jack" Deighton opens a saloon beside the Burrard Inlet sawmill in September 1867, and a settlement grows around it.', 'market', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'dcb-deighton', note: 'For September 1867 and the Globe Saloon, the first on the inlet. The most reliable of the three.' },
          { sourceId: 'tce-gastown', locator: '"How Did Gastown Get Its Name?"' },
          { sourceId: 'tce-gassy-jack-lands', note: 'For the canoe, the family, and the saloon built in a day. Unsigned and unsourced; the particulars of the landing vary from one telling to another.' },
        ],
      }),
      draft('incorporation-fire', 1886, 'Incorporation and the Great Fire', 'Vancouver is incorporated on 6 April 1886. On 13 June a clearing fire burns the city to the ground.', 'municipal', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'tce-gastown' },
          { sourceId: 'wiki-great-fire', note: 'For where the fire began, the losses, and the rebuilding. Cites Smith, Vancouver is Ashes, and Matthews.' },
          { sourceId: 'hp-byrnes-block', note: 'For the Byrnes Block and its hotel for seasonal workers.' },
        ],
      }),
      draft('cpr-arrival', 1887, 'First train arrives', 'The first Canadian Pacific Railway train arrives in Vancouver on 23 May 1887, after the company extends its line west from Port Moody.', 'market', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'tce-vancouver', locator: '"Development: 19th Century"', note: 'The date comes from the photograph caption.' },
        ],
      }),
    ],
  },
  {
    id: 'hotel-boom',
    index: 2,
    title: 'The hotel boom',
    period: { start: 1890, end: 1914 },
    summary:
      'Hastings Street becomes the commercial heart of the city, and dozens of hotels go up to house loggers, miners and fishers between seasons.',
    sroThread:
      'Most of today\'s SRO buildings are constructed in this window, as short-stay lodging for working men.',
    // Setup chapter: the market builds the stock the player will inherit.
    office: null,
    factions: [],
    body: [
      { text: 'In 1903 the Carnegie Library opens at Main and Hastings as the city\'s main library, and Woodward\'s department store is established at Hastings and Abbott, where it becomes one of Vancouver\'s main retail destinations. In 1911 the BC Electric Railway builds its terminal at Carrall and Hastings and runs the country\'s most extensive interurban system from it. Hastings Street is the centre of the city.' },
      { text: 'Around these anchors, hotels go up block by block: small single rooms with shared bathrooms, built to lodge loggers, miners and fishers between seasons. Most of the buildings that are SROs today date from these years.', needsSource: true },
      { text: 'This is the stock the rest of the story draws down. The City\'s earliest count, for January 1970, finds 13,462 SRO rooms in the downtown core, 9,603 of them in the Downtown Eastside.' },
    ],
    layers: layers('rail-and-streetcar', 'sro-buildings'),
    events: [
      draft('hotel-construction', 1900, 'Hotel construction peaks', 'Single-room hotels are built block by block along Hastings, Carrall, Powell and Main.', 'market', 'none', ['hv-permits', 'goad-1912'], { endYear: 1914 }),
      draft('carnegie-library', 1903, 'Carnegie Library opens', 'The Carnegie building at Main and Hastings opens as the city\'s main library.', 'municipal', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'crhp-carnegie', note: 'The Carnegie Library at Main and Hastings, built 1901-03.' },
        ],
      }),
      draft('woodwards-opens', 1903, 'Woodward\'s opens on Hastings', 'Woodward\'s department store is established at Hastings and Abbott and becomes one of the city\'s main retail destinations, anchoring Hastings Street.', 'market', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'cov-woodwards-2003', locator: 'Background' },
          { sourceId: 'hv-woodwards-2005' },
        ],
      }),
      draft('interurban-terminal', 1911, 'Interurban terminal at Carrall and Hastings', 'The BC Electric Railway Company builds its terminal at 425 Carrall Street and runs Canada\'s most extensive interurban system from it.', 'market', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'historic-places-bcer', note: 'The register gives a construction date of 1911; this event was first drafted as 1912.' },
        ],
      }),
    ],
  },
  {
    id: 'neighbours-and-exclusion',
    index: 3,
    title: 'Neighbours and exclusion',
    period: { start: 1907, end: 1949 },
    summary:
      'Chinatown, Paueru Gai and Hogan\'s Alley grow on the same streets as the hotels, under racist law and violence, while the Depression fills the area with unemployed men.',
    sroThread:
      'Rooms shift from seasonal workers to the long-term unemployed and the aging. Short stays become permanent ones.',
    // Narrative only. Play starts in chapter 4, when the planning department exists.
    office: null,
    factions: [],
    body: [
      { text: 'The hotels stand among three neighbourhoods: Chinatown, Paueru Gai, the Japanese Canadian neighbourhood along Powell Street, and Hogan\'s Alley, the city\'s Black community. On 7 September 1907 a mob of white rioters attacks Chinatown, damaging nearly every building, then marches on Powell Street, where residents resist.' },
      { text: 'Law follows violence. The Chinese Immigration Act of 1 July 1923 bans virtually all Chinese immigration until its repeal in 1947. It separates families and leaves a "bachelor society" of men living alone.' },
      { text: 'The Depression fills the area with unemployed men. In April 1935 about 1,500 strike from the federal relief camps and gather in Vancouver. After two months of protest, more than 1,000 leave on 3 June atop freight cars, bound for Ottawa.' },
      { text: 'In 1938 unemployed protesters occupy public buildings in the city and are removed by force.', needsSource: true },
      { text: 'Beginning 24 February 1942, some 21,000 to 22,000 Japanese Canadians are removed from the West Coast without charge, and the federal government strips them of their property. Paueru Gai is emptied.' },
      { text: 'Across these decades the rooms change hands. Built for seasonal workers passing through, they fill with the long-term unemployed and the old. Short stays become permanent ones.', needsSource: true },
    ],
    layers: layers('sro-buildings', 'cultural-districts'),
    events: [
      draft('riot-1907', 1907, 'Anti-Asian riot', 'On 7 September 1907 a mob of white rioters attacks Chinatown, damaging nearly every building, then marches on Japantown, where residents resist.', 'civil', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'tce-1907-riot' },
          { sourceId: 'anderson-chinatown' },
        ],
      }),
      draft('exclusion-act', 1923, 'Chinese Immigration Act', 'The act of 1 July 1923 bans virtually all Chinese immigration until its repeal in 1947, separating families and leaving a "bachelor society" of men living alone.', 'federal', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'tce-chinese-immigration-act' },
        ],
      }),
      draft('on-to-ottawa', 1935, 'Relief camp strike and On-to-Ottawa Trek', 'About 1,500 men from federal relief camps strike in April 1935 and gather in Vancouver. After two months of protest, more than 1,000 leave on 3 June atop freight cars for Ottawa.', 'civil', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'tce-on-to-ottawa' },
        ],
      }),
      draft('post-office-sit-in', 1938, 'Post office sit-in', 'Unemployed protesters occupy public buildings and are violently removed.', 'civil', 'none', ['barnholden-riot']),
      draft('uprooting-1942', 1942, 'Japanese Canadians uprooted', 'Beginning 24 February 1942, some 21,000 to 22,000 Japanese Canadians are removed from the West Coast without charge, emptying Paueru Gai. The federal government strips them of their property.', 'federal', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'tce-internment', note: 'The source describes the coast-wide removal. The effect on Powell Street itself still needs a source.' },
          { sourceId: 'nikkei-museum' },
        ],
      }),
      // Draft, added 4 December 2026 to close the gap between 1942 and 1950; wording to be refined.
      draft('dispossession-1943', 1943, 'Japanese Canadians dispossessed', 'The Custodian of Enemy Property holds the homes, shops and boats of the Japanese Canadians removed from the coast. An order-in-council of 23 January 1943 permits their forced sale, and they are sold, usually for a fraction of their value. No one may return to the coast until 1 April 1949; only a small trickle does, and Powell Street is not resettled.', 'federal', 'none', [], {
        endYear: 1949,
        verified: true,
        citations: [
          { sourceId: 'tce-internment', locator: '"Dispossession and Detention"; "Dispersal and Deportation"', note: 'Read 4 December 2026: the order-in-council of 23 January 1943 permitting forced sales, the boats sold by the authorities, the proceeds used to pay for the confinement, and the return barred until 1 April 1949.' },
          { sourceId: 'roy-recreation-2008', locator: '"The Return to the Coast, 1945-1960s"', note: 'Read 4 December 2026: houses and shops sold usually for a fraction of their value, Powell Street largely empty through the war, a small trickle of returnees, and the movement back to Powell Street ending about 1954.' },
          { sourceId: 'loi-historical-overview', note: 'Read 4 December 2026: sold despite earlier government promises to the contrary. That the sales were made without the owners\' consent is how Landscapes of Injustice research describes them in search results; the page where it says so was not read.' },
        ],
      }),
    ],
  },
  {
    id: 'centre-moves-west',
    index: 4,
    title: 'The centre moves west',
    period: { start: 1945, end: 1972 },
    summary:
      'Transit, institutions and retail leave for the new downtown. The area is labelled "Skid Road" and targeted for clearance and a freeway.',
    sroThread:
      'Disinvestment sets in. Hotels stop being upgraded and their tenants are now permanent, older and poorer.',
    office: office('City Planning Department'),
    factions: factions('owners', 'council', 'province', 'merchants', 'health'),
    layers: layers('rail-and-streetcar', 'sro-buildings', 'urban-renewal'),
    events: [
      // Draft, added 4 December 2026 to close the gap between 1942 and 1950: a gradual shift, not an event, and not yet verified.
      draft('rooms-become-homes', 1945, 'The hotels become long-term homes', 'Through the 1940s the hotels built for men passing through become places to stay. The war brings shipyard and munitions workers to the city; after it, as the resource industries need fewer seasonal men, veterans and pensioners age in place in the rooms.', 'market', 'none', [], {
        endYear: 1955,
        citations: [
          { sourceId: 'masuda-abandoning-sro', locator: '"Bylaw Enforcement and the Cordon Sanitaire, 1914-1969"', note: 'Read 4 December 2026. Supports the aging in place of war veterans, pensioners and others left behind in the postwar economy, and that the district was no longer a haven for resource workers. It gives no dates within the postwar years.' },
          { sourceId: 'pollon-saving-skid-row', note: 'Read 4 December 2026. Supports who lived in the hotels by the 1940s, and the men too old to go back to work who moved in for good.' },
          { sourceId: 'tyee-paulsen-2007', note: 'Supports loggers, miners and seamen retiring into the hotels.' },
          { sourceId: 'roy-recreation-2008', note: 'Supports a great influx of munitions and shipyard workers to Vancouver during the war. Not confirmed: that those workers filled the hotels and rooming houses of this district (the same passage says Powell Street stayed largely empty), and that falling seasonal work in logging, fishing and mining is what kept the men in the rooms.' },
        ],
      }),
      draft('streetcars-end', 1955, 'Streetcar service ends', 'The last streetcar in regular service runs on 22 April 1955.', 'market', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'translink-buzzer-2017' },
        ],
      }),
      draft('library-moves', 1957, 'Main library leaves Main and Hastings', 'A new central library opens at 750 Burrard Street on 1 November 1957 and the Carnegie stops being the main library. The Vancouver Museum, on its top floor since 1905, moves to Kitsilano Point in 1968.', 'municipal', 'decide', [], {
        verified: true,
        historicalChoiceVerified: true,
        citations: [
          { sourceId: 'vpl-central-story' },
          { sourceId: 'crhp-carnegie', locator: 'Heritage value' },
        ],
      }),
      draft('interurban-closes', 1958, 'Interurban service ends', 'BC Electric interurban passenger service ends in 1958.', 'market', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'translink-buzzer-2017', note: 'The source confirms the end of the system. It does not say when service into the Carrall Street terminal stopped.' },
        ],
      }),
      draft('strathcona-clearance', 1958, 'Strathcona urban renewal', 'Blocks of housing are expropriated and demolished for public housing projects. By 1967, 15 Strathcona blocks have been cleared.', 'municipal', 'decide', [], {
        endYear: 1968,
        citations: [
          { sourceId: 'vhf-chan-house', note: 'Confirms the 15 blocks demolished for public housing by 1967.' },
          { sourceId: 'sra-strathcona-history', note: 'Gives 1958 for the East End being targeted for urban renewal, and Phase One from 1960. The 1968 end is not yet confirmed.' },
          { sourceId: 'anderson-chinatown' },
          { sourceId: 'hasson-ley' },
          { sourceId: 'opening-doors' },
        ],
      }),
      draft('freeway-fight', 1967, 'Freeway fight', 'Council approves an elevated freeway down Carrall Street through Chinatown on 18 October 1967 and, after protest from Chinatown and across the city, rescinds it on 10 January 1968. Later in 1968 Strathcona residents led by Mary Lee Chan form the Strathcona Property Owners and Tenants Association, win over the federal housing minister, who freezes urban renewal funds, and stop the clearance.', 'municipal', 'decide', [], {
        verified: true,
        citations: [
          { sourceId: 'mackie-viaduct-1972', note: 'The approval, the protests and the rescinding.' },
          { sourceId: 'knowbc-strathcona-protest', note: 'SPOTA formed in November 1968, and the freeze after it.' },
          { sourceId: 'vhf-chan-house' },
          { sourceId: 'tce-hogans-alley' },
          { sourceId: 'hasson-ley' },
        ],
      }),
      draft('viaducts', 1970, 'Viaducts built over Hogan\'s Alley', 'Houses and businesses on Union, Prior and Main, including most of Hogan\'s Alley, are demolished for the Georgia and Dunsmuir viaducts, the first stage of the freeway. Construction begins in 1970; the viaducts open on 28 June 1971 and 9 January 1972. Community opposition stops the remaining stages.', 'municipal', 'decide', [], {
        verified: true,
        citations: [
          { sourceId: 'mackie-viaduct-1972', note: 'The demolitions for the approaches, construction from 1970, and the two openings. When the demolition began is not given.' },
          { sourceId: 'tce-hogans-alley' },
          { sourceId: 'compton-canaan' },
        ],
      }),
    ],
  },
  {
    id: 'naming-the-dtes',
    index: 5,
    title: 'Naming the Downtown Eastside',
    period: { start: 1973, end: 1986 },
    summary:
      'Residents reject "Skid Road", name their neighbourhood and organize as tenants, then face mass eviction ahead of a world\'s fair.',
    sroThread:
      'Tenants press for safer hotels and win a community centre, but stricter by-law enforcement also closes rooms. Expo 86 brings mass evictions.',
    office: office('City Planning Department'),
    // Organized tenants hold seats from here on.
    factions: factions('tenants', 'owners', 'council', 'province', 'merchants', 'health'),
    layers: layers('sro-buildings', 'services', 'evictions-and-closures'),
    events: [
      draft('dera-founded', 1973, 'DERA founded', 'Bruce Eriksen and a handful of others form the Downtown Eastside Residents Association, with the support of the City\'s Social Planning Department. Its members must live in the neighbourhood, and its first act is to name the area, long known as Skid Road, the Downtown Eastside.', 'civil', 'respond', [], {
        verified: true,
        citations: [
          { sourceId: 'davis-1973', note: 'Jim Green\'s account, from The Greater Vancouver Book (1997), as quoted.' },
          { sourceId: 'hasson-ley' },
        ],
      }),
      draft('fire-bylaw-enforcement', 1974, 'Fire by-law enforcement closes hotels', 'After hotel fires in 1971 and 1972, Council makes the downtown hotels meet new fire requirements. The City begins upgrading hotels under the Fire By-law in mid-1974, starting with Downtown Eastside buildings of more than 20 rooms. Most comply, but by-law enforcement contributes to the closure, conversion or demolition of an estimated 2,300 rental units in the downtown peninsula and Strathcona by 1976.', 'municipal', 'decide', [], {
        endYear: 1976,
        verified: true,
        citations: [
          { sourceId: 'cov-survey-2007', locator: 'PDF p. 58, report p. 49 (Appendix E)', note: 'Read 6 December 2026. The mid-1974 start with buildings of more than 20 rooms, most brought into compliance, and the 2,300 units: a 1977 City Planning estimate of what by-law enforcement as a whole influenced in the downtown peninsula and Strathcona, 1974 to 1976.' },
          { sourceId: 'cov-survey-2007', locator: 'Table F1, report p. 51', note: 'SRO rooms in the Downtown Eastside, Chinatown, Gastown and Strathcona on 1 January: 8,491 in 1974, 7,503 in 1977, a net loss of 988.' },
          { sourceId: 'cov-sprinkler-1995', note: 'The hotel fires of 1971 and 1972 and the retroactive requirements, sprinklers the main one, that followed.' },
          { sourceId: 'davis-1973', note: 'The forty fire deaths of 1973, the worst year in the city\'s history, partly for want of sprinklers in hotels and rooming houses (fire department historian Alex Matches, as quoted).' },
          { sourceId: 'masuda-abandoning-sro', locator: '"Adding Carrots to Sticks, 1970-1978"', note: 'The residents\' association\'s pressure on the Lodging House By-law, and its criticism of weak fines.' },
        ],
      }),
      draft('carnegie-centre', 1980, 'Carnegie Community Centre opens', 'Empty since the museum closed in 1968, saved from demolition by heritage status in 1972 and unsold in 1974, the building is proposed by the residents\' association as a community centre with a library. Council approves in 1978, with $1.2 million, and the centre opens on 20 January 1980.', 'municipal', 'decide', [], {
        verified: true,
        historicalChoiceVerified: true,
        citations: [
          { sourceId: 'cov-carnegie-booklet-2020', locator: 'pp. 6-9', note: 'Read 6 December 2026. The 1968 closing, the years empty, the association\'s proposal, the 1978 approval and the reopening on 20 January 1980.' },
          { sourceId: 'crhp-carnegie', note: 'The rehabilitation as the Carnegie Centre, 1978-80.' },
        ],
      }),
      draft('skytrain-opens', 1985, 'SkyTrain opens', 'Built for Expo 86, the SkyTrain opens on 11 December 1985 from Waterfront to New Westminster, about 22 km with 15 stations; paid service begins on 3 January 1986. Its Main Street station stands under a kilometre south of the hotels. The new Cambie Bridge opens three days before it.', 'provincial', 'none', [], {
        verified: true,
        citations: [
          { sourceId: 'translink-skytrain-30-2015', note: 'Read 6 December 2026. The opening date, the free rides and paid service from 3 January 1986, the length and stations, and the line as a legacy of Expo 86.' },
          { sourceId: 'cva-pam-1985-72', note: 'The Cambie Bridge\'s official opening on 8 December 1985.' },
        ],
      }),
      draft('expo-evictions', 1986, 'Expo 86 evictions', 'Long-term hotel tenants are evicted so rooms can be rented to tourists. An estimated 700 to 1,000 residents are displaced, mainly in February and March 1986. Almost all the hotels return to residential use within a year. Foreseeing losses, the City had set up an Expo Housing program in 1984, which provided at least eight non-market projects with over 700 units.', 'provincial', 'respond', [], {
        verified: true,
        citations: [
          { sourceId: 'cov-survey-2007', locator: 'PDF p. 59 (Appendix E)', note: 'Read 6 December 2026. The City report gives the estimate by citing Olds (1989); it says the number of rooms converted could not be established, that the impact on residents may have been severe, and describes the Expo Housing program of 1984.' },
          { sourceId: 'olds-1989', note: 'The estimate\'s origin, as the City report cites it; unread here.' },
          { sourceId: 'olds-expo' },
        ],
      }),
    ],
  },
  {
    id: 'compounding-crises',
    index: 6,
    title: 'Compounding crises',
    period: { start: 1987, end: 2003 },
    summary:
      'Psychiatric deinstitutionalization, a changing drug supply, an HIV epidemic, retail collapse and the disappearance of women converge on a few blocks.',
    sroThread:
      'The hotels absorb people whom the health and housing systems have dropped, without the staffing or repair to support them.',
    office: office('City Planning Department'),
    factions: factions('tenants', 'owners', 'council', 'province', 'merchants', 'health'),
    layers: layers('sro-buildings', 'services', 'evictions-and-closures'),
    events: [
      draft('memorial-march', 1992, 'First Women\'s Memorial March', 'After the murder of Cheryl Ann Joe, 26, of the shíshálh Nation, on 20 January 1992, her mother Linda and several dozen others gather on 14 February where she was found. The memorial becomes an annual march honouring missing and murdered Indigenous women and girls, walked by up to 7,000 people.', 'civil', 'respond', [], {
        verified: true,
        citations: [
          { sourceId: 'tce-memorial-march', note: 'Read 6 December 2026.' },
          { sourceId: 'wmm-notice-2023', note: 'The places the march keeps in recent years.' },
          { sourceId: 'red-women-rising' },
          { sourceId: 'forsaken' },
        ],
      }),
      draft('woodwards-closes', 1993, 'Woodward\'s closes', 'Woodward\'s closes its Hastings Street store. The property is sold to a private developer in 1995, bought by the Province in 2001 and by the City in 2003.', 'market', 'respond', [], {
        verified: true,
        historicalChoiceVerified: true,
        citations: [
          { sourceId: 'cov-woodwards-2003', locator: 'Background' },
          { sourceId: 'hv-woodwards-2005' },
        ],
      }),
      draft('health-emergency-1997', 1997, 'Public health emergency declared', 'After Downtown Eastside residents press it through the summer, the Vancouver/Richmond Health Board declares a public health emergency on 25 September 1997 over the surge in HIV infection in the neighbourhood.', 'provincial', 'respond', [], {
        verified: true,
        citations: [
          { sourceId: 'straight-emergency-1997', note: 'Read 6 December 2026. The date of the declaration, and Bud Osborn and Ann Livingston pressing the board.' },
          { sourceId: 'tyee-insite-2006', note: 'Read 6 December 2026. Names the board and ties the declaration to the 19 per cent incidence of 1996-1997; gives no date.' },
          { sourceId: 'thousand-dreams' },
        ],
      }),
      draft('vandu', 1998, 'VANDU founded', 'Drug users organize their own advocacy network.', 'civil', 'respond', [], {
        citations: [
          { sourceId: 'thousand-dreams', note: 'Online sources disagree on the founding year: some give 1997, others 1998.' },
        ],
      }),
      draft('woodsquat', 2002, 'Woodward\'s squat', 'On 14 September 2002 the Anti-Poverty Committee and neighbourhood residents occupy the empty Woodward\'s building, demanding that all of it become social housing. Six days in, police arrest 54 squatters; a tent city on the sidewalk outside lasts until 12 December, when its residents accept hotel rooms.', 'civil', 'respond', ['blomley-unsettling', 'cbc-woodsquat-2022', 'cag-woodsquat', 'cov-woodwards-2003']),
      draft('insite', 2003, 'Insite opens', 'Insite, the first legal supervised drug injection site in North America, opens in September 2003.', 'provincial', 'respond', [], {
        verified: true,
        citations: [
          { sourceId: 'phs-insite' },
          { sourceId: 'thousand-dreams' },
        ],
      }),
      draft('sra-bylaw', 2003, 'Single Room Accommodation By-law', 'In October 2003 the City enacts the Single Room Accommodation By-law, listing every rooming house and residential hotel in the Downtown Core, and non-market rooms under 320 square feet. Converting or demolishing a listed room now needs a permit from council.', 'municipal', 'decide', [], {
        verified: true,
        historicalChoiceVerified: true,
        citations: [{ sourceId: 'cov-survey-2007', locator: 'PDF pp. 2, 15' }, { sourceId: 'cov-report-2020', locator: 'PDF p. 3' }, { sourceId: 'cov-sra-bylaw' }],
      }),
    ],
  },
  {
    id: 'speculation-and-loss',
    index: 7,
    title: 'Speculation and loss',
    period: { start: 2003, end: null },
    summary:
      'Public purchases and private speculation pull the hotel stock in opposite directions while a toxic drug supply drives a second emergency. It ends with the rooms that remain today.',
    sroThread:
      'Rooms are lost to rent increases, conversion, closure orders and fire faster than replacement housing is built.',
    office: office('Planning, Urban Design and Sustainability'),
    factions: factions('tenants', 'owners', 'council', 'province', 'merchants', 'health'),
    layers: layers('sro-buildings', 'ownership', 'evictions-and-closures'),
    events: [
      draft('province-buys-hotels', 2007, 'Province buys SRO hotels', 'In April 2007 the Province buys ten buildings in the Downtown Core, nine SRO hotels and one rental apartment building, 595 units in all. By its later count it bought 13 buildings that year, which hold about 855 units of supportive housing once renovated.', 'provincial', 'respond', [], {
        verified: true,
        citations: [
          { sourceId: 'cov-survey-2007', locator: 'PDF pp. 4, 27, 29' },
          { sourceId: 'sullivan-bulletin-2007' },
          { sourceId: 'bc-gov-sro-renewal-2017' },
        ],
      }),
      draft('olympics-woodwards', 2010, 'The Woodward\'s redevelopment opens', 'The Woodward\'s redevelopment opens in 2010, with 536 market condominiums and 200 below-market homes, 125 of them single rooms at the welfare shelter rate, and Simon Fraser University\'s School for the Contemporary Arts.', 'municipal', 'decide', [], {
        verified: true,
        citations: [{ sourceId: 'tyee-woodwards-2015' }, { sourceId: 'sfu-woodwards-history' }],
      }),
      draft('dtes-plan', 2014, 'Downtown Eastside Plan adopted', 'Council adopts the Downtown Eastside Plan on 15 March 2014. It calls for replacing 4,500 SRO rooms with self-contained homes over 30 years.', 'municipal', 'decide', [], {
        verified: true,
        citations: [{ sourceId: 'cov-report-2016', locator: 'PDF pp. 2, 20' }, { sourceId: 'mainlander-dtes-plan-2014' }, { sourceId: 'cov-dtes-plan' }],
      }),
      draft('overdose-emergency', 2016, 'Overdose public health emergency', 'In April 2016 the provincial health officer and the health minister declare a public health emergency in response to the opioid overdose crisis.', 'provincial', 'respond', [], {
        verified: true,
        citations: [
          { sourceId: 'bc-gov-overdose-2016' },
          { sourceId: 'bccs-drug-deaths-2018', locator: 'PDF pp. 10, 18' },
          { sourceId: 'bc-coroners' },
        ],
      }),
      draft('balmoral-regent', 2017, 'Balmoral and Regent hotels closed', 'The City orders the Balmoral and Regent hotels closed as unsafe, displacing more than 300 tenants, and expropriates both buildings in 2020.', 'municipal', 'decide', [], {
        endYear: 2018,
        verified: true,
        historicalChoiceVerified: true,
        citations: [
          { sourceId: 'cov-report-2020', locator: 'PDF pp. 8, 12', note: 'The report is inconsistent on the years: p. 12 says the closures were in 2017 and 2018, p. 8 says 2018 and 2019.' },
          { sourceId: 'cov-report-2023', locator: 'PDF pp. 5-6' },
        ],
      }),
      draft('winters-fire', 2022, 'Winters Hotel fire', 'A fire destroys an SRO in Gastown and kills residents.', 'market', 'respond', ['ccap-hotel-reports']),
      draft('hastings-decampment', 2023, 'Hastings Street decampment', 'On 5 April 2023 City crews, with police, begin removing about 80 tents and structures along East Hastings Street, between Columbia and Main.', 'municipal', 'decide', [], {
        verified: true,
        citations: [{ sourceId: 'global-decampment-2023' }],
      }),
    ],
  },
]

/** Every event in order, tagged with its chapter. Useful for a timeline or audit view. */
export const allEvents = chapters.flatMap((chapter) =>
  chapter.events.map((event) => ({ ...event, chapterId: chapter.id })),
)

/** Events still waiting on a source check. */
export const unverifiedEvents = allEvents.filter((event) => !event.verified)

/** Events the office can act on but that have no recommendations written yet. */
export const eventsNeedingChoices = allEvents.filter(
  (event) => event.agency !== 'none' && !event.choices?.length,
)

/** Ids in choices.ts that match no event. Should always be empty. */
export const orphanChoiceIds = Object.keys(eventChoices).filter(
  (id) => !allEvents.some((event) => event.id === id),
)
