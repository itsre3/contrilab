import { useEffect, useState } from 'react'
import { Plus, Copy, Edit3, Send, Share2, Cloud, X, Check, Trash2 } from 'lucide-react'
import { getAll, putOne, deleteOne } from '../data/storage'
import { samplePracticals } from '../data/sampleData'
import { createClabPackage, shareClabPackage } from '../utils/clabPackage'
import CloudShareDialog from '../components/CloudShareDialog'

const emptyDraft = () => ({
  id: `practical-${Date.now()}`,
  title: '',
  code: '',
  course: '',
  department: '',
  description: '',
  duration: '60 min',
  level: 'Undergraduate',
  academicSession: '',
  status: 'draft',
  version: 1,
  revision: { number: 1, updatedAt: new Date().toISOString() },
  objectives: [''],
  resources: [''],
  safety: [''],
  procedure: [{ id: `step-${Date.now()}`, title: '', instructions: '' }],
  measurementFields: [],
  dataTables: [],
  session: { date: '', time: '', location: '' },
})

export default function Lecturer() {
  const [practicals, setPracticals] = useState(samplePracticals)
  const [editor, setEditor] = useState(null)
  const [cloudPractical, setCloudPractical] = useState(null)
  useEffect(() => { getAll('practicals').then((items) => { if (items.length) setPracticals(items) }) }, [])

  async function save(practical) {
    const revisionNumber = practical.revision?.number || practical.version || 1
    const cleaned = {
      ...practical,
      revision: {
        number: revisionNumber,
        updatedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
      objectives: practical.objectives.filter(Boolean),
      resources: practical.resources.filter(Boolean),
      safety: practical.safety.filter(Boolean),
      procedure: practical.procedure.filter((step) => step.title || step.instructions),
      dataTables: (practical.dataTables || []).filter((table) => table.title || table.columns.length).map((table) => ({
        ...table,
        title: table.title || 'Experimental data',
        columns: table.columns.filter((column) => column.name),
      })),
    }
    await putOne('practicals', cleaned)
    setPracticals((items) => [cleaned, ...items.filter((item) => item.id !== cleaned.id)])
    setEditor(null)
  }

  function edit(practical) {
    if (practical.status === 'published') {
      const nextRevision = (practical.revision?.number || practical.version || 1) + 1
      setEditor({
        ...structuredClone(practical),
        id: `${practical.id}-draft-${crypto.randomUUID()}`,
        status: 'draft',
        version: practical.version + 1,
        revision: { number: nextRevision, updatedAt: new Date().toISOString() },
      })
    } else setEditor(structuredClone(practical))
  }

  async function publish(practical) {
    await save({ ...practical, status: 'published' })
  }

  async function duplicate(practical) {
    const copy = { ...structuredClone(practical), id: `${practical.id}-copy-${crypto.randomUUID()}`, title: `${practical.title} Copy`, status: 'draft', version: 1 }
    await save(copy)
  }

  async function deletePractical(practical) {
    if (!window.confirm(`Delete "${practical.title}" and its local data? This cannot be undone.`)) return

    const records = await getAll('records')
    const relatedRecords = records.filter((record) => record.practicalId === practical.id)
    await Promise.all([
      deleteOne('practicals', practical.id),
      deleteOne('downloads', practical.id),
      ...relatedRecords.map((record) => deleteOne('records', record.id)),
    ])

    const queue = await getAll('syncQueue')
    await Promise.all(queue
      .filter((item) => relatedRecords.some((record) => item.recordId === record.id))
      .map((item) => deleteOne('syncQueue', item.id)))

    setPracticals((items) => items.filter((item) => item.id !== practical.id))
  }

  async function sharePractical(practical) {
    const packageData = createClabPackage({ practical, source: 'prepared-practical' })
    await shareClabPackage(packageData, practical)
  }

  return (
    <main className="page-shell">
      <header className="page-header"><div><span className="eyebrow">LECTURER WORKSPACE</span><h1>Coordinator Console</h1><p>Create, schedule and manage practical sessions.</p></div><button className="primary-button" onClick={() => setEditor(emptyDraft())}><Plus size={17} /> Create practical</button></header>
      <div className="management-list">
          {practicals.map((practical) => (
            <article className="management-row" key={practical.id}>
              <div className="management-icon">{practical.status === 'published' ? <Check size={18} /> : <Edit3 size={18} />}</div>
              <div className="management-main"><div><span className="course-code">{practical.code || 'NO CODE'}</span><span className={`state-pill ${practical.status}`}>{practical.status}</span></div><h2>{practical.title || 'Untitled practical'}</h2><p>{practical.department || 'No department'} · v{practical.version}</p></div>
              <div className="management-actions"><button className="icon-button" title="Share prepared experiment offline" onClick={() => sharePractical(practical)}><Share2 size={16} /></button><button className="icon-button" title="Create cloud share" onClick={() => setCloudPractical(practical)}><Cloud size={16} /></button><button className="icon-button" title="Duplicate" onClick={() => duplicate(practical)}><Copy size={16} /></button><button className="secondary-button" onClick={() => edit(practical)}><Edit3 size={15} /> {practical.status === 'published' ? 'Create new version' : 'Edit draft'}</button>{practical.status !== 'published' && <button className="primary-button" onClick={() => publish(practical)}><Send size={15} /> Publish</button>}<button className="icon-button danger-button" title="Delete practical" onClick={() => deletePractical(practical)}><Trash2 size={16} /></button></div>
            </article>
          ))}
      </div>
      {editor && <PracticalEditor practical={editor} onChange={setEditor} onCancel={() => setEditor(null)} onSave={() => save(editor)} />}
      {cloudPractical && <CloudShareDialog practical={cloudPractical} onClose={() => setCloudPractical(null)} />}
    </main>
  )
}

function PracticalEditor({ practical, onChange, onCancel, onSave }) {
  function update(key, value) { onChange({ ...practical, [key]: value }) }
  function updateList(key, index, value) { const next = [...practical[key]]; next[index] = value; update(key, next) }
  function addList(key) { update(key, [...practical[key], key === 'procedure' ? { id: `step-${Date.now()}`, title: '', instructions: '' } : '']) }
  function updateStep(index, key, value) { const next = [...practical.procedure]; next[index] = { ...next[index], [key]: value }; update('procedure', next) }
  function addField() { update('measurementFields', [...practical.measurementFields, { id: `field-${Date.now()}`, label: '', type: 'text', required: false }]) }
  function updateField(index, key, value) { const next = [...practical.measurementFields]; next[index] = { ...next[index], [key]: value }; update('measurementFields', next) }
  function addTable() {
    update('dataTables', [...(practical.dataTables || []), {
      id: `table-${crypto.randomUUID()}`,
      title: 'Experimental Table',
      description: '',
      initialRows: 3,
      allowAddRows: true,
      columns: [
        { id: `column-${crypto.randomUUID()}`, name: 'Column 1', unit: '', type: 'number', calculated: false },
        { id: `column-${crypto.randomUUID()}`, name: 'Column 2', unit: '', type: 'number', calculated: false },
      ],
    }])
  }
  function updateTable(tableIndex, key, value) {
    const next = [...(practical.dataTables || [])]
    next[tableIndex] = { ...next[tableIndex], [key]: value }
    update('dataTables', next)
  }
  function updateTableColumn(tableIndex, columnIndex, key, value) {
    const table = practical.dataTables[tableIndex]
    const columns = [...table.columns]
    columns[columnIndex] = { ...columns[columnIndex], [key]: value }
    if (key === 'calculated' && value) {
      columns[columnIndex].calculation = { type: 'sum', sourceIds: [] }
    }
    if (key === 'calculated' && !value) delete columns[columnIndex].calculation
    updateTable(tableIndex, 'columns', columns)
  }
  function removeTable(tableIndex) {
    update('dataTables', practical.dataTables.filter((_, index) => index !== tableIndex))
  }
  function setTableColumnCount(tableIndex, count) {
    const table = practical.dataTables[tableIndex]
    const nextCount = Math.max(1, Math.min(12, Number(count) || 1))
    const columns = [...table.columns]
    if (nextCount > columns.length) {
      while (columns.length < nextCount) {
        columns.push({ id: `column-${crypto.randomUUID()}`, name: `Column ${columns.length + 1}`, unit: '', type: 'text', calculated: false })
      }
    } else if (nextCount < columns.length) {
      columns.splice(nextCount)
    }
    updateTable(tableIndex, 'columns', columns)
  }
  return (
    <div className="modal-backdrop">
      <section className="modal editor-modal">
        <div className="modal-header"><div><span className="eyebrow">{practical.status === 'draft' ? 'DRAFT' : 'NEW VERSION'}</span><h2>{practical.title || 'Create practical'}</h2></div><button className="icon-button" onClick={onCancel}><X size={18} /></button></div>
        <div className="editor-scroll">
          <div className="form-grid">
            <label>Title<input value={practical.title} onChange={(event) => update('title', event.target.value)} placeholder="Practical title" /></label>
            <label>Course code<input value={practical.code} onChange={(event) => update('code', event.target.value)} placeholder="PHY 101" /></label>
            <label>Department<input value={practical.department} onChange={(event) => update('department', event.target.value)} placeholder="Department" /></label>
            <label>Duration<input value={practical.duration} onChange={(event) => update('duration', event.target.value)} /></label>
            <label>Academic session<input value={practical.academicSession || ''} onChange={(event) => update('academicSession', event.target.value)} placeholder="2026/2027" /></label>
          </div>
          <label className="full-field">Description<textarea value={practical.description} onChange={(event) => update('description', event.target.value)} /></label>
          <EditorList title="Objectives" items={practical.objectives} onItem={(_, index, value) => updateList('objectives', index, value)} onAdd={() => addList('objectives')} />
          <EditorList title="Equipment & reagents" items={practical.resources} onItem={(_, index, value) => updateList('resources', index, value)} onAdd={() => addList('resources')} />
          <EditorList title="Safety instructions" items={practical.safety} onItem={(_, index, value) => updateList('safety', index, value)} onAdd={() => addList('safety')} />
          <div className="editor-block"><div className="editor-block-head"><h3>Procedure</h3><button className="text-button" onClick={() => addList('procedure')}><Plus size={14} /> Add step</button></div>{practical.procedure.map((step, index) => <div className="step-editor" key={step.id || index}><span>{index + 1}</span><input value={step.title} onChange={(event) => updateStep(index, 'title', event.target.value)} placeholder="Step title" /><input value={step.instructions} onChange={(event) => updateStep(index, 'instructions', event.target.value)} placeholder="Instructions" /></div>)}</div>
          <div className="editor-block"><div className="editor-block-head"><h3>Measurement fields</h3><button className="text-button" onClick={addField}><Plus size={14} /> Add field</button></div>{practical.measurementFields.map((field, index) => <div className="field-editor" key={field.id}><input value={field.label} onChange={(event) => updateField(index, 'label', event.target.value)} placeholder="Field label" /><select value={field.type} onChange={(event) => updateField(index, 'type', event.target.value)}><option value="number">Number</option><option value="text">Text</option><option value="dropdown">Dropdown</option><option value="yesno">Yes / No</option><option value="date">Date</option><option value="table">Table</option><option value="image">Image</option></select><input value={field.unit || ''} onChange={(event) => updateField(index, 'unit', event.target.value)} placeholder="Unit" /></div>)}</div>
          <div className="editor-block">
            <div className="editor-block-head"><h3>Experimental data tables</h3><button className="text-button" onClick={addTable}><Plus size={14} /> Add table</button></div>
            {(practical.dataTables || []).map((table, tableIndex) => (
              <div className="simple-table-config" key={table.id}>
                <div className="simple-table-head">
                  <div className="form-grid">
                    <label>Table title<input value={table.title} onChange={(event) => updateTable(tableIndex, 'title', event.target.value)} placeholder="Table title" /></label>
                    <label>Number of columns<input type="number" min="1" max="12" value={table.columns.length} onChange={(event) => setTableColumnCount(tableIndex, event.target.value)} /></label>
                  </div>
                  <button className="icon-button danger-button" title="Remove table" onClick={() => removeTable(tableIndex)}><X size={15} /></button>
                </div>
                <label className="full-field">Optional description<textarea value={table.description || ''} onChange={(event) => updateTable(tableIndex, 'description', event.target.value)} placeholder="Instructions for this table" /></label>
                <div className="form-grid table-row-options">
                  <label>Initial rows<input type="number" min="1" max="50" value={table.initialRows || 1} onChange={(event) => updateTable(tableIndex, 'initialRows', Math.max(1, Number(event.target.value) || 1))} /></label>
                  <label className="check-field"><input type="checkbox" checked={table.allowAddRows !== false} onChange={(event) => updateTable(tableIndex, 'allowAddRows', event.target.checked)} /> Students can add rows</label>
                </div>
                <div className="simple-column-list">
                  {table.columns.map((column, columnIndex) => (
                    <div className="simple-column-row" key={column.id}>
                      <span>{columnIndex + 1}</span>
                      <input value={column.name} onChange={(event) => updateTableColumn(tableIndex, columnIndex, 'name', event.target.value)} placeholder="Column name" />
                      <input value={column.unit || ''} onChange={(event) => updateTableColumn(tableIndex, columnIndex, 'unit', event.target.value)} placeholder="Unit" />
                      <select value={column.type} onChange={(event) => updateTableColumn(tableIndex, columnIndex, 'type', event.target.value)}><option value="number">Number</option><option value="text">Text</option><option value="date">Date</option></select>
                    </div>
                  ))}
                </div>
                <div className="table-preview">
                  <strong>Table preview</strong>
                  <div className="table-preview-scroll">
                    <table>
                      <thead><tr>{table.columns.map((column) => <th key={column.id}>{column.name || 'Unnamed'}{column.unit ? ` (${column.unit})` : ''}</th>)}</tr></thead>
                      <tbody>{Array.from({ length: Math.min(table.initialRows || 1, 4) }, (_, rowIndex) => <tr key={rowIndex}>{table.columns.map((column) => <td key={column.id}>{column.calculated ? 'Calculated' : '—'}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="editor-block"><h3>Schedule</h3><div className="form-grid"><label>Date<input type="date" value={practical.session?.date || ''} onChange={(event) => onChange({ ...practical, session: { ...practical.session, date: event.target.value } })} /></label><label>Time<input type="time" value={practical.session?.time || ''} onChange={(event) => onChange({ ...practical, session: { ...practical.session, time: event.target.value } })} /></label><label>Location<input value={practical.session?.location || ''} onChange={(event) => onChange({ ...practical, session: { ...practical.session, location: event.target.value } })} /></label></div></div>
        </div>
        <div className="modal-actions"><button className="secondary-button" onClick={onCancel}>Cancel</button><button className="primary-button" onClick={onSave}><Check size={16} /> Save draft</button></div>
      </section>
    </div>
  )
}

function EditorList({ title, items, onItem, onAdd }) {
  return <div className="editor-block"><div className="editor-block-head"><h3>{title}</h3><button className="text-button" onClick={onAdd}><Plus size={14} /> Add</button></div>{items.map((item, index) => <input key={index} value={item} onChange={(event) => onItem(title, index, event.target.value)} />)}</div>
}

