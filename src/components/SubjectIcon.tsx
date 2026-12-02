import React from 'react';
import {
  BookOpen,
  Calculator,
  FlaskConical,
  Globe,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import { Class10Subject } from '../types';
import { SUBJECT_META } from '../data/class10Data';

interface SubjectIconProps {
  subject: Class10Subject;
  className?: string;
}

export const SubjectIcon: React.FC<SubjectIconProps> = ({ subject, className = 'w-4 h-4' }) => {
  const meta = SUBJECT_META[subject];
  switch (meta.iconName) {
    case 'BookOpen':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'FlaskConical':
      return <FlaskConical className={className} aria-hidden="true" />;
    case 'Calculator':
      return <Calculator className={className} aria-hidden="true" />;
    case 'Sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'ScrollText':
      return <ScrollText className={className} aria-hidden="true" />;
    case 'Globe':
      return <Globe className={className} aria-hidden="true" />;
  }
};

export function getChapterTextClass(subject: Class10Subject): string {
  if (subject === 'Gujarati') return 'font-gujarati';
  if (subject === 'Sanskrit') return 'font-devanagari';
  return '';
}

export function getSubjectDisplayTitle(subject: Class10Subject): string {
  const meta = SUBJECT_META[subject];
  return meta.nativeLabel ? `${meta.label} (${meta.nativeLabel})` : meta.label;
}
