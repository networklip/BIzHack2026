import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useViewport } from '../../hooks/useViewport'
import { EmptyState, cx } from './primitives'

/**
 * Sortable table with a sticky header that becomes a stack of cards under 720px, so phones
 * never scroll sideways. Columns: { key, label, render?, sortValue?, align?, primary?, hideOnCard? }.
 * Rows are activated with click or Enter when `onRowClick` is set.
 */
export function DataTable({ columns, rows, rowKey = 'id', caption, initialSort, onRowClick, selectedKey, empty, rowLabel, maxHeight }) {
  const { width } = useViewport()
  const cards = width < 720
  const [sort, setSort] = useState(initialSort || null)

  const sorted = useMemo(() => {
    if (!sort) return rows
    const col = columns.find((c) => c.key === sort.key)
    const get = col?.sortValue || ((r) => r[sort.key])
    return [...rows].sort((a, b) => {
      const av = get(a)
      const bv = get(b)
      const cmp = typeof av === 'string' ? av.localeCompare(bv) : av === bv ? 0 : av > bv ? 1 : -1
      return cmp * sort.dir
    })
  }, [rows, sort, columns])

  function toggle(key) {
    setSort((s) => (s?.key === key ? { key, dir: -s.dir } : { key, dir: typeof rows[0]?.[key] === 'string' ? 1 : -1 }))
  }

  if (!rows.length) return empty || <EmptyState title="Nothing to show" message="No rows match the current filters." />

  const cell = (col, row) => (col.render ? col.render(row) : row[col.key])
  const activate = (row) => onRowClick?.(row)

  if (cards) {
    const primary = columns.find((c) => c.primary) || columns[0]
    return (
      <div>
        {sort && (
          <div className="flex items-center gap-2 mb-2">
            <span className="gp-caption">Sorted by {columns.find((c) => c.key === sort.key)?.label}</span>
            <button type="button" className="gp-sort" onClick={() => setSort((s) => ({ ...s, dir: -s.dir }))} aria-label="Reverse sort order">
              {sort.dir === 1 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
            </button>
          </div>
        )}
        <ul className="grid gap-2" aria-label={caption}>
          {sorted.map((row) => {
            const key = row[rowKey]
            const body = (
              <>
                <div className="flex items-center justify-between gap-2 mb-2">{cell(primary, row)}</div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {columns.filter((c) => c !== primary && !c.hideOnCard).map((c) => (
                    <div key={c.key} className="min-w-0">
                      <dt className="gp-label">{c.label}</dt>
                      <dd className="text-sm text-ink break-words">{cell(c, row)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )
            return (
              <li key={key}>
                {onRowClick ? (
                  <div role="button" tabIndex={0} aria-label={rowLabel ? rowLabel(row) : undefined} aria-pressed={selectedKey === key ? true : undefined} onClick={() => activate(row)} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); activate(row) } }} className={cx('gp-panel gp-panel-pad block w-full text-left cursor-pointer', selectedKey === key && 'border-line-strong')}>{body}</div>
                ) : (
                  <div className="gp-panel gp-panel-pad">{body}</div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  return (
    <div className="relative overflow-auto" style={{ maxHeight }}>
      <table className="gp-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key
              return (
                <th key={c.key} scope="col" aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined} style={{ textAlign: c.align || 'left', width: c.width }}>
                  {c.sortable === false ? <span className="gp-label">{c.label}</span> : (
                    <button type="button" className="gp-sort gp-label" data-active={active} onClick={() => toggle(c.key)}>
                      {c.label}
                      {active ? (sort.dir === 1 ? <ArrowUp size={12} aria-hidden="true" /> : <ArrowDown size={12} aria-hidden="true" />) : <ArrowUpDown size={12} aria-hidden="true" className="opacity-50" />}
                    </button>
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const key = row[rowKey]
            return (
              <tr
                key={key}
                aria-selected={selectedKey === key ? true : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                aria-label={onRowClick && rowLabel ? rowLabel(row) : undefined}
                onClick={onRowClick ? () => activate(row) : undefined}
                onKeyDown={onRowClick ? (e) => { if (e.target === e.currentTarget && e.key === 'Enter') activate(row) } : undefined}
                className={onRowClick ? 'cursor-pointer' : undefined}
              >
                {columns.map((c) => <td key={c.key} style={{ textAlign: c.align || 'left' }}>{cell(c, row)}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
