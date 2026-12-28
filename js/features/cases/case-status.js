export const CASE_STAGES = [
  {
    key: 'received',
    label: 'Received',
    desc: 'Case details and scan metadata logged.',
  },
  {
    key: 'in_production',
    label: 'In Production',
    desc: 'The restoration is being fabricated.',
  },
  {
    key: 'qc',
    label: 'Quality Check',
    desc: 'Undergoing fit, margin, and shade inspection.',
  },
  {
    key: 'shipped',
    label: 'Shipped',
    desc: 'Handed over to courier or lab dispatch.',
  },
  {
    key: 'delivered',
    label: 'Delivered',
    desc: 'Received by the dental clinic.',
  },
];

export function getStageIndex(status) {
  const idx = CASE_STAGES.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

export function getStageMeta(status) {
  return CASE_STAGES[getStageIndex(status)];
}
