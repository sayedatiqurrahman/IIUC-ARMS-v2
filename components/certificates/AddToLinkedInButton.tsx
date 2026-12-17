'use client';

import { useEffect, useState } from 'react';
import {
  buildLinkedInCertificationUrl,
  defaultLinkedInCertification,
  LINKEDIN_MONTHS,
  LinkedInCertificationFields,
} from '@/lib/linkedin-certification';

interface Props {
  cert: any;
  previewLink: string;
  className?: string;
}

export default function AddToLinkedInButton({ cert, previewLink, className }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<LinkedInCertificationFields>(() =>
    defaultLinkedInCertification(cert, previewLink),
  );

  useEffect(() => {
    if (open) setForm(defaultLinkedInCertification(cert, previewLink));
  }, [open, cert, previewLink]);

  const update = (key: keyof LinkedInCertificationFields, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.organizationName.trim()) return;
    window.open(buildLinkedInCertificationUrl(form), '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className || 'px-4 py-2 bg-[#0A66C2] text-white rounded-lg text-sm font-semibold hover:brightness-110 transition inline-flex items-center'}
      >
        <i className="fab fa-linkedin-in mr-1.5"></i>Add to LinkedIn
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-dark-border bg-dark-bg2 shadow-2xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-dark-text flex items-center gap-2">
                  <i className="fab fa-linkedin-in text-[#0A66C2]"></i>
                  Add certification to LinkedIn
                </h2>
                <p className="text-xs text-dark-text2 mt-1">
                  Review or edit these fields before opening LinkedIn. No expiration date is required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg text-dark-text2 hover:text-dark-text hover:bg-dark-bg3 flex items-center justify-center"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-dark-text2 mb-1.5 block">
                  Certification name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder="Ex: Microsoft certified network associate security"
                  className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-dark-text2 mb-1.5 block">
                  Issuing organization <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.organizationName}
                  onChange={(e) => update('organizationName', e.target.value)}
                  placeholder="Issuing organization"
                  className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-dark-text2 mb-1.5 block">Issue date</label>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={form.issueMonth}
                    onChange={(e) => update('issueMonth', e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                  >
                    <option value="">Month</option>
                    {LINKEDIN_MONTHS.map((month, index) => (
                      <option key={month} value={String(index + 1)}>{month}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    value={form.issueYear}
                    onChange={(e) => update('issueYear', e.target.value)}
                    placeholder="Year"
                    className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm outline-none focus:border-qsis"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-dark-text2 mb-1.5 block">Credential ID</label>
                <input
                  type="text"
                  maxLength={80}
                  value={form.credentialId}
                  onChange={(e) => update('credentialId', e.target.value)}
                  placeholder="Credential ID"
                  className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-sm font-mono outline-none focus:border-qsis"
                />
                <p className="text-[0.62rem] text-dark-text3 mt-1">{form.credentialId.length}/80 characters</p>
              </div>

              <div>
                <label className="text-xs font-semibold text-dark-text2 mb-1.5 block">Credential URL</label>
                <input
                  type="url"
                  value={form.credentialUrl}
                  onChange={(e) => update('credentialUrl', e.target.value)}
                  placeholder="https://arms.iiuc.net/certificate/preview/..."
                  className="w-full px-3 py-2.5 rounded-lg border border-dark-border bg-dark-bg text-dark-text text-xs outline-none focus:border-qsis break-all"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-lg border border-dark-border text-dark-text2 text-sm font-semibold hover:bg-dark-bg3 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!form.name.trim() || !form.organizationName.trim()}
                  className="px-4 py-2 rounded-lg bg-[#0A66C2] text-white text-sm font-semibold hover:brightness-110 transition disabled:opacity-50 inline-flex items-center justify-center"
                >
                  Continue to LinkedIn <i className="fas fa-external-link-alt ml-1.5 text-xs"></i>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
