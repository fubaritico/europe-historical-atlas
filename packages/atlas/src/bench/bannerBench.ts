/**
 * The territory banners' bench (ATLAS-611), on the atlas's dev server at `/banners.html`, never built: the six
 * degrees side by side under the icons' lights, large from the front, and small, about the size they will have on the
 * map — every finial, each on a territory of its rank (`scene/banner/meshes/finials`).
 */

import '@fontsource/cinzel/600.css'
import '@fontsource/im-fell-english/400.css'

import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three'

import { bannerLines } from '@europe-historical-atlas/core/data/bannerName'

import { FINIALS } from '../scene/banner/meshes/finials'
import { NAME_BOARD_FONTS } from '../scene/banner/nameBoard'
import { createTerritoryBanner } from '../scene/banner/territoryBanner'
import { createIconLights } from '../scene/events/icons/light/lighting'

import type { FinialName } from '../scene/banner/meshes/finials'
import type { TerritoryBanner } from '../scene/banner/territoryBanner'
import type { BannerDegree } from '@europe-historical-atlas/core/data/bannerName'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')
if (canvas === null) throw new Error('[Atlas] banners bench: no #scene canvas')

/** A banner on the bench: its degree (its size), its finial, its name, its colour, its caption. */
interface Sample {
  readonly degree: BannerDegree
  readonly finial: FinialName
  readonly name: string
  readonly colour: string
  readonly label: string
}

/**
 * The screen pixels a world unit of the bench is drawn at: the banner's size is said in pixels, as on the map, so its
 * name is written at the size it shows (`nameBoard`) — about right for a bench filling a window.
 */
const BENCH_PIXELS_PER_UNIT = 300

/**
 * Every finial the map wears, by degree then rank (the dev, 2026-12-01: the size the degree's, the finial the rank's),
 * each on a territory of its rank — its name as a registry would write it.
 */
const FINIAL_SAMPLES: readonly Omit<Sample, 'label'>[] = [
  { degree: 6, finial: 'closedCrown', name: 'Holy Roman Empire', colour: '#c06c59' },
  { degree: 6, finial: 'crescentCrown', name: 'Abbasid Caliphate', colour: '#3f7a4a' },
  { degree: 5, finial: 'openCrown', name: 'Kingdom of France', colour: '#055dd9' },
  { degree: 5, finial: 'crescentCrown', name: 'Seljuk Sultanate', colour: '#8a6a3a' },
  { degree: 4, finial: 'crownRing', name: 'Duchy of Aquitaine', colour: '#0768f0' },
  { degree: 4, finial: 'crescent', name: 'Zaydi Imamate', colour: '#2f6f6a' },
  { degree: 4, finial: 'muralCrown', name: 'Republic of Venice', colour: '#a33a3a' },
  { degree: 4, finial: 'largeOrbCross', name: 'Archbishopric of Mainz', colour: '#b8554a' },
  { degree: 3, finial: 'smallCrownRing', name: 'County of Toulouse', colour: '#0768f0' },
  { degree: 3, finial: 'archedRing', name: 'Principality of Antioch', colour: '#7a3f8f' },
  { degree: 3, finial: 'greatHelm', name: 'Lordship of Montpellier', colour: '#b07a3a' },
  { degree: 3, finial: 'orbCrescent', name: 'Emirate of Saragossa', colour: '#4f8a3a' },
  { degree: 2, finial: 'ball', name: 'vicomté de Carcassonne', colour: '#59c066' },
  { degree: 1, finial: 'bead', name: 'Cumans', colour: '#c9a46a' },
]

/** The bench's banners: every finial. */
const SAMPLES: readonly Sample[] = FINIAL_SAMPLES.map((sample) => ({
  ...sample,
  label: `${String(sample.degree)} ${FINIALS[sample.finial].idea}`,
}))

/**
 * One sample's banner, standing at a place, at a height for the empire's degree.
 * @param sample - the degree, the name, the colour
 * @param at - where it stands, on the bench's floor
 * @param height - the empire's height in world units: the bench sets its size as the map does, by the zoom
 * @returns the banner
 */
function banner(sample: Sample, at: [number, number, number], height: number): TerritoryBanner {
  const made = createTerritoryBanner({
    makeCanvas: () => document.createElement('canvas'),
    pixelRatio: () => window.devicePixelRatio,
    screenHeight: height * BENCH_PIXELS_PER_UNIT,
  })
  made.setZoom(BENCH_PIXELS_PER_UNIT)
  made.show({
    degree: sample.degree,
    finial: sample.finial,
    colour: sample.colour,
    name: bannerLines(sample.name),
    ground: at,
  })
  return made
}

const renderer = new WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(window.devicePixelRatio)
const scene = new Scene()
scene.background = new Color('#efe6d2')
const camera = new PerspectiveCamera(30, 1, 0.1, 100)
camera.position.set(0, 1.6, 7.2)
camera.lookAt(0, 0.55, 0)
const lights = createIconLights()
lights.quaternion.copy(camera.quaternion)
scene.add(lights)

await Promise.all(NAME_BOARD_FONTS.map((font) => document.fonts.load(font)))

// Six banners a row, 1.25 apart; the rows one under the other. A single row has its small copies in front of it, about
// the size they have on the map.
const PER_ROW = 6
const rows = Math.ceil(SAMPLES.length / PER_ROW)
camera.position.set(0, 1.6 - rows * 0.9, 5.4 + rows * 1.8)
camera.lookAt(0, 0.55 - (rows - 1) * 1.05, 0)
lights.quaternion.copy(camera.quaternion)
const banners = SAMPLES.flatMap((sample, index) => {
  const row = Math.floor(index / PER_ROW)
  const inRow = Math.min(PER_ROW, SAMPLES.length - row * PER_ROW)
  const across = (index % PER_ROW) - (inRow - 1) / 2
  const large = banner(sample, [across * 1.25, -row * 2.1, 0], 1.5)
  scene.add(large.object)
  if (rows > 1) return [large]
  const small = banner(sample, [across * 0.45, -0.25, 1.6], 0.35)
  scene.add(small.object)
  return [large, small]
})

const caption = document.createElement('p')
caption.textContent = SAMPLES.map(({ label }) => label).join(' · ')
caption.style.cssText =
  'position:fixed;top:12px;left:0;right:0;margin:0;text-align:center;font:14px system-ui;color:#3b2a1e'
document.body.append(caption)

/**
 * Fit the drawing buffer and the camera to the window.
 * @returns nothing
 */
function resize(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', resize)
resize()

renderer.setAnimationLoop((time: number) => {
  // The banners face the camera as on the map; the small row stands closer, under a turning camera's eye.
  for (const made of banners) made.faceCamera(camera, time / 1000)
  renderer.render(scene, camera)
})
