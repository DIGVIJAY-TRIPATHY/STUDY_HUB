import clsx from 'clsx';
import styles from './DataTable.module.css';

/**
 * columns: [{ key, header, render?(row), align?: 'left'|'right'|'center', width?, nowrap? }]
 * Pass `onRowClick` for navigable rows (keyboard accessible via Enter).
 */
export function DataTable({ columns, rows, rowKey = '_id', onRowClick, isSelected, caption }) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                style={{ width: c.width }}
                className={clsx(c.align === 'right' && styles.right, c.align === 'center' && styles.center)}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = typeof rowKey === 'function' ? rowKey(row) : row[rowKey];
            return (
              <tr
                key={key}
                className={clsx(onRowClick && styles.clickable, isSelected?.(row) && styles.selected)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter') onRowClick(row);
                      }
                    : undefined
                }
                tabIndex={onRowClick ? 0 : undefined}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={clsx(
                      c.align === 'right' && styles.right,
                      c.align === 'center' && styles.center,
                      c.nowrap && styles.nowrap,
                    )}
                  >
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
