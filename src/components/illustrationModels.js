import workActivityUrl from '../../assets/models/mercor-work-activity.glb?url';
import piggy_bankUrl from '../../assets/models/mercor-piggy-bank.glb?url';
import workUrl from '../../assets/models/mercor-work.glb?url';
import projectUrl from '../../assets/models/mercor-project.glb?url';
import referralsUrl from '../../assets/models/mercor-referrals.glb?url';
import community_briefcaseUrl from '../../assets/models/mercor-community-briefcase.glb?url';
import reachUrl from '../../assets/models/mercor-community.glb?url';
import growthUrl from '../../assets/models/mercor-growth.glb?url';
import domainExpertUrl from '../../assets/models/mercor-domain-expert.glb?url';

const models = {
  'work-activity': { modelUrl: workActivityUrl },
  'piggy-bank': { modelUrl: piggy_bankUrl, target: [0.057735, 1.1, -0.057735] },
  'work': { modelUrl: workUrl },
  'project': { modelUrl: projectUrl },
  'referrals': { modelUrl: referralsUrl },
  'community-briefcase': { modelUrl: community_briefcaseUrl },
  'community': { modelUrl: reachUrl },
  'growth': { modelUrl: growthUrl },
  'domain-expert': { modelUrl: domainExpertUrl },
};

export const illustrationModels = Object.fromEntries(Object.entries(models).map(([kind, config]) => [kind, { ...config, kind }]));

export const illustrationLabels = {
  'piggy-bank': 'Piggy bank and coin',
  'work-activity': 'Activity dashboard',
  'project': 'Project processor',
  'referrals': 'Referral cards',
  'work': 'Laptop and cursor',
  'community': 'Laptop and cursor',
  'community-briefcase': 'Briefcase',
  'growth': 'Growth and achievement',
  'domain-expert': 'Domain expert and presentation board',
};
