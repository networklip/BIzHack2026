import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, BubbleController, Title, Tooltip, Legend, Filler,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, BubbleController, Title, Tooltip, Legend, Filler)

export const CHART_DEFAULTS = {
  scales: {
    x: { ticks: { color: '#445566', font: { size: 9 } }, grid: { color: 'rgba(0,212,255,0.05)' } },
    y: { ticks: { color: '#445566', font: { size: 9 } }, grid: { color: 'rgba(0,212,255,0.05)' } },
  },
  plugins: { legend: { display: false } },
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 600 },
}
