import { Construction } from 'lucide-react';
import { EmptyState, PageHeader } from '../ui/Layout';

/** Placeholder used while a feature area is being built. */
export function PageStub({ title, lede }: { title: string; lede?: string }) {
  return (
    <>
      <PageHeader eyebrow="Coming together" title={title} lede={lede} showTitle />
      <EmptyState icon={<Construction size={22} />} title="This screen is being built" body="The data, rules and engine behind it are ready." />
    </>
  );
}

export function NotFoundPage() {
  return <PageStub title="Nothing here" lede="That page doesn’t exist. Use the menu on the left." />;
}
