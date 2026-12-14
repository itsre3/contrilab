export function createTableRows(table) {
  const count = table.initialRows || 1
  return Array.from({ length: count }, (_, index) => ({
    id: `row-${index + 1}`,
  }))
}

export function calculateColumn(column, row, columns) {
  if (!column.calculation) return ''

  const sources = (column.calculation.sourceIds || [])
    .map((id) => columns.find((item) => item.id === id))
    .filter(Boolean)
  const values = sources
    .map((source) => Number(row[source.id]))
    .filter((value) => Number.isFinite(value))

  if (!values.length) return ''

  if (column.calculation.type === 'sum') {
    return String(values.reduce((total, value) => total + value, 0))
  }
  if (column.calculation.type === 'average') {
    return String(values.reduce((total, value) => total + value, 0) / values.length)
  }
  if (column.calculation.type === 'difference' && values.length >= 2) {
    return String(values[0] - values[1])
  }
  if (column.calculation.type === 'division' && values.length >= 2 && values[1] !== 0) {
    return String(values[0] / values[1])
  }
  return ''
}

function csvValue(value) {
  const text = String(value ?? '')
  return `"${text.replaceAll('"', '""')}"`
}

export function exportTableCsv(table, rows) {
  const headers = table.columns.map((column) =>
    csvValue(column.unit ? `${column.name} (${column.unit})` : column.name),
  )
  const body = rows.map((row) =>
    table.columns.map((column) =>
      csvValue(column.calculated
        ? calculateColumn(column, row, table.columns)
        : row[column.id] ?? ''),
    ).join(','),
  )
  const csv = [headers.join(','), ...body].join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${table.title || 'experiment-table'}.csv`.replace(/[^a-z0-9-_]+/gi, '-')
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
