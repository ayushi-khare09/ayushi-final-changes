import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../components/ui'
import { api } from '../services/api'
import { summarizeProject, type ProjectSummary } from '../lib/projectSummary'

export { MILESTONE_WEIGHT, summarizeProject, type ProjectSummary } from '../lib/projectSummary'

export async function loadProjectSummaries(): Promise<ProjectSummary[]> {
  const list = await api.listProjects()
  return Promise.all(list.map(async project => {
    const run = project.latestRunId ? await api.getPipelineRun(project.latestRunId).catch(() => null) : null
    const progress = run?.results ? await api.getMilestoneProgress(project.id).catch(() => []) : []
    return summarizeProject(project, run, progress)
  }))
}

/** Loads the signed-in student's projects with their analysis and milestone status. `projects` is null while loading. */
export function useProjectSummaries() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    let cancelled = false
    loadProjectSummaries()
      .then(list => { if (!cancelled) { setProjects(list); setError(null) } })
      .catch(e => { if (!cancelled) { setProjects([]); setError(errorMessage(e)) } })
    return () => { cancelled = true }
  }, [])

  useEffect(() => reload(), [reload])

  return { projects, setProjects, error, reload }
}
