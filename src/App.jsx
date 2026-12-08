import { Suspense, lazy, useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import { auth } from '@/lib/auth'
import { ReservaPage } from '@/pages/ReservaPage'

// El panel y el login se cargan aparte: quien solo reserva no descarga el código del admin.
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })))

function useSesion() {
  const [sesion, setSesion] = useState(undefined)

  useEffect(() => {
    let vigente = true
    auth.obtenerSesion().then((s) => vigente && setSesion(s))
    const dejarDeEscuchar = auth.escucharCambios((s) => setSesion(s))
    return () => {
      vigente = false
      dejarDeEscuchar()
    }
  }, [])

  return sesion
}

// Redirige a /login si no hay sesión activa
function ProtectedRoute({ children }) {
  const sesion = useSesion()
  if (sesion === undefined) return null
  if (!sesion) return <Navigate to="/login" replace />
  return children
}

// Redirige a /admin si ya hay sesión activa (evita mostrar login a quien ya entró)
function PublicRoute({ children }) {
  const sesion = useSesion()
  if (sesion === undefined) return null
  if (sesion) return <Navigate to="/admin" replace />
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<ReservaPage />} />
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      <Toaster
        position="bottom-center"
        richColors
        expand={false}
        toastOptions={{
          style: { fontFamily: 'Inter, sans-serif' },
        }}
      />
    </BrowserRouter>
  )
}
