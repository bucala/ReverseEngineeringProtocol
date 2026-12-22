import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import StorageErrorScreen from './components/layout/StorageErrorScreen'
import { useProjectStore } from './store/projectStore'
import { useCompanyStore } from './store/companyStore'
import { useTemplateStore } from './store/templateStore'
import { waitForHydration } from './storage/hydration'
import './i18n'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/700.css'

const root = ReactDOM.createRoot(document.getElementById('root')!)

// Nothing is rendered (and so nothing can be written) until the saved data is loaded.
waitForHydration([useProjectStore, useCompanyStore, useTemplateStore])
  .then(() => {
    // Ask the browser not to evict the data when disk space is low.
    void navigator.storage?.persist?.()
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    )
  })
  .catch((err) => {
    console.error('Loading saved data failed:', err)
    root.render(<StorageErrorScreen error={err} />)
  })
