/**
 * The Ioco refinery of about 1916, modelled from one photograph: W.J. Moore's Cirkut panorama for the
 * Canadian Photo Co., "[Refinery at Ioco showing tanks and stills]", City of Vancouver Archives,
 * AM54-S4-3-: PAN N132 (public domain), looked at on 27 November 2026.
 *
 * What the panorama gives is what stood there and in what order round the camera: a block-built pump house;
 * a tower on a timber trestle; a long brick battery of stills under a row of six thin stacks, still in
 * scaffolding; a field of low white tanks; a boiler house with tall chimneys; a long shed with a raised
 * roof; a brick building with a stack; a tall board-and-batten building with lean-tos; a domed brick tower
 * and a steel one beside it; large riveted tanks with stairs; pipes carried overhead on posts; and, down at
 * the water, a ship at the dock.
 *
 * What it does not give is a plan. Everything below is placed by eye:
 *   - where the camera stood: on high ground in the tank farm, put here where a line to today's wharf runs
 *     the way the dock lies in the picture, about 500 m off;
 *   - each thing's direction: from how far along the picture it is, taking the picture to sweep about 300
 *     degrees clockwise and the dock to lie to the south-east. The lens is not recorded, so a direction
 *     could be 20 degrees out or more;
 *   - each thing's distance and size: judged from how large it looks beside the people and the tanks.
 * It is a reading of a photograph set out on the ground, not a survey, and should be replaced by a plan of
 * the works if one is found.
 */
import { block, drum, offset, rack, type Model } from './detail'

/** Where the camera is taken to have stood. */
export const camera1916: [number, number] = [-122.88225, 49.3036]

/** The direction of something a share `f` of the way along the panorama, left to right. */
const way = (f: number) => (125 + (f - 0.692) * 300 + 360) % 360

export function refinery1916(k: number): Model[] {
  const at = (f: number, d: number) => offset(camera1916, way(f), d, k)
  const out: Model[] = []
  const stack = (f: number, d: number, h: number, r = 0.6) => out.push(drum(...at(f, d), r, h, { courses: false }))
  const whiteTank = (f: number, d: number, r: number, h: number) => out.push(drum(...at(f, d), r, h, { courses: true, stair: r > 5 }))

  // the pump house: two storeys of block, flat-roofed, at the left of the picture
  out.push(block(at(0.045, 48), 9, 9, 7.5, way(0.045) + 90, k, 'flat'))
  // behind it, a tall vessel on a timber trestle
  out.push(drum(...at(0.066, 72), 1.6, 17, { courses: true }))
  // the battery of stills: a long brick range, with six thin stacks along it
  out.push(block(at(0.095, 88), 46, 8, 6.5, way(0.095) + 90, k, 'flat'))
  for (let i = 0; i < 6; i++) stack(0.072 + i * 0.006, 84 + i * 1.5, 15)
  // a small tower of two storeys beside the range
  out.push(block(at(0.155, 62), 5, 5, 8, way(0.155) + 90, k, 'flat'))
  // the field of low white tanks, running away to the north
  whiteTank(0.2, 70, 9, 5)
  whiteTank(0.225, 105, 9, 5)
  whiteTank(0.245, 140, 8, 5)
  whiteTank(0.265, 175, 8, 5)
  whiteTank(0.285, 60, 10, 5.5)
  whiteTank(0.32, 85, 10, 5.5)
  whiteTank(0.35, 45, 11, 5.5)
  // the boiler house, with its tall chimneys
  out.push(block(at(0.3, 225), 20, 12, 8, way(0.3) + 90, k, 'gable'))
  stack(0.236, 205, 26, 1.1)
  stack(0.29, 222, 26, 1.1)
  stack(0.305, 228, 26, 1.1)
  // the long shed with a raised roof along its ridge
  out.push(block(at(0.395, 235), 72, 16, 9, way(0.395) + 90, k, 'gable'))
  // three small upright tanks to its right
  for (let i = 0; i < 3; i++) whiteTank(0.428 + i * 0.008, 150, 2.6, 7)
  // a brick building with one stack
  out.push(block(at(0.46, 112), 14, 10, 6.5, way(0.46) + 90, k, 'flat'))
  stack(0.452, 118, 13)
  // the tall board-and-batten building, gabled, with a lean-to in front of it
  out.push(block(at(0.57, 48), 11, 8, 10.5, way(0.57), k, 'gable'))
  out.push(block(at(0.585, 34), 6, 5, 4.5, way(0.57), k, 'gable'))
  // toward the water: a small shed, a row of low tanks, the domed brick tower and the steel one beside it
  out.push(block(at(0.61, 82), 8, 5, 4.5, way(0.61) + 90, k, 'gable'))
  whiteTank(0.6, 125, 8, 6)
  whiteTank(0.62, 150, 8, 6)
  whiteTank(0.64, 135, 7, 6)
  whiteTank(0.66, 165, 8, 6)
  out.push(drum(...at(0.655, 62), 3.4, 13, { courses: true, dome: true }))
  out.push(drum(...at(0.7, 42), 2.8, 12.5, { courses: true, stair: true }))
  // the large riveted tanks, with their stairs, round to the right of the picture
  whiteTank(0.72, 20, 14, 9)
  whiteTank(0.745, 72, 13, 10)
  whiteTank(0.79, 95, 13, 10)
  whiteTank(0.83, 46, 8, 12)
  whiteTank(0.88, 32, 14, 10)
  whiteTank(0.94, 55, 7, 11)
  whiteTank(0.985, 38, 14, 10)
  // pipes carried overhead on posts, across the foreground
  out.push(rack(at(0.0, 16), at(0.13, 58), k))
  out.push(rack(at(0.36, 26), at(0.47, 64), k))
  out.push(rack(at(0.5, 30), at(0.53, 95), k))
  return out
}

export const note1916 =
  'The refinery drawn solid is read from one photograph: W.J. Moore’s panorama of about 1916 (City of Vancouver Archives, PAN N132). It shows what stood there and in what order round the camera; it is not a plan. Where the camera stood, each thing’s direction (the picture is taken to sweep about 300 degrees, the dock to the south-east; a direction could be 20 degrees out or more), and each distance and size are judged by eye. Today’s tanks and sheds on the same ground are drawn faint.'
