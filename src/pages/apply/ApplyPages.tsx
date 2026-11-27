import { Navigate, useLocation } from 'react-router'
import { ResourceView } from '../../components/ResourceView.tsx'
import { useApplication, useApplicationId } from '../../components/useApplication.ts'
import { ApplicationWizard } from './ApplicationWizard.tsx'
import { WIZARD_STEPS } from './steps.ts'

export function NewApplicationPage() {
  return <ApplicationWizard key="new" draft={null} initialStep="trip" />
}

function EditDraft() {
  const requested: unknown = Reflect.get(Object(useLocation().state), 'step')
  const { resource, reload } = useApplication()
  return (
    <ResourceView resource={resource} onRetry={reload}>
      {(application) =>
        application.status === 'DRAFT' ? (
          <ApplicationWizard
            draft={application}
            initialStep={WIZARD_STEPS.find((step) => step === requested) ?? 'review'}
          />
        ) : (
          <Navigate to={`/applications/${application.applicationId}`} replace />
        )
      }
    </ResourceView>
  )
}

export function EditApplicationPage() {
  return <EditDraft key={useApplicationId()} />
}
