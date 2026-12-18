import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Clock3, Download, Image, Save, Send, Share2, Trash2, Users, Upload } from 'lucide-react'
import { getOne, putOne } from '../data/storage'
import { calculateColumn, createTableRows, exportTableCsv } from '../utils/dataTables'
import { createClabPackage, shareClabPackage } from '../utils/clabPackage'
import CloudShareDialog from '../components/CloudShareDialog'

export default function Workspace({ practical, sessionConfig, recordId, onBack }) {
  const [record, setRecord] = useState(null)
  const [workspacePractical, setWorkspacePractical] = useState(practical)
  const [saved, setSaved] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const [showCloudShare, setShowCloudShare] = useState(false)

  useEffect(() => {
    let mounted = true
    async function load() {
      let found = recordId ? await getOne('records', recordId) : null
      if (found && !practical) {
        const [storedPractical, downloaded] = await Promise.all([
          getOne('practicals', found.practicalId),
          getOne('downloads', found.practicalId),
        ])
        const downloadedPractical = downloaded?.content?.experiment?.prepared || downloaded?.content
        if (mounted) setWorkspacePractical(storedPractical || downloadedPractical || null)
      } else if (mounted) {
        setWorkspacePractical(practical)
      }
      if (!found && practical) {
        found = {
          id: `record-${practical.id}-${Date.now()}`,
          practicalId: practical.id,
          title: practical.title,
          mode: sessionConfig?.mode || 'team',
          participants: sessionConfig?.participants || ['You'],
          groupSize: sessionConfig?.groupSize,
          status: 'draft',
          updatedAt: new Date().toISOString(),
          completedSteps: [],
          values: {},
          tableValues: {},
          graphAttachments: [],
          stepRemarks: {},
          observations: '',
          conclusion: '',
          remarks: '',
        }
      }
      if (found) {
        found = {
          ...found,
          tableValues: found.tableValues || {},
          graphAttachments: found.graphAttachments || [],
          stepRemarks: found.stepRemarks || {},
          observations: found.observations || '',
          conclusion: found.conclusion || '',
          remarks: found.remarks || '',
        }
      }
      if (mounted) setRecord(found)
    }
    load()
    return () => { mounted = false }
  }, [practical, recordId, sessionConfig])

  if (!record) return <main className="page-shell"><p>Loading workspace...</p></main>

  function updateValue(fieldId, value) {
    setRecord((current) => ({ ...current, values: { ...current.values, [fieldId]: value }, updatedAt: new Date().toISOString() }))
  }

  function toggleStep(stepId) {
    setRecord((current) => {
      const exists = current.completedSteps.includes(stepId)
      return { ...current, completedSteps: exists ? current.completedSteps.filter((id) => id !== stepId) : [...current.completedSteps, stepId] }
    })
  }

  async function saveProgress() {
    const next = { ...record, status: record.status === 'pending-sync' ? 'pending-sync' : 'draft', updatedAt: new Date().toISOString() }
    await putOne('records', next)
    setRecord(next)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1800)
  }

  async function submitOffline() {
    const next = { ...record, status: 'pending-sync', updatedAt: new Date().toISOString() }
    await putOne('records', next)
    await putOne('syncQueue', { id: `sync-${next.id}`, recordId: next.id, operation: 'submission', createdAt: next.updatedAt, status: 'waiting' })
    setRecord(next)
  }

  async function shareExperiment() {
    const next = { ...record, updatedAt: new Date().toISOString() }
    await putOne('records', next)
    setRecord(next)

    const packageData = createClabPackage({
      practical: workspacePractical,
      workingRecord: next,
      source: 'local-workspace',
    })
    await shareClabPackage(packageData, workspacePractical)
  }

  const completed = record.completedSteps.length
  const total = workspacePractical?.procedure?.length || 0

  return (
    <main className="workspace page-shell">
      <header className="workspace-header">
        <button className="back-button" onClick={onBack}><ArrowLeft size={17} /> Back</button>
        <div className="workspace-title"><span className="course-code">{workspacePractical?.code}</span><h1>{workspacePractical?.title}</h1></div>
        <div className="workspace-actions">
          <span className={`state-pill ${record.status}`}>{record.status === 'pending-sync' ? 'Waiting to sync' : record.status === 'draft' ? 'Saved locally' : 'Submitted'}</span>
          <button className="secondary-button" onClick={saveProgress}><Save size={16} /> Save</button>
          <button className="secondary-button" onClick={shareExperiment}><Share2 size={16} /> Share .clab</button>
          <button className="secondary-button" onClick={() => setShowCloudShare(true)}><Share2 size={16} /> Cloud share</button>
          <button className="primary-button" onClick={() => setShowSummary(true)}><Send size={16} /> Review & submit</button>
        </div>
      </header>

      {saved && <div className="toast"><Check size={15} /> Saved locally</div>}
      {showCloudShare && (
        <CloudShareDialog
          practical={workspacePractical}
          workingRecord={record}
          onClose={() => setShowCloudShare(false)}
        />
      )}
      {showSummary && (
        <FinalReview
          practical={workspacePractical}
          record={record}
          onClose={() => setShowSummary(false)}
          onSaveDraft={async () => { await saveProgress(); setShowSummary(false) }}
          onSubmit={async () => { await submitOffline(); setShowSummary(false) }}
        />
      )}

      <div className="workspace-layout">
        <aside className="workspace-sidebar">
          <div className="progress-ring" style={{ '--progress': `${total ? completed / total * 100 : 0}%` }}><strong>{completed}/{total}</strong><span>steps</span></div>
          <div className="participant-list"><span><Users size={15} /> Participants</span>{record.participants.map((name) => <p key={name}>{name}</p>)}</div>
          <div className="session-meta"><Clock3 size={14} /><span>{workspacePractical?.session?.date}<br />{workspacePractical?.session?.time}</span></div>
        </aside>

        <div className="workspace-main">
          <section className="workspace-section">
            <h2>Objectives</h2>
            <ul className="check-list">{workspacePractical?.objectives.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
          <section className="workspace-section">
            <h2>Equipment & reagents</h2>
            <div className="resource-tags">{workspacePractical?.resources.map((item) => <span key={item}>{item}</span>)}</div>
          </section>
          <section className="workspace-section">
            <h2>Procedure</h2>
            <div className="procedure-list">
              {workspacePractical?.procedure.map((step, index) => {
                const done = record.completedSteps.includes(step.id)
                return (
                  <article className={`procedure-step ${done ? 'done' : ''}`} key={step.id}>
                    <button className="step-check" onClick={() => toggleStep(step.id)} aria-label={`Toggle step ${index + 1}`}>{done ? <Check size={15} /> : index + 1}</button>
                    <div className="procedure-step-content">
                      <h3>{step.title}</h3>
                      <p>{step.instructions}</p>
                      <label className="step-remarks">Remarks for this step
                        <textarea
                          value={record.stepRemarks?.[step.id] || ''}
                          onChange={(event) => setRecord((current) => ({
                            ...current,
                            stepRemarks: { ...current.stepRemarks, [step.id]: event.target.value },
                            updatedAt: new Date().toISOString(),
                          }))}
                          placeholder="What was done, quantities used or observations..."
                        />
                      </label>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
          <section className="workspace-section">
            <h2>Measurements</h2>
            <div className="measurement-grid">
              {workspacePractical?.measurementFields.map((field) => (
                <MeasurementField key={field.id} field={field} value={record.values[field.id] || ''} onChange={(value) => updateValue(field.id, value)} />
              ))}
            </div>
          </section>
          {(workspacePractical?.dataTables || []).map((table) => (
            <DataTableSection
              key={table.id}
              table={table}
              rows={record.tableValues[table.id]?.rows || createTableRows(table)}
              onChange={(rows) => setRecord((current) => ({
                ...current,
                tableValues: { ...current.tableValues, [table.id]: { rows } },
                updatedAt: new Date().toISOString(),
              }))}
            />
          ))}
          <section className="workspace-section">
            <h2>Observations & conclusion</h2>
            <div className="observation-grid">
              <label className="remarks-field">Observations<textarea value={record.observations} onChange={(event) => setRecord((current) => ({ ...current, observations: event.target.value }))} placeholder="Describe patterns, anomalies or notable observations..." /></label>
              <label className="remarks-field">Conclusion<textarea value={record.conclusion} onChange={(event) => setRecord((current) => ({ ...current, conclusion: event.target.value }))} placeholder="Summarize the experiment outcome..." /></label>
            </div>
          </section>
          <GraphAttachments
            attachments={record.graphAttachments}
            onChange={(attachments) => setRecord((current) => ({ ...current, graphAttachments: attachments, updatedAt: new Date().toISOString() }))}
          />
          <section className="workspace-section">
            <h2>Safety notes</h2>
            <div className="safety-note">{workspacePractical?.safety.map((item) => <p key={item}>{item}</p>)}</div>
            <label className="remarks-field">Remarks<textarea value={record.remarks} onChange={(event) => setRecord((current) => ({ ...current, remarks: event.target.value }))} placeholder="Add observations or follow-up notes..." /></label>
          </section>
        </div>
      </div>
    </main>
  )
}

function MeasurementField({ field, value, onChange }) {
  if (field.type === 'dropdown') return <label>{field.label}<select value={value} onChange={(event) => onChange(event.target.value)}><option value="">Select...</option>{field.options?.map((option) => <option key={option}>{option}</option>)}</select></label>
  if (field.type === 'yesno') return <div className="yes-no"><span>{field.label}</span><div>{['yes', 'no'].map((option) => <button key={option} className={value === option ? 'active' : ''} onClick={() => onChange(option)}>{option}</button>)}</div></div>
  if (field.type === 'image') {
    const imageName = typeof value === 'object' ? value.name : value
    const imageData = typeof value === 'object' ? value.dataUrl : value?.startsWith('data:') ? value : ''
    function readImage(event) {
      const file = event.target.files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => onChange({ name: file.name, dataUrl: reader.result })
      reader.readAsDataURL(file)
    }
    return <label>{field.label}<div className="image-field"><Upload size={18} /><input type="file" accept="image/*" onChange={readImage} /><span>{imageName || 'Choose image'}</span></div>{imageData && <img className="measurement-image-preview" src={imageData} alt={imageName || field.label} />}</label>
  }
  if (field.type === 'date') return <label>{field.label}<input type="date" value={value} onChange={(event) => onChange(event.target.value)} /></label>
  if (field.type === 'text') return <label>{field.label}<textarea value={value} onChange={(event) => onChange(event.target.value)} /></label>
  return <label>{field.label}<div className="number-unit"><input type={field.type === 'number' ? 'number' : 'text'} value={value} onChange={(event) => onChange(event.target.value)} />{field.unit && <span>{field.unit}</span>}</div></label>
}

function DataTableSection({ table, rows, onChange }) {
  function updateCell(rowIndex, columnId, value) {
    const next = rows.map((row, index) => index === rowIndex ? { ...row, [columnId]: value } : row)
    onChange(next)
  }

  function addRow() {
    onChange([...rows, { id: `row-${crypto.randomUUID()}` }])
  }

  function removeRow(rowIndex) {
    if (rows.length <= 1) return
    onChange(rows.filter((_, index) => index !== rowIndex))
  }

  return (
    <section className="workspace-section data-table-section">
      <div className="data-table-heading">
        <div>
          <h2>{table.title || 'Experimental data'}</h2>
          <p>{table.allowAddRows === false ? 'Fixed row table' : 'Expandable row table'} · Calculated columns are read-only</p>
        </div>
        {table.exampleRows?.length > 0 && (
          <div className="illustrative-readings">
            <strong>Illustrative sample readings — not actual experimental results</strong>
            <div>
              {table.exampleRows.map((example, index) => (
                <span key={index}>
                  {table.columns.map((column) => `${column.name}: ${example[column.id] ?? '—'}`).join(' · ')}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="data-table-actions">
          <button className="secondary-button" onClick={() => exportTableCsv(table, rows)}>
            <Download size={15} /> Export CSV
          </button>
          {table.allowAddRows !== false && <button className="secondary-button" onClick={addRow}>Add row</button>}
        </div>
      </div>
      <div className="data-table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th className="row-number">#</th>
              {table.columns.map((column) => (
                <th key={column.id}>
                  <span>{column.name || 'Unnamed column'}</span>
                  {column.unit && <small>{column.unit}</small>}
                  {column.calculated && <small className="calculated-tag">Calculated</small>}
                </th>
              ))}
              {table.allowAddRows !== false && <th className="row-action"><span>Action</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id || rowIndex}>
                <td className="row-number">{rowIndex + 1}</td>
                {table.columns.map((column) => (
                  <td key={column.id}>
                    {column.calculated ? (
                      <span className="calculated-value">{calculateColumn(column, row, table.columns) || '—'}</span>
                    ) : column.type === 'date' ? (
                      <input type="date" value={row[column.id] || ''} onChange={(event) => updateCell(rowIndex, column.id, event.target.value)} />
                    ) : column.type === 'dropdown' ? (
                      <input type="text" value={row[column.id] || ''} onChange={(event) => updateCell(rowIndex, column.id, event.target.value)} placeholder="Enter value" />
                    ) : (
                      <input
                        type={column.type === 'number' ? 'number' : 'text'}
                        value={row[column.id] || ''}
                        onChange={(event) => updateCell(rowIndex, column.id, event.target.value)}
                        placeholder={column.type === 'number' ? '0' : 'Enter value'}
                      />
                    )}
                  </td>
                ))}
                {table.allowAddRows !== false && (
                  <td className="row-action">
                    <button className="icon-button" title="Remove row" disabled={rows.length <= 1} onClick={() => removeRow(rowIndex)}>
                      <Trash2 size={14} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function GraphAttachments({ attachments, onChange }) {
  async function attach(event) {
    const files = [...(event.target.files || [])]
    const attached = await Promise.all(files.map((file) => new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve({
          id: `image-${crypto.randomUUID()}`,
          name: file.name,
          dataUrl: reader.result,
        })
      reader.readAsDataURL(file)
    })))
    onChange([...attachments, ...attached])
  }

  function removeAttachment(id) {
    onChange(attachments.filter((attachment) => attachment.id !== id))
  }

  return (
    <section className="workspace-section graph-section">
      <div className="data-table-heading">
        <div>
          <h2>Graphs & attachments</h2>
          <p>Attach manually plotted or externally generated graph images.</p>
        </div>
        <label className="secondary-button attachment-button">
          <Upload size={15} /> Attach image
          <input type="file" accept="image/*" multiple onChange={attach} />
        </label>
      </div>
      {attachments.length ? (
        <div className="attachment-grid">
          {attachments.map((attachment) => (
            <article className="attachment-card" key={attachment.id}>
              <img src={attachment.dataUrl} alt={attachment.name} />
              <div>
                <Image size={14} />
                <span>{attachment.name}</span>
                <button className="icon-button" title="Remove attachment" onClick={() => removeAttachment(attachment.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="attachment-empty">No graph images attached</div>
      )}
    </section>
  )
}

function FinalReview({ practical, record, onClose, onSaveDraft, onSubmit }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal review-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="eyebrow">FINAL REVIEW</span>
            <h2>{practical?.title}</h2>
            <p>{practical?.code} · {practical?.course}</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close review"><ArrowLeft size={18} /></button>
        </div>
        <div className="review-content">
          <section>
            <h3>Participation</h3>
            <p>{record.mode === 'groups' ? `Split into groups · target size ${record.groupSize || 'not set'}` : 'One team'}: {record.participants.join(', ')}</p>
          </section>
          <section>
            <h3>Procedure steps</h3>
            {(practical?.procedure || []).map((step) => (
              <article className="review-step" key={step.id}>
                <div>
                  <strong>{record.completedSteps.includes(step.id) ? <Check size={13} /> : null} {step.title}</strong>
                  <span>{record.completedSteps.includes(step.id) ? 'Completed' : 'Not completed'}</span>
                </div>
                <p>{record.stepRemarks?.[step.id] || 'No step remarks recorded.'}</p>
              </article>
            ))}
          </section>
          {(practical?.dataTables || []).map((table) => {
            const rows = record.tableValues[table.id]?.rows || createTableRows(table)
            return (
              <section key={table.id}>
                <h3>{table.title}</h3>
                {table.description && <p className="review-description">{table.description}</p>}
                <div className="review-table-scroll">
                  <table className="review-table">
                    <thead><tr>{table.columns.map((column) => <th key={column.id}>{column.name}{column.unit ? ` (${column.unit})` : ''}</th>)}</tr></thead>
                    <tbody>{rows.map((row, rowIndex) => (
                      <tr key={row.id || rowIndex}>
                        {table.columns.map((column) => (
                          <td key={column.id}>{column.calculated ? (calculateColumn(column, row, table.columns) || '—') : (row[column.id] || '—')}</td>
                        ))}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </section>
            )
          })}
          <section>
            <h3>Observations</h3>
            <p>{record.observations || 'No observations recorded.'}</p>
          </section>
          <section>
            <h3>Conclusion</h3>
            <p>{record.conclusion || 'No conclusion recorded.'}</p>
          </section>
          <section>
            <h3>Remarks</h3>
            <p>{record.remarks || 'No general remarks recorded.'}</p>
          </section>
          <section>
            <h3>Attachments</h3>
            {record.graphAttachments.length ? (
              <div className="review-attachments">{record.graphAttachments.map((item) => <span key={item.id}>{item.name}</span>)}</div>
            ) : <p>No images or files attached.</p>}
          </section>
        </div>
        <div className="modal-actions review-actions">
          <button className="secondary-button" onClick={onClose}>Go back and edit</button>
          <button className="secondary-button" onClick={onSaveDraft}><Save size={16} /> Save draft</button>
          <button className="primary-button" onClick={onSubmit}><Send size={16} /> Submit locally</button>
        </div>
      </section>
    </div>
  )
}
