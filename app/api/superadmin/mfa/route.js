import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/iam';
import { readJson } from '@/lib/http';
import { getMfaStatus, startMfaSetup, enableMfa, disableMfa } from '@/lib/superAdminMfa';

// Super Admin's own two-step verification. Always acts on the signed-in Super Admin, never on an id
// from the request.
export async function GET() {
  const { actor, error } = await requireSuperAdmin();
  if (error) return error;
  const status = await getMfaStatus(actor.id);
  if (!status) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
  return NextResponse.json(status);
}

// body: { step: 'setup' } | { step: 'enable', code } | { step: 'disable', password, code }
export async function POST(request) {
  const { actor, error } = await requireSuperAdmin();
  if (error) return error;

  const body = await readJson(request);
  let result;
  if (body.step === 'setup') result = await startMfaSetup(actor.id);
  else if (body.step === 'enable') result = await enableMfa(actor.id, body.code);
  else if (body.step === 'disable') result = await disableMfa(actor.id, body.password, body.code);
  else return NextResponse.json({ error: 'Unknown step.' }, { status: 400 });

  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result);
}
