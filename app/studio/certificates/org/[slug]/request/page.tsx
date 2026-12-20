import CertFormPage from '@/components/certificates/CertFormPage';

export default async function StudioCertRequestPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <CertFormPage
      infoUrl={`/api/studio/certificates/orgs/${slug}/requests?public=1`}
      submitUrl={`/api/studio/certificates/orgs/${slug}/requests`}
      backHref="/studio/certificates"
    />
  );
}
