/**
 * Name-based grouping for the office GLB's top-level items. A category is a
 * browsing aid only; whether an item is really a character or furniture is
 * confirmed visually in dev/glb-viewer.html.
 */

/** "123-worker-seated-typing" -> "worker-seated-typing" */
export const kindOf = (name) => (name ?? '').replace(/^\d+-/, '')

const CATEGORY_RULES = [
  ['worker', /^worker-/],
  ['animal', /dog/],
  ['floor', /^floor-tile-/],
  ['ceiling', /^ceiling-/],
  ['lighting', /lamp/],
  ['wall-or-structure', /^(wall-|lift-|reception-desk-wall|glass-partition|stair-|corner-post|skirting-)/],
  ['seating', /(chair|stool|sofa|bean-bag)/],
  ['plant', /(plant|monstera|fig|succulent)/],
  ['it-equipment', /(server-rack|ups-unit|network-cabinet|printer|shredder|monitor|laptop|desk-phone|keyboard|tv-on|projector|headset)/],
  ['desk-or-table', /(desk|table)/],
]

export const categoryOf = (kind) => CATEGORY_RULES.find(([, re]) => re.test(kind))?.[0] ?? 'prop'
