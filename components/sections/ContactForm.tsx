'use client';
import { ArrowButton } from '@/components/ui/ArrowButton';
import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

const FIELDS = [
  { id: 'name', label: 'Full name', type: 'text', auto: 'name', required: true },
  { id: 'email', label: 'Work email', type: 'email', auto: 'email', required: true },
  { id: 'company', label: 'Company', type: 'text', auto: 'organization', required: true },
  { id: 'country', label: 'Country', type: 'text', auto: 'country-name', required: true },
] as const;
const INDUSTRIES = ['Mining', 'Energy', 'Aerospace', 'Marine', 'Industrial manufacturing', 'Infrastructure', 'Other'];

/** Short qualified-enquiry form with validation. Demo only: nothing is sent until a backend is configured. */
export default function ContactForm({ compact = false }: { compact?: boolean }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const er: Record<string, string> = {};
    for (const x of FIELDS) if (!String(f.get(x.id) ?? '').trim()) er[x.id] = `Enter your ${x.label.toLowerCase()}.`;
    const email = String(f.get('email') ?? '');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) er.email = 'Enter a valid email address, for example name@company.com.';
    if (!f.get('industry')) er.industry = 'Choose an industry.';
    if (String(f.get('description') ?? '').trim().length < 20) er.description = 'Describe the project in at least a sentence (20 characters).';
    setErrors(er);
    if (Object.keys(er).length) { (e.currentTarget.querySelector(`[name="${Object.keys(er)[0]}"]`) as HTMLElement | null)?.focus(); return; }
    setSent(true);
  };
  if (sent) return (
    <div className="border hair p-6" role="status">
      <p className="t-label mb-3 text-signal">Demo submission</p>
      <p className="t-h3 mb-3">Thank you. Nothing was sent.</p>
      <p className="t-body max-w-[46ch]">FORGE is a design concept, so this form is not connected to a backend. In a live build, your enquiry would go to the applications engineering team.</p>
      <button className="btn mt-6" onClick={() => setSent(false)}>Edit the enquiry</button>
    </div>
  );
  return (
    <form noValidate onSubmit={submit} className="grid gap-7" aria-label="Project enquiry">
      <div className={`grid gap-7 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-2'}`}>
        {FIELDS.map((x) => (
          <div className="field" key={x.id}>
            <label htmlFor={`f-${x.id}`}>{x.label}</label>
            <input id={`f-${x.id}`} name={x.id} type={x.type} autoComplete={x.auto} aria-invalid={!!errors[x.id]} aria-describedby={errors[x.id] ? `e-${x.id}` : undefined} />
            {errors[x.id] && <span id={`e-${x.id}`} className="err">{errors[x.id]}</span>}
          </div>
        ))}
        <div className="field">
          <label htmlFor="f-industry">Industry</label>
          <select id="f-industry" name="industry" defaultValue="" aria-invalid={!!errors.industry} aria-describedby={errors.industry ? 'e-industry' : undefined}>
            <option value="" disabled>Select</option>
            {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
          </select>
          {errors.industry && <span id="e-industry" className="err">{errors.industry}</span>}
        </div>
        <div className="field">
          <label htmlFor="f-component">Component or application <span className="opacity-60">(optional)</span></label>
          <input id="f-component" name="component" type="text" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="f-description">Project description</label>
        <textarea id="f-description" name="description" rows={4} aria-invalid={!!errors.description} aria-describedby={errors.description ? 'e-description' : 'h-description'} />
        {errors.description ? <span id="e-description" className="err">{errors.description}</span> : <span id="h-description" className="text-[13px] muted">Operating environment, material and what happens today when the part is unavailable.</span>}
      </div>
      <div className="flex flex-wrap items-center gap-5">
        <ArrowButton type="submit">Start a conversation</ArrowButton>
        <span className="text-[13px] muted">Demo form. Submissions are not sent anywhere.</span>
      </div>
    </form>
  );
}
