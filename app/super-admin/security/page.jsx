import SuperAdminSecurity from '@/components/superadmin/SuperAdminSecurity';

export const metadata = {
  title: 'Security | SchoolApp 360 Super Admin',
};

// Client-fetched (GET /api/superadmin/mfa), nothing to prerender.
export const dynamic = 'force-dynamic';

export default function SuperAdminSecurityPage() {
  return <SuperAdminSecurity />;
}
