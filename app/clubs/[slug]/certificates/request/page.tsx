import CertFormPage from '@/components/certificates/CertFormPage';

export default async function ClubCertRequestPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <CertFormPage
      infoUrl={`/api/clubs/${slug}/certificates/requests?public=1`}
      submitUrl={`/api/clubs/${slug}/certificates/requests`}
      backHref={`/clubs/${slug}`}
    />
  );
}
