/**
 * The 3D icons on the map, drawn as instances (ATLAS-289): each kind's model is built once (`meshes/iconModel`), and
 * each of its pieces is one `InstancedMesh` holding every icon of that kind. An icon is then nothing but a pose — where
 * it stands, how it is turned, how tall — so a hundred battles cost the three draws of the swords' three colours, not
 * eight hundred.
 */

import { Group, InstancedMesh, Matrix4, Vector3 } from 'three'

import { applyDepthBias } from '../../depthBias'
import { EVENT_RENDER_ORDER } from '../markers'

import { buildIconModel } from './meshes/iconModel'
import { slotsByKey } from './slots'

import type { IconModel } from './meshes/iconModel'
import type { Reach } from './meshes/parts'
import type { EventIconKind } from '@europe-historical-atlas/core/data/eventIcons/kinds'
import type { EventIconPalette } from '@europe-historical-atlas/core/data/eventIcons/palette'
import type { BufferAttribute, InterleavedBufferAttribute, Quaternion } from 'three'

/** Every icon of the map as instances, and what is set on them. */
export interface IconInstances {
  /** The instanced meshes, one per piece of each kind present. */
  readonly object: Group
  /**
   * Pose every icon and hand the poses to the GPU, in one step — so no writer of a pose can forget to send it. A
   * model that moves (a trebuchet's arm) is posed as it stands at that moment.
   * @param poses - each icon's pose, in the order the kinds were given
   * @param seconds - the time since the map started, for the models that move
   * @returns nothing
   * @throws when the poses are not one per icon — the caller's lists have fallen out of step, a defect
   */
  poseAll(poses: readonly IconPose[], seconds: number): void
  /**
   * Visit one icon's pieces as they are posed: each piece's triangles and where its last pose put them in the world —
   * what its shadow is drawn from (`shadows/iconShadows`).
   * @param index - the icon, in the order the kinds were given
   * @param visit - called once per piece, with its positions (three per triangle) and its matrix; the matrix is reused
   * @returns nothing
   */
  forEachPiece(
    index: number,
    visit: (positions: BufferAttribute | InterleavedBufferAttribute, matrix: Matrix4) => void
  ): void
  /**
   * How far one icon's model reaches, in icon heights — its real height and width, which what stands about it reads.
   * @param index - the icon, in the order the kinds were given
   * @returns its model's reach
   * @throws when no icon holds that rank — a defect of the caller
   */
  reachOf(index: number): Reach
  /**
   * Whether one icon's model moves by itself — a trebuchet's arm — whatever its pose does.
   * @param index - the icon, in the order the kinds were given
   * @returns `true` when a piece of its model follows a motion
   * @throws when no icon holds that rank — a defect of the caller
   */
  movesAlone(index: number): boolean
  /**
   * Fade every icon, for the cross-fade with the flat drawings.
   * @param opacity - 0 gone, 1 solid
   * @returns nothing
   */
  setOpacity(opacity: number): void
  /** Free the models and the instance buffers. */
  dispose(): void
}

/** Where one icon's base stands, and how it is turned. */
export interface IconPose {
  /** Where its base stands, in the world. */
  readonly position: Vector3
  /** How it is turned. */
  readonly quaternion: Quaternion
}

/** One instanced piece, and the motion it follows — `null` for a piece that stands still. */
interface PieceInstances {
  /** The instanced mesh. */
  mesh: InstancedMesh
  /** The motion's name, for a piece that moves. */
  motion: string | null
}

/** One kind's share: its model, its instanced pieces, and where each of its icons' shadow lies. */
interface KindInstances {
  /** The model its pieces draw. */
  model: IconModel
  /** One instanced mesh per piece of the model. */
  meshes: PieceInstances[]
}

/** How a kind's model is built — `buildIconModel` on the map, a stand-in in a test. */
export type BuildIconModel = (kind: EventIconKind, palette?: EventIconPalette) => IconModel

/**
 * Per kind present: its model, built once, and an instanced mesh per piece sized to the kind's icons — all in one group.
 * @param counts - how many icons each kind holds
 * @param depthPull - how far the pieces are pulled toward the camera, in world units (`ICON_DEPTH_PULL`)
 * @param build - how a kind's model is built
 * @returns the group, and each kind's share
 */
function kindInstances(
  counts: ReadonlyMap<EventIconKind, number>,
  depthPull: number,
  build: BuildIconModel
): {
  object: Group
  byKind: Map<EventIconKind, KindInstances>
} {
  const object = new Group()
  // After the borders: three sorts the transparent pass by the nearest group's order, so it is set on the group —
  // left at 0, it would draw every icon under the borders (`EVENT_RENDER_ORDER`, `WebGLRenderer.js` projectObject).
  object.renderOrder = EVENT_RENDER_ORDER
  const byKind = new Map<EventIconKind, KindInstances>()
  for (const [kind, count] of counts) {
    const model = build(kind)
    const meshes = model.pieces.map((piece) => {
      // Pulled toward the camera, so the relief does not cut the icon as it turns.
      applyDepthBias(piece.material, 'built-in', depthPull)
      const mesh = new InstancedMesh(piece.geometry, piece.material, count)
      mesh.name = `${kind} ${piece.colour}${piece.motion === null ? '' : ` ${piece.motion}`}`
      // Every instance turns every frame, so a bounding sphere would be stale by the next one and could cull an
      // icon still on screen; the few draws this costs are not worth culling.
      mesh.frustumCulled = false
      object.add(mesh)
      return { mesh, motion: piece.motion }
    })
    byKind.set(kind, { model, meshes })
  }
  return { object, byKind }
}

/**
 * Write one icon's pose into each piece of its kind, at its slot — a moving piece's with its placement at the moment.
 * @param own - its kind's model and instanced pieces
 * @param slot - its rank among the icons of its kind
 * @param pose - where it stands, how it is turned, how tall
 * @param seconds - the time since the map started
 * @param scratch - two matrices to work in, so a frame allocates nothing
 * @param scratch.move - the piece's placement on the model
 * @param scratch.moved - the pose with that placement
 * @returns nothing
 */
function writePose(
  own: KindInstances,
  slot: number,
  pose: Matrix4,
  seconds: number,
  scratch: { move: Matrix4; moved: Matrix4 }
): void {
  for (const { mesh, motion } of own.meshes) {
    if (motion === null) {
      mesh.setMatrixAt(slot, pose)
      continue
    }
    own.model.placeAt(motion, seconds, scratch.move)
    mesh.setMatrixAt(slot, scratch.moved.multiplyMatrices(pose, scratch.move))
  }
}

/**
 * How an icon's pieces are visited as posed, read back from the instances.
 * @param iconMeshes - each icon's kind's pieces
 * @param slots - each icon's rank among the icons of its kind
 * @returns the visitor `IconInstances.forEachPiece` is
 */
function pieceVisitor(
  iconMeshes: readonly KindInstances[],
  slots: readonly number[]
): IconInstances['forEachPiece'] {
  const matrix = new Matrix4()
  return (index, visit) => {
    const own = iconMeshes[index]
    const slot = slots[index]
    if (own === undefined || slot === undefined) throw new Error(`[atlas] no icon ${String(index)}`)
    for (const { mesh } of own.meshes) {
      mesh.getMatrixAt(slot, matrix)
      visit(mesh.geometry.getAttribute('position'), matrix)
    }
  }
}

/**
 * One icon's kind's model and pieces.
 * @param iconMeshes - each icon's kind's model and pieces
 * @param index - the icon, in the order the kinds were given
 * @returns its kind's share
 * @throws when no icon holds that rank — a defect of the caller
 */
function iconAt(iconMeshes: readonly KindInstances[], index: number): KindInstances {
  const own = iconMeshes[index]
  if (own === undefined) throw new Error(`[atlas] no icon ${String(index)}`)
  return own
}

/**
 * What is read of each icon's model: how far it reaches, whether it moves by itself.
 * @param iconMeshes - each icon's kind's model and pieces
 * @returns the two readers of `IconInstances`
 */
function modelReaders(
  iconMeshes: readonly KindInstances[]
): Pick<IconInstances, 'reachOf' | 'movesAlone'> {
  return {
    reachOf: (index) => iconAt(iconMeshes, index).model.reach,
    movesAlone: (index) => iconAt(iconMeshes, index).meshes.some(({ motion }) => motion !== null),
  }
}

/**
 * Build the instances for a set of icons.
 * @param kinds - each icon's kind, in the icons' order
 * @param height - an icon's height, in world units — what one unit of every model is drawn at
 * @param depthPull - how far the icons are pulled toward the camera, in world units — 0 leaves them where they are
 * @param build - how a kind's model is built: the map's models, unless a test stands one in
 * @returns the instances, every icon at the origin until it is posed
 */
export function createIconInstances(
  kinds: readonly EventIconKind[],
  height: number,
  depthPull: number,
  build: BuildIconModel = buildIconModel
): IconInstances {
  // 1. Each item's slot among those of its key, and how many each key holds.
  const { slots, counts } = slotsByKey(kinds)

  // 2. Per kind present, its model and its instanced pieces, in one group drawn after the borders.
  const { object, byKind } = kindInstances(counts, depthPull, build)

  // 3. Each icon's pieces, looked up once: its kind's meshes, which a pose is written into.
  const iconMeshes = kinds.map((kind) => {
    // Every kind given has its pieces: the counts were taken from the very same list.
    const own = byKind.get(kind)
    if (own === undefined) throw new Error(`[atlas] no ${kind} instances built`)
    return own
  })

  // Worked in at every pose, never reallocated.
  const matrix = new Matrix4()
  const scale = new Vector3()
  const scratch = { move: new Matrix4(), moved: new Matrix4() }

  return {
    object,
    poseAll(poses: readonly IconPose[], seconds: number): void {
      if (poses.length !== kinds.length)
        throw new Error(`[atlas] ${String(poses.length)} poses for ${String(kinds.length)} icons`)
      // One matrix per icon, written into each piece of its kind at its slot; a moving piece's carries its
      // placement at this moment.
      poses.forEach(({ position, quaternion }, index) => {
        const own = iconMeshes[index]
        const slot = slots[index]
        if (own === undefined || slot === undefined)
          throw new Error(`[atlas] no icon ${String(index)} to pose`)
        // Every kind at the one scale: a model's size is in its own points (ATLAS-469).
        matrix.compose(position, quaternion, scale.setScalar(height))
        writePose(own, slot, matrix, seconds, scratch)
      })
      // Then every piece's buffer handed over at once, and what fades faded as it is at this moment.
      for (const { model, meshes } of byKind.values()) {
        for (const { mesh } of meshes) mesh.instanceMatrix.needsUpdate = true
        model.fadeAt(seconds)
      }
    },
    forEachPiece: pieceVisitor(iconMeshes, slots),
    ...modelReaders(iconMeshes),
    setOpacity(opacity: number): void {
      for (const { model } of byKind.values()) model.setOpacity(opacity)
    },
    dispose(): void {
      for (const { model, meshes } of byKind.values()) {
        for (const { mesh } of meshes) mesh.dispose()
        model.dispose()
      }
    },
  }
}
