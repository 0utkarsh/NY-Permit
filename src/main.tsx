import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { SessionProvider } from './auth/SessionProvider.tsx'
import { Layout, RequireSession } from './components/Layout.tsx'
import { ApplicationsPage } from './pages/ApplicationsPage.tsx'
import { EditApplicationPage, NewApplicationPage } from './pages/apply/ApplyPages.tsx'
import { CrashPage } from './pages/CrashPage.tsx'
import { PassPage } from './pages/PassPage.tsx'
import { SignInPage } from './pages/SignInPage.tsx'
import { StatusPage } from './pages/StatusPage.tsx'
import { SubmitPage } from './pages/SubmitPage.tsx'
import './index.css'

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <CrashPage />,
    children: [
      { path: 'sign-in', element: <SignInPage />, handle: { wide: true } },
      {
        element: <RequireSession />,
        children: [
          { index: true, element: <ApplicationsPage /> },
          { path: 'apply', element: <NewApplicationPage />, handle: { wide: true } },
          { path: 'applications/:applicationId', element: <StatusPage /> },
          { path: 'applications/:applicationId/edit', element: <EditApplicationPage />, handle: { wide: true } },
          { path: 'applications/:applicationId/submit', element: <SubmitPage /> },
          { path: 'applications/:applicationId/pass', element: <PassPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

const root = document.getElementById('root')
if (root === null) throw new Error('The page has no #root element.')

createRoot(root).render(
  <StrictMode>
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>
  </StrictMode>,
)
