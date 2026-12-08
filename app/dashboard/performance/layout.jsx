import { requireFeatureEnabled } from '@/lib/featureFlagGuard';

// Student's Report module (monthly reports, yearly reports, subject tests): a Super Admin can
// switch it off per school under Module Access, which makes these pages 404.
export default async function PerformanceLayout({ children }) {
  await requireFeatureEnabled('studentReports');
  return children;
}
