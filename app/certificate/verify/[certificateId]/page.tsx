import { redirect } from 'next/navigation';

export default function CertificateVerifyRedirectPage({ params }: { params: Promise<{ certificateId: string }> }) {
  return params.then(p => { redirect(`/certificate/preview/${p.certificateId}`); });
}
