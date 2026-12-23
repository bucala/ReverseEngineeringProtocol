// ─── CSS ──────────────────────────────────────────────────────────────────────

export const PRINT_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Arial', sans-serif; font-size: 10pt; color: #212121; background: #fff; }
  .protocol-print { padding: 12mm 14mm; max-width: 210mm; margin: 0 auto; }

  /* Header */
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1565C0; padding-bottom: 12px; margin-bottom: 16px; gap: 12px; }
  .company-block { flex: 1; font-size: 9pt; line-height: 1.5; }
  .company-block.align-right { text-align: right; }
  .company-block .company-name { font-size: 11pt; font-weight: bold; color: #1565C0; }
  .company-logo { max-height: 50px; max-width: 120px; object-fit: contain; display: block; margin-bottom: 6px; }
  .company-block.align-right .company-logo { margin-left: auto; }
  .protocol-title { flex: 1.5; text-align: center; }
  .protocol-title h1 { font-size: 14pt; font-weight: bold; color: #1565C0; text-transform: uppercase; letter-spacing: 1px; }
  .protocol-title h2 { font-size: 10pt; color: #546E7A; margin-top: 4px; }
  .protocol-meta { margin-top: 8px; font-size: 8.5pt; color: #37474F; border: 1px solid #90CAF9; border-radius: 4px; padding: 6px 10px; background: #E3F2FD; display: inline-block; }
  .date-nowrap { white-space: nowrap; }

  /* Sections */
  .section { margin-bottom: 16px; }
  .section-title { background: #1565C0; color: #fff; padding: 6px 12px; font-size: 11pt; font-weight: bold; border-radius: 3px; margin-bottom: 10px; }

  /* Tables */
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  th { background: #E3F2FD; color: #1565C0; font-weight: bold; padding: 6px 8px; border: 1px solid #90CAF9; text-align: left; }
  td { padding: 5px 8px; border: 1px solid #BDBDBD; vertical-align: top; }
  tr:nth-child(even) td { background: #FAFAFA; }
  .label-col { font-weight: bold; color: #37474F; width: 35%; background: #F5F5F5; }
  .total-row td { font-weight: bold; background: #E8F5E9; color: #2E7D32; }
  .cost-highlight { background: #1565C0 !important; color: #fff !important; font-weight: bold; font-size: 11pt; }

  /* Chips */
  .chip-list { display: flex; flex-wrap: wrap; gap: 4px; }
  .chip { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 8pt; background: #E3F2FD; color: #1565C0; border: 1px solid #90CAF9; }

  /* Signatures */
  .signatures { margin-top: 24px; border-top: 2px solid #1565C0; padding-top: 16px; }
  .signatures-title { font-size: 11pt; font-weight: bold; color: #1565C0; margin-bottom: 16px; }
  .sig-table { display: flex; gap: 24px; }
  .sig-block { flex: 1; border: 1px solid #BDBDBD; border-radius: 4px; padding: 12px; }
  .sig-block .sig-title { font-weight: bold; color: #1565C0; margin-bottom: 8px; }
  .sig-line { border-top: 1px solid #212121; margin-top: 40px; padding-top: 4px; font-size: 8pt; color: #546E7A; }

  /* Photo grid */
  .photo-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .photo-item { aspect-ratio: 4/3; object-fit: cover; border: 1px solid #BDBDBD; border-radius: 3px; }
  .photos-label { font-weight: bold; font-size: 9pt; color: #37474F; margin-bottom: 4px; }

  /* Gantt */
  .gantt-table { width: 100%; border-collapse: collapse; font-size: 8.5pt; }
  .gantt-table th { background: #E3F2FD; color: #1565C0; font-weight: bold; padding: 5px 8px; border: 1px solid #90CAF9; text-align: left; }
  .gantt-table td { padding: 5px 8px; border: 1px solid #BDBDBD; vertical-align: middle; }
  .gantt-bar-bg { background: #F5F5F5; border-radius: 4px; overflow: hidden; height: 16px; min-width: 40px; }
  .gantt-bar { height: 16px; border-radius: 4px; }
  .phase-dot { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; vertical-align: middle; }

  .photo-item { display: block; width: 100%; }
  .photo-cell { width: calc(25% - 6px); break-inside: avoid; }
  .photo-caption { font-size: 7.5pt; color: #546E7A; overflow-wrap: anywhere; }
  .qr { width: 20mm; height: 20mm; display: block; margin: 6px auto 0; }
  .num { text-align: right; white-space: nowrap; }
  .watermark { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 60pt; font-weight: bold; color: rgba(0,0,0,0.07); transform: rotate(-35deg); pointer-events: none; text-align: center; }
  .company-block, td { overflow-wrap: anywhere; }

  /* Scan report */
  .status-ok { color: #2E7D32; font-weight: bold; }
  .status-nok { color: #B71C1C; font-weight: bold; }
  .total-row td.status-nok { color: #B71C1C; background: #FFEBEE; }
  .result { border: 2px solid #546E7A; border-radius: 4px; padding: 8px 12px; font-size: 12pt; font-weight: bold; margin-bottom: 8px; break-inside: avoid; }
  .result.accepted { border-color: #2E7D32; color: #2E7D32; background: #E8F5E9; }
  .result.accepted_with_reservations { border-color: #E65100; color: #E65100; background: #FFF3E0; }
  .result.rejected { border-color: #B71C1C; color: #B71C1C; background: #FFEBEE; }
  .map-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .map-cell { width: calc(50% - 4px); break-inside: avoid; }
  .map-cell img { display: block; width: 100%; max-height: 90mm; object-fit: contain; border: 1px solid #BDBDBD; border-radius: 3px; }
  .hash { font-family: monospace; font-size: 7pt; }
  .pre { white-space: pre-line; }

  /* Page breaks */
  tr, .sig-block, .header, .signatures { break-inside: avoid; }
  .section-title, .photos-label { break-after: avoid; }
  thead { display: table-header-group; }

  @media print {
    .protocol-print { padding: 0; max-width: none; }
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
`
