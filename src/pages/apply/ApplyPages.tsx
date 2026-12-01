import { Navigate, useLocation } from 'react-router'
import { ResourceView } from '../../components/ResourceView.tsx'
import { useApplication, useApplicationId } from '../../components/useApplication.ts'
import { canSubmit } from '../../domain/changes.ts'
import { ApplicationWizard } from './ApplicationWizard.tsx'
import { WIZARD_STEPS } from './steps.ts'

export function NewApplicationPage() {
  return <ApplicationWizard key="new" draft={null} initialStep="trip" />
}

function EditDraft() {
  const location = useLocation()
  const requested: unknown = Reflect.get(Object(location.state), 'step')
  const reopened: unknown = Reflect.get(Object(location.state), 'reopened')
  const { resource, reload } = useApplication()
  return (
    <div className={resource.status === 'ready' ? undefined : 'page'}>
      <ResourceView resource={resource} onRetry={reload}>
        {(application) =>
          canSubmit(application) ? (
            <ApplicationWizard
              draft={application}
              // A rejected application is gone through from the start, as it may need answers it never had.
              initialStep={
                WIZARD_STEPS.find((step) => step === requested) ??
                (application.status === 'REJECTED' ? 'trip' : 'review')
              }
              reopened={reopened === true}
            />
          ) : (
            <Navigate to={`/applications/${application.applicationId}`} replace />
          )
        }
      </ResourceView>
    </div>
  )
}

export function EditApplicationPage() {
  return <EditDraft key={useApplicationId()} />
}
