/**
 * What a hierarchical link is (CMS-620, the dev, 2026-12-02 and 2026-12-04): an **effective subjection** — the
 * suzerain levies the taxes, summons the host, judges or invests the successor — which the map follows; or a **homage
 * or tribute alone**, owed de jure, kept in the base and followed only where no effective subjection is in force (the
 * rules of 2026-12-21, REPO-765: a homage says a dependence; `territoryChain`). An alliance, a marriage or a policy
 * is no link at all. In `core` since the export writes each link with its nature (CMS-676): the CMS's form and the
 * export's reader name it by one list.
 */
export const LINK_NATURES = ['effective', 'homage'] as const

/** One of {@link LINK_NATURES}. */
export type LinkNature = (typeof LINK_NATURES)[number]

/** The one nature the chains follow — the map's de facto chain. */
export const FOLLOWED_NATURE: LinkNature = 'effective'
