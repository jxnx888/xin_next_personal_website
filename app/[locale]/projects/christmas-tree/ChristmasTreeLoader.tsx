'use client';

import dynamic from 'next/dynamic';
import s from './ui/ChristmasTree.module.css';

const ChristmasTreeClient = dynamic(() => import('./ChristmasTreeClient'), {
  ssr: false,
  loading: () => (
    <div className={s.stage}>
      <div className={s.loader} aria-hidden />
    </div>
  ),
});

export default function ChristmasTreeLoader() {
  return <ChristmasTreeClient />;
}
