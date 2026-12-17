import { redirect } from 'next/navigation';

export default function ClubCertificatePreviewRedirectPage({ params }: { params: Promise<{ certificateId: string }> }) {
  // Certificate preview now lives under /certificate/preview. Keep old links working.
  return params.then(p => { redirect(`/certificate/preview/${p.certificateId}`); });
}
