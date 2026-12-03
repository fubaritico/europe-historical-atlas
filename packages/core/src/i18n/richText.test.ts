import { describe, expect, it } from 'vitest'

import { FORBIDDEN_ATTRIBUTES, FORBIDDEN_TAGS, RichTextError, parseRichText } from './richText'

describe('parseRichText', () => {
  describe('happy path', () => {
    it('reads words and a key into pieces, in order', () => {
      expect(parseRichText('Appuyez sur <kbd>Échap</kbd> pour revenir.')).toEqual([
        { kind: 'text', text: 'Appuyez sur ' },
        {
          kind: 'element',
          tag: 'kbd',
          attributes: {},
          children: [{ kind: 'text', text: 'Échap' }],
        },
        { kind: 'text', text: ' pour revenir.' },
      ])
    })
  })

  describe('variants', () => {
    it.each(['sup', 'sub', 'small', 'abbr', 'i', 'b', 'u', 's', 'q', 'cite', 'span', 'mark'])(
      'lets a harmless « %s » through, as no list of allowed tags would',
      (tag) => {
        expect(parseRichText(`XII<${tag}>e</${tag}>`)[1]).toMatchObject({ tag })
      }
    )

    it('nests an element in another', () => {
      expect(parseRichText('<strong>la <em>carte</em></strong>')[0]).toMatchObject({
        tag: 'strong',
        children: [{ text: 'la ' }, { tag: 'em', children: [{ text: 'carte' }] }],
      })
    })

    it.each(['<br>', '<br/>', '<br />', '<hr>', '<wbr>'])(
      'reads %s as an element that holds nothing',
      (tag) => {
        expect(parseRichText(`a${tag}b`)).toHaveLength(3)
      }
    )

    it('keeps a harmless attribute: a title, a language, a class', () => {
      expect(parseRichText('<abbr title="siècle" lang="fr" class="x">s.</abbr>')[0]).toMatchObject({
        attributes: { title: 'siècle', lang: 'fr', class: 'x' },
      })
    })

    it.each(['/', '/sources', '/sources/1100#a', 'https://example.org/a?b=c&amp;d=e'])(
      'keeps a link to %s',
      (href) => {
        expect(parseRichText(`<a href="${href}">ici</a>`)[0]).toMatchObject({
          attributes: { href: href.replace('&amp;', '&') },
        })
      }
    )

    it('decodes the entities it knows', () => {
      expect(parseRichText('1 &lt; 2 &amp;&nbsp;3')).toEqual([{ kind: 'text', text: '1 < 2 & 3' }])
    })
  })

  describe('managed errors', () => {
    it.each([
      ['a script', '<script>alert(1)</script>'],
      ['a style sheet', '<style>p{}</style>'],
      ['a frame', '<iframe></iframe>'],
      ['a form', '<form></form>'],
      ['an svg', '<svg></svg>'],
      ['an element of its own', '<my-widget></my-widget>'],
      ['a handler', '<span onclick="x()">a</span>'],
      ['a handler in capitals', '<b ONMOUSEOVER="x()">a</b>'],
      ['a style attribute', '<span style="color:red">a</span>'],
      ['a source', '<img src="x">'],
      ['a javascript: address', '<a href="javascript:alert(1)">a</a>'],
      ['a protocol-relative address', '<a href="//evil.example">a</a>'],
      ['a plain http: address', '<a href="http://example.org">a</a>'],
      ['an attribute without quotes', '<span title=x>a</span>'],
      ['a tag left open', '<em>a'],
      ['tags closed out of order', '<em><strong>a</em></strong>'],
      ['a closing tag never opened', 'a</em>'],
      ['a stray <', 'a < b'],
      ['a closing tag with something in it', '<em>a</em x>'],
      [
        'a backslash path, which a browser reads as another host',
        '<a href="/\\evil.example">a</a>',
      ],
      ['a space in an address', '<a href="/a b">a</a>'],
      ['a control character in an address', '<a href="/a\u0009b">a</a>'],
    ])('refuses %s', (_, source) => {
      expect(() => parseRichText(source)).toThrow(RichTextError)
    })

    it.each([...FORBIDDEN_TAGS])('refuses the tag « %s », naming it', (tag) => {
      expect(() => parseRichText(`a<${tag}>b</${tag}>`)).toThrow(`the tag « ${tag} » is forbidden`)
    })

    it.each([...FORBIDDEN_ATTRIBUTES])('refuses the attribute « %s », naming it', (name) => {
      expect(() => parseRichText(`<span ${name}="x">a</span>`)).toThrow(
        `the attribute « ${name} » is forbidden`
      )
    })

    it('says why it cannot read an attribute without quotes', () => {
      expect(() => parseRichText('<span title=x>a</span>')).toThrow('an attribute it cannot read')
    })
  })

  describe('unmanaged errors', () => {
    it('says what was forbidden, and in which text', () => {
      expect(() => parseRichText('<script>a</script>')).toThrow(
        /« script » is forbidden.*« <script>/
      )
    })
  })

  describe('edge cases', () => {
    it('reads an empty text as nothing', () => {
      expect(parseRichText('')).toEqual([])
    })

    it('reads a tag in capitals as its own', () => {
      expect(parseRichText('<SUP>e</SUP>')[0]).toMatchObject({ tag: 'sup' })
    })

    it('refuses a forbidden tag written in capitals', () => {
      expect(() => parseRichText('<SCRIPT>a</SCRIPT>')).toThrow(RichTextError)
    })

    it('leaves an entity it does not know as written', () => {
      expect(parseRichText('&copy;')).toEqual([{ kind: 'text', text: '&copy;' }])
    })
  })
})
