import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Today from './pages/Today'
import Planner from './pages/Planner'
import Finance from './pages/Finance'
import Diary from './pages/Diary'
import Goals from './pages/Goals'
import Habits from './pages/Habits'
import Settings from './pages/Settings'
import Login from './pages/Login'
import Share from './pages/Share'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/share" element={<Share />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Today />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/finance" element={<Finance />} />
        <Route path="/diary" element={<Diary />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/habits" element={<Habits />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
