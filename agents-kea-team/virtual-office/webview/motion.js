// Motion rules for the office scene. A character moves only while its agent reports a working status
// from an accepted event. Workflow phase names never animate agents: a phase alone does not prove who is working.
(function (scope) {
  const MOTION_STATUSES = Object.freeze(['ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING_CORRECTION'])
  const isMotionStatus = (status) => MOTION_STATUSES.includes(status)
  const api = { MOTION_STATUSES, isMotionStatus }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else scope.KeaMotion = api
})(typeof window !== 'undefined' ? window : globalThis)
