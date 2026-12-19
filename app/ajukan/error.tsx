'use client';

import { PublicFormError } from '@/components/public-form-error';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PublicFormError error={error} reset={reset} title="Formulir pengajuan kegiatan" />;
}
