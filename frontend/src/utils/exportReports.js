function safeExcelText(value) {
  if (typeof value === 'number') return value
  const text = String(value ?? '')
  return /^[=+@\-\t\r]/.test(text) ? "'" + text : text
}

export async function exportReportPdf({ filename, title, subtitle, stats = [], columns, rows }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])
  const landscape = columns.length > 5
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' })

  doc.setFillColor(22, 101, 52)
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 56, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text('TumaFresh · ' + title, 32, 34)

  doc.setTextColor(60, 70, 62)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(subtitle, 32, 76)
  doc.text('Generated: ' + new Date().toLocaleString('en-GB'), doc.internal.pageSize.getWidth() - 32, 76, {
    align: 'right',
  })

  let startY = 96
  if (stats.length) {
    const summaryText = stats.map(([label, val]) => `${label}: ${val}`).join('   |   ')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(23, 37, 27)
    doc.text(summaryText, 32, startY, { maxWidth: doc.internal.pageSize.getWidth() - 64 })
    startY += 22
  }

  autoTable(doc, {
    startY,
    head: [columns],
    body: rows.map((r) => r.map((cell) => String(cell ?? ''))),
    styles: { fontSize: 8.5, cellPadding: 5, textColor: [23, 37, 27] },
    headStyles: { fillColor: [22, 101, 52], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 248] },
    margin: { left: 32, right: 32, bottom: 32 },
  })

  doc.save(filename + '.pdf')
}

export async function exportReportExcel({ filename, title, subtitle, columns, rows }) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const headerRow = columns.map((col) => ({
    value: col,
    fontWeight: 'bold',
    backgroundColor: '#166534',
    color: '#FFFFFF',
  }))

  const dataRows = rows.map((r) =>
    r.map((cell) => {
      const val = safeExcelText(cell)
      return typeof val === 'number'
        ? { type: Number, value: val }
        : { type: String, value: val }
    }),
  )

  const sheetData = [
    [{ value: 'TumaFresh · ' + title, fontWeight: 'bold', fontSize: 13 }],
    [{ value: subtitle, color: '#58655c' }],
    [],
    headerRow,
    ...dataRows,
  ]

  await writeXlsxFile(sheetData, {
    sheet: title.slice(0, 31),
  }).toFile(filename + '.xlsx')
}
