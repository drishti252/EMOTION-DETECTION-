import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import FaceDashboard from './pages/FaceDashboard'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import Research from './pages/Research'
import TextDashboard from './pages/TextDashboard'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="face" element={<FaceDashboard />} />
        <Route path="text" element={<TextDashboard />} />
        <Route path="research" element={<Research />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
