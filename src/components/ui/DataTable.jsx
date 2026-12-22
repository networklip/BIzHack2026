import { useId, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useViewport } from '../../hooks/useViewport'
import { EmptyState, IconButton, Select, cx } from './primitives'

/**
 * Sortable table with a sticky header that becomes a stack of cards under 720px, so phones
 * never scroll sideways. Columns: { key, label, render?, sortValue?, align?, primary?, hideOnCard?, cardFooter? }.
 * `cardFooter: true` puts a column's control under the card, outside its clickable area.
 * Rows are activated with click or Enter when `onRowClick` is set.
 */
export function DataTable({ columns, rows, rowKey = 'id', caption, initialSort, onRowClick, selectedKey, empty, rowLabel, maxHeight }) {
  const { width } = useViewport()
  const cards = width < 720
  const [sort, setSort] = useState(initialSort || null)
  const sortId = useId()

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
        {rows.length > 3 && (
          <div className="flex items-center gap-2 mb-3">
            <label htmlFor={sortId} className="gp-caption">Sort by</label>
            <Select id={sortId} className="flex-1" value={sort?.key || ''} onChange={(k) => (k ? toggle(k) : setSort(null))}
              options={[...(initialSort ? [] : [{ value: '', label: 'Default order' }]), ...columns.filter((c) => c.sortable !== false).map((c) => ({ value: c.key, label: c.label }))]} />
            {sort && <IconButton icon={sort.dir === 1 ? ArrowUp : ArrowDown} label={`${sort.dir === 1 ? 'Lowest' : 'Highest'} first. Reverse the order`} onClick={() => setSort((s) => ({ ...s, dir: -s.dir }))} />}
          </div>
        )}
        <ul className="grid gap-2" aria-label={caption}>
          {sorted.map((row) => {
            const key = row[rowKey]
            const body = (
              <>
                <div className="flex items-center justify-between gap-2 mb-2">{cell(primary, row)}</div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {columns.filter((c) => c !== primary && !c.hideOnCard && !c.cardFooter).map((c) => (
                    <div key={c.key} className="min-w-0">
                      <dt className="gp-label">{c.label}</dt>
                      <dd className="text-sm text-ink break-words">{cell(c, row)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )
            return (
              <li key={key} className={cx('gp-panel', selectedKey === key && 'border-line-strong')}>
                {onRowClick ? (
                  <div role="button" tabIndex={0} aria-label={rowLabel ? rowLabel(row) : undefined} aria-pressed={selectedKey === key ? true : undefined} onClick={() => activate(row)} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); activate(row) } }} className="gp-panel-pad block w-full text-left cursor-pointer">{body}</div>
                ) : (
                  <div className="gp-panel-pad">{body}</div>
                )}
                {columns.filter((c) => c.cardFooter).map((c) => <div key={c.key} className="border-t border-line px-3">{cell(c, row)}</div>)}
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
