import DynamicCertForm from '@/components/certificates/DynamicCertForm';

export default async function PublicCertFormPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <DynamicCertForm slug={slug} />;
}
