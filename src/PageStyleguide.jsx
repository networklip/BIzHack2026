/**
 * /styleguide — dev-only catalogue of every primitive and its states. Used for keyboard
 * checks and the axe scan in tests/e2e/a11y.spec.js.
 */
import { useState } from 'react'
import { Zap, Download, Trash2, Bell, Settings, X, Sun, Leaf, AlertTriangle, Search } from 'lucide-react'
import {
  Button, IconButton, Chip, ChipGroup, Badge, Panel, PanelHeader, PageHeader, Stat, ProgressBar, Tabs, TabPanel,
  Dialog, Drawer, Tooltip, EmptyState, Skeleton, Switch, Field, Select, DataTable, toast,
} from './components/ui'

const TONES = ['cyan', 'teal', 'violet', 'good', 'warn', 'high', 'critical', 'gold']
const ROWS = [
  { id: 'HH-01', name: 'Rao Residence', type: 'Residential', kwh: 76.8, bill: 13256 },
  { id: 'HH-03', name: 'Vizag Steel Works', type: 'Industrial', kwh: 297.6, bill: 69774 },
  { id: 'HH-07', name: 'Reddy Bungalow', type: 'Residential', kwh: 60, bill: 8354 },
]

export default function PageStyleguide() {
  const [tab, setTab] = useState('buttons')
  const [dialog, setDialog] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [chip, setChip] = useState('all')
  const [toggle, setToggle] = useState(true)
  const [select, setSelect] = useState('Standard')
  const [value, setValue] = useState(42)

  return (
    <div className="p-4 md:p-6 grid gap-4">
      <PageHeader eyebrow="Design system" title="Styleguide" description="Every primitive in src/components/ui, in each state. Type floor 12px; uppercase labels 11px." actions={<Badge tone="warn">Dev only</Badge>} />

      <Tabs label="Styleguide sections" idPrefix="sg" value={tab} onChange={setTab} tabs={[
        { id: 'buttons', label: 'Controls' }, { id: 'readouts', label: 'Readouts' }, { id: 'data', label: 'Data' }, { id: 'overlays', label: 'Overlays' },
      ]} />

      <TabPanel id="buttons" value={tab} idPrefix="sg" className="grid gap-4">
        <Panel>
          <PanelHeader title="Buttons" description="Primary in each tone, ghost, danger, small, disabled, icon-only." />
          <div className="flex flex-wrap gap-2 mb-3">{TONES.map((t) => <Button key={t} tone={t} icon={Zap}>{t}</Button>)}</div>
          <div className="flex flex-wrap gap-2 items-center">
            <Button variant="ghost" icon={Download}>Ghost</Button>
            <Button variant="danger" icon={Trash2}>Danger</Button>
            <Button size="sm">Small</Button>
            <Button disabled>Disabled</Button>
            <IconButton icon={Bell} label="Notifications" badge={3} />
            <IconButton icon={Settings} label="Settings" />
            <Tooltip content="Tooltips open on hover and keyboard focus."><Button variant="ghost" icon={Search}>Hover or focus me</Button></Tooltip>
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="Chips, switches, fields" />
          <ChipGroup label="Zone" value={chip} onChange={setChip} options={[{ value: 'all', label: 'All zones' }, 'North', 'South', { value: 'East', label: 'East', tone: 'warn' }]} />
          <div className="flex flex-wrap gap-2 mt-3"><Chip icon={Sun} tone="good" active>Solar</Chip><Chip icon={Leaf}>Inactive</Chip></div>
          <div className="max-w-md mt-3">
            <Field label="Proactive alerts" description="Switch with role=switch"><Switch checked={toggle} onChange={setToggle} label="Proactive alerts" /></Field>
            <Field label="Tariff" htmlFor="sg-select"><Select id="sg-select" value={select} onChange={setSelect} options={['Standard', 'Green', 'Commercial']} /></Field>
            <Field label={`Shift ${value}%`} htmlFor="sg-range" inline={false}><input id="sg-range" type="range" className="gp-range" min={0} max={100} value={value} onChange={(e) => setValue(+e.target.value)} /></Field>
          </div>
        </Panel>
      </TabPanel>

      <TabPanel id="readouts" value={tab} idPrefix="sg" className="grid gap-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Consumed today" value="1,602 kWh" unit="Fleet, since 00:00 IST" live />
          <Stat label="Grid stress" value="78%" unit="High — monitor" tone="high" live />
          <Stat label="Open alerts" value="2" unit="1 critical" tone="critical" />
          <Stat label="Carbon" value="1,314 kg" unit="0.82 kg/kWh" tone="good" />
        </div>
        <Panel>
          <PanelHeader title="Badges and progress" />
          <div className="flex flex-wrap gap-2 mb-4">{TONES.map((t) => <Badge key={t} tone={t} dot>{t}</Badge>)}<Badge tone="good" dot live>Live</Badge><Badge tone="critical" icon={AlertTriangle}>Critical</Badge></div>
          <div className="grid gap-2 max-w-md"><ProgressBar value={35} label="35%" /><ProgressBar value={72} tone="warn" label="72%" /><ProgressBar value={96} tone="critical" label="96%" /></div>
        </Panel>
        <Panel>
          <PanelHeader title="Type scale" />
          <div className="grid gap-2">
            <div className="gp-h1">H1 · 20px Orbitron</div>
            <div className="gp-h2">H2 · 13px Orbitron</div>
            <div className="gp-label">Label · 11px uppercase</div>
            <div className="text-md text-ink">Body large · 16px Inter</div>
            <div className="text-base text-ink">Body · 14px Inter</div>
            <div className="gp-body">Muted · 14px at 72% — 9:1 on void</div>
            <div className="gp-caption">Caption · 12px at 56% — 6:1 on void</div>
          </div>
        </Panel>
      </TabPanel>

      <TabPanel id="data" value={tab} idPrefix="sg" className="grid gap-4">
        <Panel>
          <PanelHeader title="DataTable" description="Sortable, sticky header, cards under 720px." />
          <DataTable caption="Example households" rows={ROWS} initialSort={{ key: 'kwh', dir: -1 }} onRowClick={(r) => toast.info(`Opened ${r.id}`)} rowLabel={(r) => `Open ${r.id}`}
            columns={[
              { key: 'id', label: 'ID', primary: true, render: (r) => <span className="gp-num text-cyan">{r.id}</span> },
              { key: 'name', label: 'Name' },
              { key: 'type', label: 'Type' },
              { key: 'kwh', label: 'kWh/day', align: 'right', render: (r) => <span className="gp-num">{r.kwh.toFixed(0)}</span> },
              { key: 'bill', label: 'Bill/mo', align: 'right', render: (r) => <span className="gp-num text-teal">₹{r.bill.toLocaleString('en-IN')}</span> },
            ]} />
        </Panel>
        <div className="grid md:grid-cols-2 gap-4">
          <Panel><EmptyState title="No open alerts" message="New anomalies from the meter feed appear here." action={<Button size="sm">Show all</Button>} /></Panel>
          <Panel><PanelHeader title="Skeleton" /><Skeleton height={96} /></Panel>
        </div>
      </TabPanel>

      <TabPanel id="overlays" value={tab} idPrefix="sg" className="grid gap-4">
        <Panel>
          <PanelHeader title="Dialog, drawer, toast" description="Focus is trapped; Esc closes; focus returns to the trigger." />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setDialog(true)}>Open dialog</Button>
            <Button variant="ghost" onClick={() => setDrawer(true)}>Open drawer</Button>
            <Button tone="good" onClick={() => toast.success('Saved')}>Toast</Button>
            <Button tone="warn" onClick={() => toast.info('Alert resolved', { action: { label: 'Undo', onClick: () => toast.success('Restored') } })}>Toast with undo</Button>
          </div>
        </Panel>
      </TabPanel>

      <Dialog open={dialog} onClose={() => setDialog(false)} title="Confirm load shed" description="Curtail HH-13 by 60% for the next hour?"
        footer={<><Button variant="ghost" onClick={() => setDialog(false)}>Cancel</Button><Button tone="warn" onClick={() => setDialog(false)}>Shed load</Button></>}>
        <Field label="Notify the customer" ><Switch checked={toggle} onChange={setToggle} label="Notify the customer" /></Field>
      </Dialog>
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Alert detail" closeIcon={X} footer={<Button onClick={() => setDrawer(false)}>Done</Button>}>
        <p className="gp-body">Drawers hold detail views such as an alert and its reading against the expected band.</p>
      </Drawer>
    </div>
  )
}
