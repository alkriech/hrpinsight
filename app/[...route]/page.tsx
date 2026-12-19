import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Workspace HRP Insight',
  robots: { index: false, follow: false },
};

export { Workspace as default } from '@/components/workspace';
