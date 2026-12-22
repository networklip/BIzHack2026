/** Shown for an address the app doesn't have, including a household that isn't in the fleet. */
import { Link } from 'react-router-dom'
import { PageHeader, Panel } from '../components/ui'

const LINKS = [['/', 'Home'], ['/insights/households', 'All households'], ['/grid/stress', 'Grid stress']]

export default function PageNotFound({ household }) {
  return (
    <div>
      <PageHeader title={household ? 'No such household' : 'Page not found'}
        description={household ? `There is no meter called ${household.slice(0, 20)}. The simulated fleet runs from HH-01 to HH-15.` : 'This address doesn’t match any page. The link may be mistyped or out of date.'} />
      <Panel className="max-w-md">
        <h2 className="gp-h2 mb-2">Go to</h2>
        <ul>{LINKS.map(([to, label]) => <li key={to}><Link to={to} className="flex items-center min-h-[44px] text-cyan hover:underline">{label}</Link></li>)}</ul>
      </Panel>
    </div>
  )
}
