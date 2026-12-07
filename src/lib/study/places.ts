/**
 * What is told of a place outside the Downtown Eastside: the argument its map makes, the points picked out
 * on it, each with a short account that comes up when it is chosen, and the archives that hold its record
 * (PlaceMap.svelte, PhotoStudy.svelte).
 *
 * Ioco is told as a town built by oil, and as a place where a company managed its labour: how the works
 * were reached, how the men lived, what they struck for, and what the company built in answer.
 *
 * Every statement is from the page named under it, read on 27 November 2026. The pages do not agree on the
 * strike's date, numbers and gains, nor on why the townsite was built; the accounts say so and do not
 * choose. Where a point stands on the map is given by `at`: `mapped` is a building or line OpenStreetMap
 * shows there today; `described` is a place put by a source's words, not surveyed.
 *
 * The archives listed were found in each holder's own catalogue on the same day. Their records were read;
 * the photographs, recordings and newspapers themselves were not, and none is in the project.
 *
 * Not used, because no page that could be read supports them: what the refinery made, or its Polarine,
 * Premier and Royalite brands; the date and first owner of the Ioco Grocery; and a foot trail from the
 * inlet to the refinery (the sources describe the tracks).
 */
export interface StoryPoint {
  id: string
  /** A few words for the marker and the list. */
  label: string
  /** One plain line saying what the point is about, for the list. */
  gist: string
  kicker: string
  title: string
  text: string[]
  lon: number
  lat: number
  at: 'mapped' | 'described'
  /** How the point was put where it is, and where the sources differ. */
  basis: string
  sources: { title: string; url: string }[]
}
/** Something held in an archive that bears on the place: what it is, who holds it, and the point it belongs with. */
export interface ArchiveItem {
  title: string
  date: string
  holder: string
  ref: string
  url: string
  /** The point it bears on most. */
  point: string
  kind: 'photograph' | 'recording' | 'newspaper' | 'document' | 'book'
  /** In a storyline drafted by a model: why it chose this record for the point. */
  why?: string
}
/**
 * A photograph of the place from an archive, shown under the point it bears on. The image is shown from the
 * archive's own site (its small reference copy) and is not copied into the project: the archive refuses
 * automated downloads, and linking was chosen over saving copies by hand. `strip` marks a panorama, many
 * times wider than it is tall, which shows here as a thin band; its record has it whole.
 */
export interface ArchivePhoto {
  point: string
  title: string
  date: string
  /** Who made it, where the record says. */
  by?: string
  ref: string
  /** The credit line, where it is not the City of Vancouver Archives with `ref`. */
  credit?: string
  /** What it shows that bears on the point, from the record's title and a look at its reference copy. */
  shows: string
  /** The image: an address on the archive's site, or with `local` a file under public/images/. */
  image: string
  local?: boolean
  /** The archive's record, where it is known. */
  url: string
  strip?: boolean
}
export interface PlaceStory {
  /** The place as a city and province, for the button that opens its account. */
  city: string
  /** The argument the place's map makes, shown before any point is chosen. */
  title: string
  text: string[]
  sources: { title: string; url: string }[]
  points: StoryPoint[]
  photos: ArchivePhoto[]
  archives: ArchiveItem[]
  /** What moves on the map, to show how the place was reached: a launch between two places on the water, and figures walking the railway toward a place. */
  moving?: { launch?: [[number, number], [number, number]]; walkTo?: [number, number] }
  /** The place at an earlier time, modelled from an archive: its models (given the map's cosine of latitude), where the source was made, and what it rests on. */
  period?: { models: (k: number) => object[]; at: [number, number]; label: string; note: string }
  /** A named garden or park on the open map to draw out strongly: the ground the story is about. */
  focus?: string
  /** Where the account comes from, where it is not the pages named under each point. */
  note?: string
}

import { camera1916, note1916, refinery1916 } from './ioco1916'

const MUSEUM = 'Port Moody Station Museum, Ioco: Life in a Company Town'
const REGISTER = 'Canadian Register of Historic Places'
const DISPATCH = { title: 'Tri-Cities Dispatch, "Ioco: a floating bomb and the strike that built a town", 19 March 2021', url: 'https://tricitiesdispatch.com/ioco-a-floating-bomb-and-the-strike-that-built-a-town' }
const LABOUR = { title: 'BC Labour Heritage Centre, "Refinery walkout in 1918 fueled by western labour militancy", 27 June 2024', url: 'https://www.labourheritagecentre.ca/collection/refinery-walkout-in-1918-fueled-by-western-labour-militancy/' }
const ch = (n: number) => ({ title: `${MUSEUM}, chapter ${n}`, url: `https://pomo.museum/ioco-chapter-${n}` })

const CVA = 'City of Vancouver Archives'
const cva = (slug: string) => `https://searcharchives.vancouver.ca/${slug}`
const cvaImage = (path: string) => `https://searcharchives.vancouver.ca/uploads/r/null/${path}_141.jpg`
const GLENBOW = 'Glenbow Library and Archives, University of Calgary, Imperial Oil Limited fonds'
const glenbow = (id: string) => `https://digitalcollections.ucalgary.ca/asset-management/${id}`

export const placeStories: Record<string, PlaceStory> = {
  ioco: {
    city: 'Ioco, BC',
    title: 'A town built by oil',
    text: [
      'Everything on this map follows from the refinery. Imperial Oil’s works come first, in 1915, on a shore with no road to it. The men who run them live where they can, in shacks between the water and the tracks.',
      'In 1918 they strike, and form a union. What the company builds next is a town of its own: houses it finances, a hall it pays for, committees it chairs. By 1921 the union is gone.',
      'The company called this "harmony and mutual profit". Labour called it a scheme to break the union. The six points tell it in order, from the wharf to the church.',
    ],
    sources: [LABOUR, DISPATCH, ch(2), ch(4)],
    // the launch comes in from the south-east, the way to Port Moody, to the wharf's outer end; the walkers come in along the spur
    period: { models: refinery1916, at: camera1916, label: 'Panorama taken here, about 1916', note: note1916 },
    moving: { launch: [[-122.8672, 49.2952], [-122.87655, 49.30018]], walkTo: [-122.8795, 49.3012] },
    points: [
      {
        id: 'wharf',
        label: 'The wharf',
        gist: 'The only easy way in: by the company’s boat.',
        kicker: '1915',
        title: 'A works with no road to it',
        text: [
          'The refinery begins operating in January 1915. There is no road, so many employees travel to and from Port Moody and Vancouver by boat.',
          'A former resident remembers the men coming down to the wharf and the launch every day to be brought across the inlet, and says that from 1917 until 1925 the way in and out was by boat. Whoever works here depends on the company’s site for the way home.',
        ],
        lon: -122.87663,
        lat: 49.30032,
        at: 'mapped',
        basis: 'The pier OpenStreetMap shows at the refinery today, drawn here as a timber wharf. That the wharf of these accounts stood in the same place is assumed, not checked. The same pages have $10,000 spent on the road’s bed in 1920, so the road came in stages; 1925 is one resident’s date. The last sentence is this map’s reading, not a source’s.',
        sources: [ch(1), ch(20)],
      },
      {
        id: 'tracks',
        label: 'Along the tracks',
        gist: 'The other way in: on foot, along the railway.',
        kicker: '1914 to 1917',
        title: 'The walk in',
        text: [
          'The other way in is the railway. The Ioco Times of April 1917 writes of a man carrying his supplies home "sack by sack on his back, oft times a considerable distance along the tracks."',
          'The City of Port Moody’s history pages say the Canadian Pacific built a branch line from Port Moody to Ioco in 1914, and that workers took the ferry or walked along it.',
        ],
        lon: -122.8701,
        lat: 49.3009,
        at: 'mapped',
        basis: 'A point on the rail spur as OpenStreetMap maps it today. No page read describes a foot trail from the inlet to the refinery walked daily: what they describe is the tracks. The Port Moody statement was read in summary, not word for word.',
        sources: [ch(2), { title: 'City of Port Moody, Al Sholund’s Historical Insights', url: 'https://www.portmoody.ca/arts-culture-and-heritage/heritage-and-history/al-sholund-s-historical-insights/' }],
      },
      {
        id: 'shacks',
        label: 'Shack town',
        gist: 'Where most workers lived, in shacks they built.',
        kicker: 'To 1919',
        title: 'Housing themselves',
        text: [
          'Workers come from across the country, and at first the company houses few of them: two bunkhouses, a dining hall that feeds 250 men at about 20 cents a meal, and seventeen cottages for engineers and supervisors, mostly from Sarnia, Ontario.',
          'The rest build for themselves. By 1919, three quarters of the workers live in makeshift dwellings between the shore and the railway tracks, with a one-room shack for a school and two general stores. "Anybody living in a shack," the Ioco Times writes in 1917, "is never finished work until he is in bed at night."',
        ],
        lon: -122.8748,
        lat: 49.3017,
        at: 'described',
        basis: 'Placed by the museum’s words, "between the shore and the railway tracks", on the strip that fits them east of the wharf. Where the shacks, the bunkhouses and the cottages each stood is not recorded on the pages read.',
        sources: [ch(2)],
      },
      {
        id: 'strike',
        label: 'The refinery',
        gist: 'The 1918 strike, and the first oil workers’ union in Canada.',
        kicker: 'February 1918',
        title: 'Twelve days out',
        text: [
          'In February 1918 the refinery’s men walk off the job. They belong to no union: "There was no talk about unions or anything else until after we had left the job," the striker Sam Turbitt recalled. They have had no raise through the war, and one account has them working 84 hours a week.',
          'Provincial constables are sent to Ioco at once, though the newspapers report no disorder. Organisers from the Vancouver Trades and Labour Council sign the strikers up as Local 4 of the International Association of Oil Field, Gas Well, and Refinery Workers of America, the first in Canada.',
          'The strike lasts twelve days and wins a raise. Local 4 goes on to join the One Big Union.',
        ],
        lon: camera1916[0],
        lat: camera1916[1],
        at: 'described',
        basis: 'Where the camera of a panorama of about 1916 is taken to have stood, on the ground OpenStreetMap maps as Imperial Oil’s. The stills, stacks, boiler house and tanks drawn solid round it are read from that panorama and set out by eye, not from a plan; today’s tanks, a terminal’s since refining stopped in the 1990s, are faint. The two accounts differ: the Labour Heritage Centre has 200 workers out from 18 February, wages doubled and the eight-hour day not won; the Dispatch has 170 workers out from 15 February, winning more money, the eight-hour day and a day off every week. Both give twelve days.',
        sources: [LABOUR, DISPATCH],
      },
      {
        id: 'houses',
        label: 'The company houses',
        gist: 'The company’s answer: a model town, and no union.',
        kicker: '1919 to 1924',
        title: 'A model town, drawn by lot',
        text: [
          'Less than a year after the strike, Imperial Oil announces a plan to "democratize its business": Joint Industrial Committees of elected workers and company men at every plant, chaired by the employer, who holds the deciding vote. With it come a pension the workers do not pay into, free life insurance, sick benefits, and a model town to replace the bunkhouses.',
          'Between 1920 and 1924 eighty-three houses are built or moved here. There are more employees than houses, so they are assigned by drawing lots and sold to the winners through deductions from their pay, the company keeping the first right to buy them back. A resident remembers First and Second streets as mostly management.',
          'The plan is "not patronizing philanthropy", the company says, but "harmony and mutual profit". Labour says it is a scheme to break the union. By 1921 Local 4 is gone. "Given it was so enticing," Turbitt said, "the union just fell apart." Ioco’s workers do not unionise again until 1946.',
        ],
        lon: -122.875,
        lat: 49.3046,
        at: 'mapped',
        basis: 'The middle of the houses OpenStreetMap maps inside the Ioco Townsite Heritage Conservation Area, drawn solid here. The sources differ on why the town was built: the Labour Heritage Centre and the Dispatch tie it to the strike; the museum gives the health and safety risks of the shacks; the heritage register says amenities were "paramount to attracting and retaining skilled workers". They differ on the count too: the register has forty houses contracted in 1921, the museum eighty-three by 1924. From the mid-1950s the company used its right to buy the houses back and dispose of them.',
        sources: [LABOUR, DISPATCH, ch(4), ch(16), { title: `${REGISTER}, Ioco Community Hall`, url: 'https://historicplaces.ca/en/rep-reg/place-lieu.aspx?id=18536' }],
      },
      {
        id: 'church',
        label: 'The church and the hall',
        gist: 'Community life, paid for by the company.',
        kicker: '1921 to 1926',
        title: 'What the company paid for',
        text: [
          'In 1921 the company provides the funds for a community hall and a commercial building with a groceteria. A lawn bowling green follows about 1926.',
          'The church is built in 1924 as St. Andrew’s Presbyterian, by volunteers under Charles Allan of Port Moody, with donations from the Imperial Oil Company and the church’s Missionary Society.',
          'Residents remember the hall as "the centre of activities in Ioco". It is also the company’s: the Dispatch’s sources describe programs meant to "increase the company’s influence over workers’ lives both inside and outside of the workplace".',
        ],
        lon: -122.87314,
        lat: 49.30241,
        at: 'mapped',
        basis: 'The building OpenStreetMap names Inlet United Church, the church’s name since a 2019 merger. The hall and the groceteria are not named on the open map and are not marked. If the photograph is of about 1922, the church has not yet been built.',
        sources: [ch(4), ch(6), ch(16), DISPATCH, { title: `${REGISTER}, Ioco United Church`, url: 'https://historicplaces.ca/en/rep-reg/place-lieu.aspx?id=10350' }],
      },
    ],
    // Photographs from the City of Vancouver Archives, all marked public domain in their records (read on
    // 27 November 2026). Which point each belongs with rests on its catalogue title and a look at its small
    // reference copy; only PAN N132 was looked at closely.
    photos: [
      { point: 'wharf', title: '[Waterfront and dock at Ioco]', date: 'about 1916', by: 'Canadian Photo Co.', ref: 'PAN N131', shows: 'The dock from the water, with the ship Caddo alongside and storage tanks behind.', image: cvaImage('a/c/acd1cb83a45f04c82a760444792d0feaf97626a2d9be58842ace353e3e6a2922/75dcc9fc-7f45-4b2b-90b2-fd06fbcfe064-A63517'), url: cva('waterfront-and-dock-at-ioco'), strip: true },
      { point: 'wharf', title: '[View of Ioco waterfront showing the townsite, refinery and dock]', date: '1923', ref: 'PAN N140B', shows: 'The whole waterfront seven years on: townsite, works and dock, the Caddo again at the wharf.', image: cvaImage('5/9/5943352afb5d87464eb0cb2201a6f33961198bc20c88c4d7d5d01752c21aa6be/04a8f0fd-9332-4b47-8538-a15b375610f6-A63525'), url: cva('view-of-ioco-waterfront-showing-townsite-refinery-and-dock'), strip: true },
      { point: 'tracks', title: 'View of Imperial Oil Refinery at Ioco from Port Moody', date: 'about 1930', ref: 'CVA 239-14', shows: 'The refinery across the inlet from the Port Moody side, a railway track in the foreground.', image: cvaImage('8/4/1/8419f40f33f0a1e98adc8c714948f768967e65b413de2cfde7202ca4a27330e7/8f016db4-372a-44ca-adf9-3c3b43cca560-CVA239-14'), url: cva('view-of-imperial-oil-refinery-at-ioco-from-port-moody') },
      { point: 'tracks', title: 'Board of Trade trip to Ioco Refinery [Group of men passing a gas pump & buildings next to railway tracks]', date: 'about 1927', by: 'Stuart Thomson', ref: 'CVA 99-1757.1', shows: 'Visitors walking beside the tracks at the works, under a railway crossing sign.', image: cvaImage('3/0/6/306b179cd379bfd744713d445cb34126aee406bf09fa6034dbc6817adedbb948/973c3b4a-6f0b-46d5-8717-e814bcf6194e-CVA99-1757'), url: cva('board-of-trade-trip-to-ioco-refinery-group-of-men-passing-a-gas-pump-buildings-next-to-railway-tracks') },
      { point: 'shacks', title: '[View of Ioco refinery, dock and townsite from the water]', date: '15 November 1916', by: 'Canadian Photo Co.', ref: 'PAN N135', shows: 'The shore in the shack-town years, before any company house: the wharf with its track, and what stood along the water.', image: cvaImage('8/d/8d29c22d8470c54f307734fdd4ab23dfeb13c01946c5e1c427c3fad1a6d8376e/df306c3d-2e5a-41c3-84e9-a927164c92f5-A63521'), url: cva('view-of-ioco-refinery-dock-and-townsite-from-water'), strip: true },
      { point: 'strike', title: '[Refinery at Ioco showing tanks and stills]', date: 'about 1916', by: 'W.J. Moore, Canadian Photo Co.', ref: 'PAN N132', shows: 'The works two years before the strike. The refinery on this map is modelled from this panorama.', image: cvaImage('0/5/05cd380008037687de3f856d7284ae18de1150f914e5f9e69e3b3e79109c5c1a/48dd1ff3-a9c7-4bba-b7e0-f713598ebe28-A63518'), url: cva('refinery-at-ioco-showing-tanks-and-stills'), strip: true },
      { point: 'houses', title: '[View of Ioco townsite]', date: '1923', by: 'W.J. Moore', ref: 'PAN N138', shows: 'The new townsite on its cleared slope: the streets laid out, the first houses along them.', image: cvaImage('a/4/a408aa4c84008336ab776e389f18f1f30d776fb5e3c309a875998572ff56f801/de6f863a-114f-4e1f-9819-103e29aa2a12-A63895'), url: cva('view-of-ioco-townsite'), strip: true },
      { point: 'houses', title: '[View of houses in Ioco townsite]', date: '1923', by: 'W.J. Moore', ref: 'PAN N139', shows: 'The company houses close to, among the stumps.', image: cvaImage('2/2/22a107894ce6d9aa51440556aacd15cb29d46c0e0637056a3e764ce9a1aa709a/5ead433b-f43a-41ad-88ce-9654f2497e24-A63523'), url: cva('view-of-houses-in-ioco-townsite'), strip: true },
      { point: 'church', title: '[Group portrait of employees at Imperial Oil Ltd. picnic]', date: '1924', by: 'W.J. Moore', ref: 'PAN N130', shows: 'The company picnic, the year the church was built: employees and their families in one long row.', image: cvaImage('e/4/e4ddfa9e080985499ea37204e275840c14bd4d11ff2f9b02d2b2eb4f499c82cd/621b6167-a5f9-4644-8749-98e642da03d5-A63516'), url: cva('group-portrait-of-employees-at-imperial-oil-ltd-picnic'), strip: true },
      { point: 'church', title: 'Ioco Baseball team', date: '11 October 1934', by: 'attributed to Stuart Thomson', ref: 'CVA 99-4670', shows: 'The team, named the Imperials for the company, with their trophy.', image: cvaImage('0/5/05a8beba6c09fa96efbc622a75224289817bd9623f4666bad6bf897efaa79368/f775288c-b634-4671-987e-de6814ae3ac2-A18763'), url: cva('ioco-baseball-team') },
    ],
    archives: [
      // the works and the wharf, in photographs
      { title: '[Ioco refinery under construction]', date: 'about 1916', holder: `${CVA}, Major Matthews collection`, ref: 'PAN N134', url: cva('ioco-refinery-under-construction'), point: 'wharf', kind: 'photograph' },
      { title: '[View of Ioco Refinery from the water]', date: 'about 1920', holder: `${CVA}, Major Matthews collection`, ref: 'Out P17', url: cva('view-of-ioco-refinery-from-water'), point: 'wharf', kind: 'photograph' },
      { title: 'Ships at the dock, Imperial Oil’s Ioco refinery, Burrard Inlet', date: '1929', holder: GLENBOW, ref: 'F2935-S0002-SS0015, CU1558494', url: glenbow('2R3BF1B80AWR'), point: 'wharf', kind: 'photograph' },
      { title: 'Tanker ship waiting to discharge at Imperial Oil’s Ioco refinery, Burrard Inlet', date: '1928', holder: GLENBOW, ref: 'F2935-S0002-SS0015', url: glenbow('2R3BF1B800UU'), point: 'wharf', kind: 'photograph' },
      { title: '[View of Ioco refinery showing storage tanks]', date: '1923', holder: `${CVA}, Major Matthews collection`, ref: 'PAN N140A', url: cva('view-of-ioco-refinery-showing-storage-tanks'), point: 'strike', kind: 'photograph' },
      { title: 'Barrels of asphalt waiting to be shipped at Imperial Oil’s Ioco refinery, Burrard Inlet', date: '1928', holder: GLENBOW, ref: 'F2935-S0002-SS0015, CU1558495', url: glenbow('2R3BF1B80UHO'), point: 'strike', kind: 'photograph' },
      { title: 'Imperial Oil Company refinery at Ioco', date: 'May 1946', holder: `${CVA}, Williams Bros. Photographers Collection`, ref: 'CVA 586-4315', url: cva('imperial-oil-company-refinery-at-ioco'), point: 'strike', kind: 'photograph' },
      // the strike and the union, in words
      { title: 'Sam Turbitt, striker, interviewed for the British Columbia Federation of Labour Oral History Project', date: 'about 1964', holder: 'University of British Columbia, Rare Books and Special Collections', ref: 'Reel 4, Side 1', url: 'https://www.labourheritagecentre.ca/?p=1064', point: 'strike', kind: 'recording' },
      { title: '"Entire Plant Closed at IOCO", Vancouver Daily World', date: '19 February 1918', holder: 'cited by the BC Labour Heritage Centre', ref: 'newspaper', url: LABOUR.url, point: 'strike', kind: 'newspaper' },
      { title: '"Imperial Oil Men on Strike at IOCO", British Columbia Federationist', date: '22 February 1918 (the Centre’s page prints 1938)', holder: 'cited by the BC Labour Heritage Centre', ref: 'newspaper', url: LABOUR.url, point: 'strike', kind: 'newspaper' },
      { title: '"Democratizes Its Business: Imperial Oil Company Brings Greater Betterment Scheme Into Effect on Behalf of Employees", Vancouver Daily World', date: '9 January 1919', holder: 'cited by the BC Labour Heritage Centre', ref: 'newspaper', url: LABOUR.url, point: 'houses', kind: 'newspaper' },
      { title: 'Graham D. Taylor, Imperial Standard: Imperial Oil, Exxon, and the Canadian Oil Industry from 1880', date: '2019', holder: 'University of Calgary Press', ref: 'book', url: LABOUR.url, point: 'houses', kind: 'book' },
      // the town the company showed to visitors
      { title: 'Board of Trade trip to Ioco Refinery (a set of views)', date: 'about 1927', holder: `${CVA}, Stuart Thomson fonds`, ref: 'CVA 99-1755 to 99-1757.3', url: cva('board-of-trade-trip-to-ioco-refinery'), point: 'church', kind: 'photograph' },
      { title: 'View of Ioco Refinery', date: 'about 1927', holder: `${CVA}, Stuart Thomson fonds`, ref: 'CVA 99-1758', url: cva('view-of-ioco-refinery'), point: 'houses', kind: 'photograph' },
      { title: 'Tour guide to Imperial Oil’s Ioco Refinery', date: '1953', holder: `${CVA}, pamphlet collection`, ref: 'PAM 1953-39', url: cva('tour-guide-to-imperial-oils-ioco-refinery'), point: 'church', kind: 'document' },
      { title: 'Ioco: Life in a Company Town (photographs, artifacts and oral histories of residents)', date: '1920s on', holder: 'Port Moody Station Museum', ref: 'online exhibit', url: 'https://www.communitystories.ca/projects/ioco-life-in-a-company-town', point: 'shacks', kind: 'recording' },
    ],
  },
  // The site of VanDusen Botanical Garden, told from a site history dossier: "Underneath VanDusen Botanical
  // Garden", by Bridgette Kelly and Tristan Jumeau. The account is the dossier's, shortened; its statements
  // were not checked again for this demonstration. The council minutes are given as the dossier's annotated
  // bibliography quotes them. The photographs are the dossier's, each captioned there only "Vancouver
  // Archives" and a year: their reference numbers and rights are not recorded, and still need tracing to
  // their archive records.
  vandusen: {
    city: 'Vancouver, BC',
    title: 'Underneath the garden',
    text: [
      'A botanical garden looks like nature kept. This one is the latest of five uses of the same ground.',
      'It was forest, and the forest was cut. The Canadian Pacific Railway, which owned the land, laid out Shaughnessy Heights beside it for the wealthy and gave them a golf course here. The City dug a reservoir in one corner. In the 1960s the railway gave up the course, and kept twelve acres of it to build on.',
      'The six points go down through those layers.',
    ],
    sources: [{ title: 'Bridgette Kelly and Tristan Jumeau, Underneath VanDusen Botanical Garden: site analysis, history dossier', url: '' }],
    focus: 'VanDusen Botanical Garden',
    note: 'The account is from a site history dossier by Bridgette Kelly and Tristan Jumeau, shortened; its statements were not checked again here. Council minutes are quoted as the dossier’s bibliography quotes them. The photographs are the dossier’s, captioned there only “Vancouver Archives” and a year; their reference numbers and rights are not yet recorded.',
    points: [
      {
        id: 'forest',
        label: 'The forest, and its clearing',
        gist: 'Old-growth forest, cut for timber and for the city.',
        kicker: 'Before 1911',
        title: 'Forest, then stumps',
        text: [
          'Before settlement this was old-growth forest: Douglas fir, western red cedar and hemlock, hundreds of years old, on the lands of the Musqueam, Squamish and Tsleil-Waututh Nations, for whom the forest held deep cultural and spiritual significance.',
          'It was cleared in stages, first for its timber, which the railway carried and itself consumed in ties, bridges and trestles, and then for the city that the railway was building. By 1911 contractors’ horse teams were grading the cut ground of Shaughnessy Heights.',
        ],
        lon: -123.134,
        lat: 49.2406,
        at: 'described',
        basis: 'Put among the garden’s own trees, at Forest Lake, to stand for the whole site: no one place for the forest or its felling is recorded. The trees there now were planted or grew after the clearing.',
        sources: [{ title: 'Kelly and Jumeau, history dossier: Old Growth Forest; Logging Industry', url: '' }],
      },
      {
        id: 'heights',
        label: 'Shaughnessy Heights',
        gist: 'The railway’s land, laid out for the wealthy.',
        kicker: '1910s',
        title: 'A railway company’s neighbourhood',
        text: [
          'The Canadian Pacific Railway was not only a railway. It was the largest landholder in Vancouver, and in the 1910s it developed Shaughnessy Heights as an exclusive neighbourhood: large houses on large lots, on curved streets, after the Garden City movement.',
          'It kept the neighbourhood exclusive by rule. Lots went only to those who would build well above the cost of an ordinary house, in approved styles, set back behind gardens. A plan of 1932 still prints the minimums on the map: "$6,000.00 minimum this area".',
        ],
        lon: -123.133,
        lat: 49.245,
        at: 'described',
        basis: 'Put in the subdivision south of King Edward Boulevard that the 1932 plan shows, north of the golf links. The heritage area drawn solid at the top of the map is First Shaughnessy, the oldest part, as OpenStreetMap maps it.',
        sources: [{ title: 'Kelly and Jumeau, history dossier: Shaughnessy Heights', url: '' }],
      },
      {
        id: 'links',
        label: 'The golf links',
        gist: 'A golf course for the neighbourhood, on this ground.',
        kicker: '1911 to the 1960s',
        title: 'Leisure, by membership',
        text: [
          'The railway set aside this ground for a golf course. The Shaughnessy Heights Golf and Country Club opened in 1911 and became the gathering place of the neighbourhood’s wealthy and influential.',
          'The course fixed the shape of what came after. The garden kept much of its layout: its rises, its open lawns and its mature trees.',
        ],
        lon: -123.13277,
        lat: 49.23874,
        at: 'mapped',
        basis: 'The garden’s Great Lawn, as OpenStreetMap names it: open ground of the kind the course left. Where the clubhouse and the greens stood is not traced.',
        sources: [{ title: 'Kelly and Jumeau, history dossier: Shaughnessy Heights', url: '' }],
      },
      {
        id: 'reservoir',
        label: 'The reservoir',
        gist: 'A city reservoir in the corner of the course.',
        kicker: '1927 to 1966',
        title: 'What was underneath',
        text: [
          'In one corner of the links the municipality of Point Grey had a reservoir; the plan of its site is dated 1927, and the 1932 plan of Shaughnessy Heights marks it "Point Grey Reservoir Site".',
          'By 1965 the City was deciding what to do with it: sell it to the railway "for incorporation into the complete subdivision of 61.77 acres", exchange it for land east of Oak Street, or keep it. In December 1966 a motion called it "in poor condition", to be "removed from service".',
        ],
        lon: -123.13584,
        lat: 49.23932,
        at: 'mapped',
        basis: 'The garden’s Stone Garden, as OpenStreetMap names it: the dossier puts the reservoir’s site there, and the "Point Grey Reservoir Site" of the 1932 plan, set against today’s streets, falls on it. The reservoir’s own outline is not drawn; the 1927 plan would give it.',
        sources: [
          { title: 'City of Vancouver, council minutes, 8 and 10 June 1965, pp. 510 to 512', url: 'https://searcharchives.vancouver.ca/council-meeting-minutes-june-8-1965' },
          { title: 'City of Vancouver, council minutes, 20 December 1966, p. 571', url: 'https://searcharchives.vancouver.ca/council-meeting-minutes-dec-20-1966' },
          { title: 'Corporation of Point Grey, plan of reservoir site, 1927', url: 'https://searcharchives.vancouver.ca/corporation-of-point-grey-plan-of-reservoir-site-2' },
        ],
      },
      {
        id: 'sale',
        label: 'The twelve acres',
        gist: 'The railway sells the course, and keeps a piece to build on.',
        kicker: '1966 to 1971',
        title: 'What the railway kept',
        text: [
          'In November 1966 council approved, in principle, the Botanical Gardens Association’s request that the old golf course, "including City-owned reservoir land", be acquired "for the purpose of development of botanical gardens for Vancouver".',
          'The land was sold to the City for $2 million, on terms: fifty-five acres for the garden, and twelve for housing. In January 1971 council approved the permit of the railway’s Marathon Realty for "a town house and garden apartment complex on a 12-acre site on the westerly portion of the former Shaughnessy Golf Course": 152 dwellings, today’s Shaughnessy Place.',
        ],
        lon: -123.138,
        lat: 49.2398,
        at: 'mapped',
        basis: 'The townhouses OpenStreetMap maps on the west side of the garden. The price and the split of acres are the dossier’s figures.',
        sources: [
          { title: 'City of Vancouver, council minutes, 29 November 1966, p. 450', url: 'https://searcharchives.vancouver.ca/council-meeting-minutes-nov-29-1966' },
          { title: 'City of Vancouver, council minutes, 6 January 1971, pp. 492 to 493', url: 'https://searcharchives.vancouver.ca/council-meeting-minutes-jan-6-1971' },
        ],
      },
      {
        id: 'garden',
        label: 'The garden',
        gist: 'The botanical garden opens on the old course.',
        kicker: '1975',
        title: 'A public garden',
        text: [
          'VanDusen Botanical Garden opened in 1975, the work of an association formed in 1966 to keep the land as public space and to show plants from around the world.',
          'It went on proposing itself. In 1979 it explored a domed desert garden, for which the City’s archives hold an artist’s renderings and plans. It was not built.',
        ],
        lon: -123.12885,
        lat: 49.23926,
        at: 'mapped',
        basis: 'The garden’s visitor centre at 37th Avenue and Oak Street, as OpenStreetMap maps it. That the dome was not built is this demonstration’s reading of the dossier, which speaks of a concept explored.',
        sources: [{ title: 'Kelly and Jumeau, history dossier: VanDusen Botanical Gardens', url: '' }],
      },
    ],
    photos: [
      { point: 'forest', title: 'A road through standing forest', date: '1895', ref: 'forest-1895', credit: 'Vancouver Archives, as the dossier captions it', shows: 'Carriages on a dirt road between walls of old-growth trees.', image: 'study/vandusen/forest-road-1895.jpg', local: true, url: '' },
      { point: 'forest', title: 'M.P. Cotton Co. Ltd., Shaughnessy Heights, Vancouver B.C.', date: '1911', ref: 'cotton-1911', credit: 'Vancouver Archives, as the dossier captions it', shows: 'Contractors’ men and horse teams on the cleared ground; the title is lettered on the print.', image: 'study/vandusen/mp-cotton-1911.jpg', local: true, url: '' },
      { point: 'forest', title: 'Cleared land, looking toward the mountains', date: '1911', ref: 'clearing-1911', credit: 'Vancouver Archives, as the dossier captions it', shows: 'Stumps, graded roads and the first houses in the distance.', image: 'study/vandusen/clearing-1911.jpg', local: true, url: '', strip: true },
      { point: 'heights', title: 'Shaughnessy Heights: plan showing subdivision south of King Edward Boulevard', date: '1932', ref: 'plan-1932', credit: 'Vancouver Archives, as the dossier captions it', shows: 'The railway’s plan, with building minimums printed on it, the "Golf Links" and the "Point Grey Reservoir Site".', image: 'study/vandusen/shaughnessy-plan-1932.jpg', local: true, url: '' },
      { point: 'links', title: 'Golfers on the course', date: '1923', ref: 'golfers-1923', credit: 'Vancouver Archives, as the dossier captions it', shows: 'A party putting, open country behind.', image: 'study/vandusen/golfers-1923.jpg', local: true, url: '' },
      { point: 'links', title: 'The clubhouse', date: '1960', ref: 'clubhouse-1960', credit: 'Vancouver Archives, as the dossier captions it', shows: 'The clubhouse in its last years, cars parked in front.', image: 'study/vandusen/clubhouse-1960.jpg', local: true, url: '' },
      { point: 'reservoir', title: 'Shaughnessy Heights plan (the reservoir site is at its foot)', date: '1932', ref: 'plan-1932-reservoir', credit: 'Vancouver Archives, as the dossier captions it', shows: 'The same plan: "Point Grey Reservoir Site" is lettered in the corner of the "Golf Links".', image: 'study/vandusen/shaughnessy-plan-1932.jpg', local: true, url: '' },
      { point: 'sale', title: 'Earthworks on the site', date: '1971', ref: 'truck-1971', credit: 'Vancouver Archives, as the dossier captions it', shows: 'A dump truck in the cut ground, buildings above.', image: 'study/vandusen/truck-1971.jpg', local: true, url: '' },
      { point: 'garden', title: 'The garden from the air', date: '1980', ref: 'aerial-1980', credit: 'Vancouver Archives, as the dossier captions it', shows: 'The lakes and paths five years after opening, the townhouses of the twelve acres at the left.', image: 'study/vandusen/garden-aerial-1980.jpg', local: true, url: '' },
      { point: 'garden', title: 'Artist’s rendering of a desert garden dome', date: '1979', ref: 'dome-1979', credit: 'Vancouver Archives, as the dossier captions it', shows: 'The proposed dome among the garden’s trees.', image: 'study/vandusen/desert-dome-1979.jpg', local: true, url: '' },
    ],
    archives: [
      { title: 'Vintage Air Photos, aerial looking east over the Shaughnessy Golf Course from above Granville Street, with the club house and what seems to be the covered reservoir', date: '1948', holder: 'Vintage Air Photos', ref: 'BO-48-3047', url: 'https://vintageairphotos.com/bo-48-3047/', point: 'reservoir', kind: 'photograph' },
      { title: 'Bruce Macdonald, Vancouver: A Visual History', date: '1992', holder: 'book', ref: 'book', url: 'https://go.exlibris.link/0GWWZ3tK', point: 'forest', kind: 'book' },
    ],
  },
}
