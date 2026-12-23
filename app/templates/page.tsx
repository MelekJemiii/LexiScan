import type { Metadata } from 'next';
import { getAuthUser } from '@/lib/auth';
import { TEMPLATES } from '@/lib/templates';
import { Shell } from '../components/Nav';
import { SiteClose, SiteTop } from '../components/Site';
import TemplateCards from '../components/TemplateCards';
import TemplateForm from './TemplateForm';

export const metadata: Metadata = { title: 'Contract templates', description: 'Short, fair agreements to fill in: freelance work, non-disclosure, partnership and photo licence.' };

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ use?: string }> }) {
  const { use } = await searchParams;
  const user = await getAuthUser();
  const template = TEMPLATES.find((t) => t.id === use);
  const content = (
    <>
      <div className="page-head">
        <div><h1>{template ? template.title : 'Start from a fair one'}</h1><p>{template ? template.about : 'Short agreements that pass LexiScan’s own checks. Have a lawyer read them before something important.'}</p></div>
      </div>
      {template ? <TemplateForm key={template.id} id={template.id} signedIn={Boolean(user)} /> : <TemplateCards />}
    </>
  );
  return user ? <Shell>{content}</Shell> : <><SiteTop /><main className="wrap" style={{ paddingTop: 30 }}>{content}</main><SiteClose /></>;
}
