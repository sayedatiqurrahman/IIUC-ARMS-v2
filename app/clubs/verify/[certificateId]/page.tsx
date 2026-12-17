import { redirect } from 'next/navigation';

export default function CertificateVerifyPage({ params }: { params: Promise<{ certificateId: string }> }) {
  // Verification and preview share the canonical /certificate/preview route.
  return params.then(p => { redirect(`/certificate/preview/${p.certificateId}`); });
}
