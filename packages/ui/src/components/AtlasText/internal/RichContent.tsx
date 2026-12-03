import { createElement } from 'react'

import { Kbd } from '../../Kbd'

import type { RichNode } from '@europe-historical-atlas/core/i18n/richText'
import type { ReactNode } from 'react'

/** What a text's pieces take. */
export interface RichContentProps {
  /** The pieces, read with what is forbidden refused (`core/i18n/richText`). */
  nodes: readonly RichNode[]
}

/** The attributes React names otherwise than HTML. */
const REACT_NAMES: Readonly<Record<string, string>> = { class: 'className', for: 'htmlFor' }

/**
 * A text's pieces built as React elements, one by one — never as HTML: the words are escaped by React, each element
 * made here with its attributes, none of them forbidden. A key is the atlas's key (`Kbd`, the class `atlas-kbd`: the
 * dev, 2026-12-03, « utilise la classe keyboard quand tu écris des clés de clavier »).
 * @param props - the pieces
 * @param props.nodes - the pieces
 * @returns the elements
 */
export function RichContent({ nodes }: Readonly<RichContentProps>) {
  // Render
  return <>{nodes.map(piece)}</>
}

/**
 * One piece as an element.
 * @param node - the piece
 * @param index - its place among its siblings, their key
 * @returns the element
 */
function piece(node: RichNode, index: number): ReactNode {
  if (node.kind === 'text') return node.text
  if (node.tag === 'kbd') return <Kbd key={index}>{<RichContent nodes={node.children} />}</Kbd>
  const props: Record<string, string | number> = { key: index }
  for (const [name, value] of Object.entries(node.attributes))
    props[REACT_NAMES[name] ?? name] = value
  return node.children.length === 0
    ? createElement(node.tag, props)
    : createElement(node.tag, props, <RichContent nodes={node.children} />)
}
