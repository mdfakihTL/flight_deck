/** Engineering controls from the DPDP review (E1–E9). Logged as evidence that safeguards work. */
export const CONTROL_INFO: Record<string, { label: string; where: string }> = {
  E1: { label: 'Personal data removed at intake, before anything is stored', where: 'Flight Control (plain code)' },
  E2: { label: 'Models called only inside India; global profile blocked', where: 'AWS account' },
  E3: { label: 'Personal-data patterns in the scan chain block the pull request', where: 'CodeCommit / CI' },
  E4: { label: 'Coding workspace has no production access and is wiped after each job', where: 'Fargate task' },
  E5: { label: 'Stored data tagged by request, so it can be found and erased', where: 'Knowledge base, S3' },
  E6: { label: 'Self-heal runbooks read masked logs only', where: 'Watch and self-heal' },
  E7: { label: '“No real personal data” checks at gates H2 and H4', where: 'Human gates' },
  E8: { label: 'Every time a control fires, it is logged as evidence', where: 'Flight Control, CI' },
  E9: { label: 'Breach alerts to the breach owner; the item is paused', where: 'Flight Control, FlightDeck' },
};
